// Set-up shared by the harness tests.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';

/** Runs git in `cwd` with a made-up author and fixed dates, whatever the user's git config says. Returns trimmed stdout. */
export function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'commit.gpgsign=false', ...args], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@localhost',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@localhost',
      GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z',
      GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z',
    },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

/** Writes `files` ({ relative path: text }) under `root`, creating their directories. */
export function put(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** Calls `fn` with a new temporary directory and removes it afterwards, also when `fn` throws or its promise rejects. */
export function inTempDir(fn) {
  const root = mkdtempSync(join(tmpdir(), 'bench-test-'));
  const clean = () => rmSync(root, { recursive: true, force: true });
  let result;
  try {
    result = fn(root);
  } catch (e) {
    clean();
    throw e;
  }
  if (typeof result?.then === 'function') return result.finally(clean);
  clean();
  return result;
}

/** A git repository laid out like the extension, in a new temporary directory: entry point, prompts with two guards, the skill. */
export function fakeCheckout() {
  const root = mkdtempSync(join(tmpdir(), 'pe-ext-'));
  const ext = join(root, 'extensions', 'plan-execute');
  put(ext, { 'index.ts': '' });
  put(join(ext, 'prompts'), {
    'planner.md': 'Plan.\n  {{bash_guard}}\nThen hand off.\n',
    'executor.md': 'Execute.\n',
  });
  put(join(ext, 'prompts', 'bash-guard'), { 'allowlist.md': 'Only reads.\nNo writes.\n', 'off.md': 'Anything.\n' });
  put(join(root, 'skills', 'plan-execute'), { 'SKILL.md': 'skill\n' });
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'x');
  return root;
}

const SKIP_DIRS = new Set(['.git', 'node_modules', join('tasks', 'fixtures')]);

/** The files under `root` whose relative path (with `/`) passes `keep`, without .git, node_modules and the fixtures (stimuli). */
export function repoFiles(root, keep, dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    const rel = relative(root, p);
    if (d.isDirectory()) return SKIP_DIRS.has(rel) || SKIP_DIRS.has(d.name) ? [] : repoFiles(root, keep, p);
    return keep(rel.split(sep).join('/')) ? [p] : [];
  });
}
