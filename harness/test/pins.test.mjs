// What the published results measured is pinned by content: the fixture stimuli
// (records/fixtures/2026-11-29/stimuli.sha256). Editing a fixture without the
// deliberate step fails here, with the command that records the change. The
// extension's prompts and skill are not pinned in this repository: each record
// states the hashes it ran with (test/extension.test.mjs, swebench/versions.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { EVALS_ROOT } from '../lib/paths.mjs';
import { stimulusHashes, stimulusProblems } from '../lib/pins.mjs';

test('stimuli: every fixture file matches the manifest the published results were measured on', () => {
  const problems = stimulusProblems();
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('stimuli: a changed, added or removed fixture file is named', () => {
  const actual = stimulusHashes();
  assert.ok(Object.keys(actual).some((k) => k.endsWith('/prompt.md')) && Object.keys(actual).some((k) => k.includes('/hidden/')));
  const k = Object.keys(actual).find((x) => x.endsWith('bytefmt/prompt.md'));
  const pinned = { ...actual, [k]: '0'.repeat(64), 'fixtures/gone.txt': '1'.repeat(64) };
  const extra = { ...actual, 'fixtures/new.txt': '2'.repeat(64) };
  const [msg] = stimulusProblems({ pinned, actual: extra });
  assert.match(msg, /changed: fixtures\/bytefmt\/prompt\.md/);
  assert.match(msg, /removed: fixtures\/gone\.txt/);
  assert.match(msg, /added: fixtures\/new\.txt/);
  assert.match(msg, /invalidates the published results/);
  assert.match(msg, /node scripts\/pin-stimuli\.mjs --update/);
});

test('pin scripts: --check passes on the committed pins; no mode is a usage error', () => {
  for (const s of ['pin-commands.mjs', 'pin-stimuli.mjs']) {
    const ok = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', s), '--check'], { encoding: 'utf8' });
    assert.equal(ok.status, 0, `${s}: ${ok.stderr}`);
    const usage = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', s)], { encoding: 'utf8' });
    assert.equal(usage.status, 64);
  }
});

test('pin scripts: refreshing the guard snapshot without an extension checkout exits 3 and names PI_ORCHESTRATOR_MODE_DIR', () => {
  const env = { ...process.env };
  delete env.PI_ORCHESTRATOR_MODE_DIR;
  const r = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', 'pin-commands.mjs'), '--update-guard'], { encoding: 'utf8', env });
  assert.equal(r.status, 3);
  assert.match(r.stderr, /^--update-guard needs the extension: PI_ORCHESTRATOR_MODE_DIR is not set/);
});
