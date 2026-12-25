// The test suite never writes to the default data directory: under the test
// runner, lib/paths.mjs refuses to resolve it unless PLAN_EXECUTE_EVALS_HOME
// is set, in the test process and in every script a test spawns. Outside the
// test runner the default is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_EVALS_HOME, EVALS_ROOT, evalsHome, runPaths } from '../lib/paths.mjs';
import { cleanEnv, UNDER_TEST_ENV } from '../lib/util.mjs';
import { inTempDir } from './helpers.mjs';

const REFUSED = /PLAN_EXECUTE_EVALS_HOME is not set under the test runner/;

test('data directory: the default is unchanged outside the test runner and refused inside it', () => {
  assert.ok(process.env.NODE_TEST_CONTEXT, 'this file runs under node --test');
  assert.equal(evalsHome({}), DEFAULT_EVALS_HOME, 'real use: the default');
  assert.throws(() => evalsHome({ NODE_TEST_CONTEXT: 'child-v8' }), REFUSED);
  assert.throws(() => runPaths('r1', { [UNDER_TEST_ENV]: '1' }), REFUSED);
  assert.equal(evalsHome({ NODE_TEST_CONTEXT: 'child-v8', PLAN_EXECUTE_EVALS_HOME: '/x/y' }), '/x/y');
});

test('data directory: refused inside the repository, also through a link', () =>
  inTempDir((root) => {
    const link = join(root, 'home');
    symlinkSync(EVALS_ROOT, link);
    for (const home of [EVALS_ROOT, link])
      assert.throws(() => evalsHome({ PLAN_EXECUTE_EVALS_HOME: home }), /must be outside the repository/);
  }));

test('data directory: a script spawned by a test without PLAN_EXECUTE_EVALS_HOME refuses before writing, with the test environment or cleanEnv()', () => {
  const { PLAN_EXECUTE_EVALS_HOME: _, ...inherited } = process.env;
  const { PLAN_EXECUTE_EVALS_HOME: __, ...cleaned } = cleanEnv();
  assert.equal(cleaned.NODE_TEST_CONTEXT, undefined, 'cleanEnv strips the runner context');
  assert.equal(cleaned[UNDER_TEST_ENV], '1', 'and marks the child instead');
  for (const env of [inherited, cleaned]) {
    const r = spawnSync(
      process.execPath,
      [join(EVALS_ROOT, 'scripts', 'setup-run.mjs'), '--fixture', 'bytefmt', '--run-id', 'guard-check'],
      { encoding: 'utf8', env, timeout: 30000 },
    );
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, REFUSED);
  }
  const home = mkdtempSync(join(tmpdir(), 'pe-home-'));
  try {
    const r = spawnSync(
      process.execPath,
      [join(EVALS_ROOT, 'scripts', 'setup-run.mjs'), '--fixture', 'bytefmt', '--run-id', 'guard-check'],
      { encoding: 'utf8', env: cleanEnv({ PLAN_EXECUTE_EVALS_HOME: home }), timeout: 60000 },
    );
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes(home), 'with the variable set, the run goes where it names');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
