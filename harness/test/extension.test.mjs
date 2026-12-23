// The extension under test is found through PI_ORCHESTRATOR_MODE_DIR alone
// (lib/extension.mjs); every failure names the variable, and the version a
// record carries is read from the checkout: commit, dirty state, prompt and
// skill hashes, never a path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  EXTENSION_DIR_ENV,
  ExtensionNotFound,
  builtinPromptHashes,
  extensionPaths,
  extensionProblem,
  extensionReviewModes,
  extensionVersion,
  failWhenExtensionSet,
  skipWithoutExtension,
} from '../lib/extension.mjs';

const sha = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
const git = (cwd, ...args) => {
  const r = spawnSync(
    'git',
    ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args],
    { encoding: 'utf8' },
  );
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};

/** A git repository laid out like the extension: entry point, prompts with two guards, the skill. */
function fakeCheckout() {
  const root = mkdtempSync(join(tmpdir(), 'pe-ext-'));
  const ext = join(root, 'extensions', 'plan-execute');
  mkdirSync(join(ext, 'prompts', 'bash-guard'), { recursive: true });
  mkdirSync(join(root, 'skills', 'plan-execute'), { recursive: true });
  writeFileSync(join(ext, 'index.ts'), '');
  writeFileSync(join(ext, 'prompts', 'planner.md'), 'Plan.\n  {{bash_guard}}\nThen hand off.\n');
  writeFileSync(join(ext, 'prompts', 'executor.md'), 'Execute.\n');
  writeFileSync(join(ext, 'prompts', 'bash-guard', 'allowlist.md'), 'Only reads.\nNo writes.\n');
  writeFileSync(join(ext, 'prompts', 'bash-guard', 'off.md'), 'Anything.\n');
  writeFileSync(join(root, 'skills', 'plan-execute', 'SKILL.md'), 'skill\n');
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'x');
  return root;
}

