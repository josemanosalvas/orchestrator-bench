// Versions of everything that shapes a run, so a batch spread over several days
// shows when one changed. Version strings only: no path leaves this module.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { EVALS_ROOT } from '../lib/paths.mjs';
import { sh } from '../lib/util.mjs';

const REPO = resolve(EVALS_ROOT, '..');

/** This repository's commit, and whether the extension, skill or benchmark code differs from it. */
export function repoVersion(repo = REPO) {
  const head = sh('git', ['-C', repo, 'rev-parse', 'HEAD']);
  if (head.code !== 0) return null;
  const status = sh('git', ['-C', repo, 'status', '--porcelain', '--', 'evals', 'extensions', 'skills', 'package.json', 'package-lock.json']);
  return { commit: head.stdout.trim(), dirty: status.code !== 0 ? null : status.stdout.trim() !== '' };
}

const firstLine = (cmd, args) => {
  const r = sh(cmd, args);
  return r.code === 0 ? (r.stdout.trim().split('\n')[0] || null) : null;
};

/** Antigravity's version as T3 last checked it. */
export function antigravityVersion(cache = join(homedir(), '.t3', 'caches', 'antigravity.json')) {
  try { return existsSync(cache) ? (JSON.parse(readFileSync(cache, 'utf8')).version ?? null) : null; } catch { return null; }
}

/** `harness`: 'pi' (with the Pi binary used) or 't3' (with the T3 arm's provider instance). */
export function runVersions({ harness, pi = 'pi', provider = null }) {
  const out = { repo: repoVersion() };
  if (harness === 'pi') out.pi = firstLine(pi, ['--version']);
  if (harness === 't3') {
    out.t3 = firstLine('t3', ['--version'])?.replace(/^t3\s+v?/, '') ?? null;
    if (provider === 'antigravity') out.antigravity = antigravityVersion();
  }
  return out;
}