test('extension resolver: unset, empty and wrong values are refused with a message naming PI_ORCHESTRATOR_MODE_DIR', () => {
  assert.equal(EXTENSION_DIR_ENV, 'PI_ORCHESTRATOR_MODE_DIR');
  assert.match(
    extensionProblem({}),
    /^PI_ORCHESTRATOR_MODE_DIR is not set; set it to a checkout of pi-orchestrator-mode/,
  );
  assert.match(extensionProblem({ [EXTENSION_DIR_ENV]: '' }), /^PI_ORCHESTRATOR_MODE_DIR is not set/);
  const empty = mkdtempSync(join(tmpdir(), 'pe-ext-empty-'));
  try {
    assert.match(
      extensionProblem({ [EXTENSION_DIR_ENV]: empty }),
      /^PI_ORCHESTRATOR_MODE_DIR does not point at a checkout of pi-orchestrator-mode: no extensions\/plan-execute\/index\.ts under /,
    );
    assert.throws(
      () => extensionPaths({ [EXTENSION_DIR_ENV]: empty }, { need: 'a test' }),
      (e) =>
        e instanceof ExtensionNotFound &&
        /^a test needs the extension: PI_ORCHESTRATOR_MODE_DIR does not point/.test(e.message),
    );
    assert.throws(
      () => extensionPaths({}),
      (e) => e instanceof ExtensionNotFound && /^PI_ORCHESTRATOR_MODE_DIR is not set/.test(e.message),
    );
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

test('extension tests skip only when PI_ORCHESTRATOR_MODE_DIR is unset, and fail when it is set', () => {
  const why = 'no runnable pi binary';
  assert.equal(skipWithoutExtension(why, {}), why, 'unset: skip');
  assert.equal(skipWithoutExtension(why, { [EXTENSION_DIR_ENV]: '' }), why, 'empty counts as unset');
  assert.equal(skipWithoutExtension(why, { [EXTENSION_DIR_ENV]: '/x' }), false, 'set: the test runs');
  assert.equal(skipWithoutExtension(null, {}), false, 'nothing missing: the test runs');
  assert.doesNotThrow(() => failWhenExtensionSet(why, {}));
  assert.doesNotThrow(() => failWhenExtensionSet(null, { [EXTENSION_DIR_ENV]: '/x' }));
  assert.throws(
    () => failWhenExtensionSet(why, { [EXTENSION_DIR_ENV]: '/x' }),
    /PI_ORCHESTRATOR_MODE_DIR is set, so this test must run, but it cannot: no runnable pi binary/,
  );
});

test('extension resolver: a checkout gives the entry point, faux provider, prompts, skill and Pi binary paths', () => {
  const root = fakeCheckout();
  try {
    assert.equal(extensionProblem({ [EXTENSION_DIR_ENV]: root }), null);
    assert.deepEqual(extensionPaths({ [EXTENSION_DIR_ENV]: root }), {
      root,
      entry: join(root, 'extensions', 'plan-execute', 'index.ts'),
      config: join(root, 'extensions', 'plan-execute', 'config.ts'),
      fauxProvider: join(root, 'extensions', 'plan-execute', 'test', 'fixtures', 'faux-provider.ts'),
      promptsDir: join(root, 'extensions', 'plan-execute', 'prompts'),
      skillDir: join(root, 'skills', 'plan-execute'),
      piBin: join(root, 'node_modules', '.bin', 'pi'),
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('extension version: commit, dirty state, prompt file hashes, built prompt sections and skill, no path', () => {
  const root = fakeCheckout();
  try {
    const paths = extensionPaths({ [EXTENSION_DIR_ENV]: root });
    const v = extensionVersion(paths);
    assert.equal(v.repo, 'pi-orchestrator-mode');
    assert.equal(v.commit, git(root, 'rev-parse', 'HEAD'));
    assert.equal(v.dirty, false);
    assert.deepEqual(Object.keys(v.prompts.files), [
      'bash-guard/allowlist.md',
      'bash-guard/off.md',
      'executor.md',
      'planner.md',
    ]);
    assert.equal(v.prompts.files['executor.md'], sha('Execute.\n'));
    // The planner section: planner.md with the guard text indented into the placeholder, trimmed.
    assert.deepEqual(v.prompts.planner, {
      allowlist: sha('Plan.\n  Only reads.\n  No writes.\nThen hand off.'),
      off: sha('Plan.\n  Anything.\nThen hand off.'),
    });
    assert.equal(v.prompts.executor, sha('Execute.'));
    assert.deepEqual(v.skill, { 'SKILL.md': sha('skill\n') });
    assert.ok(!JSON.stringify(v).includes(root), 'no path in the version');
    writeFileSync(join(paths.promptsDir, 'planner.md'), 'edited\n');
    assert.equal(extensionVersion(paths).dirty, true, 'an uncommitted edit makes it dirty');
    rmSync(join(paths.promptsDir, 'bash-guard'), { recursive: true });
    assert.equal(
      builtinPromptHashes(paths.promptsDir),
      null,
      'a prompt layout it does not know gives null, not a wrong hash',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('extensionReviewModes: the values config.ts lists, none without the file or the setting', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pe-ext-'));
  try {
    const config = join(dir, 'config.ts');
    assert.deepEqual(extensionReviewModes({ config }), []);
    writeFileSync(config, 'export const BASH_GUARD_MODES = Object.freeze(["allowlist", "off"] as const);\n');
    assert.deepEqual(extensionReviewModes({ config }), []);
    writeFileSync(
      config,
      'export const REVIEW_MODES = Object.freeze(["never", "stuck"] as const);\nexport type ReviewMode = (typeof REVIEW_MODES)[number];\n',
    );
    assert.deepEqual(extensionReviewModes({ config }), ['never', 'stuck']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const problem = extensionProblem();
test(
  'extension version of the checkout PI_ORCHESTRATOR_MODE_DIR names: a commit and prompt sections built from its files',
  { skip: skipWithoutExtension(problem) },
  () => {
    failWhenExtensionSet(problem);
    const v = extensionVersion(extensionPaths());
    assert.match(v.commit, /^[0-9a-f]{40}$/);
    assert.equal(typeof v.dirty, 'boolean');
    assert.ok('planner.md' in v.prompts.files && 'executor.md' in v.prompts.files);
    assert.ok(
      v.prompts.planner && Object.keys(v.prompts.planner).length > 0,
      'the prompt layout is still the one builtinPromptHashes knows',
    );
    assert.match(v.prompts.executor, /^[0-9a-f]{64}$/);
    assert.ok(v.skill && 'SKILL.md' in v.skill);
  },
);
