// Versions of everything that shapes a run, so a batch spread over several days
// shows when one changed. Version strings and content hashes only: no path leaves this module.
//
// A record's `versions`:
//   harness    { repo: 'orchestrator-bench', commit, dirty }: this repository; dirty
//              when harness/, tasks/ or package.json differ from the commit
//   extension  { repo: 'pi-orchestrator-mode', commit, dirty, prompts, skill }: the
//              extension checkout named by PI_ORCHESTRATOR_MODE_DIR (lib/extension.mjs),
//              read when the record is written; required for Pi runs, null for a T3
//              run when the variable is not set
//   pi, t3, antigravity: the harness programs' versions
// Records written before the harness left the extension's repository carry
// `versions.repo` ({ commit, dirty }) instead: one commit of the repository that
// held both. They are read as they are; recordVersions gives both shapes one form.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { BENCH_ROOT } from '../lib/paths.mjs';
import { extensionPaths, extensionProblem, extensionVersion, gitState } from '../lib/extension.mjs';
import { sh } from '../lib/util.mjs';

export const HARNESS_REPO = 'orchestrator-bench';
/** What of this repository shapes a run: a change here makes `versions.harness.dirty` true. */
export const HARNESS_PATHS = ['harness', 'tasks', 'package.json'];

/** This repository's commit, and whether the harness or task files differ from it (null outside git). */
export function repoVersion(repo = BENCH_ROOT, paths = HARNESS_PATHS) {
  const v = gitState(repo, paths);
  return v.commit === null ? null : v;
}

// A program that is not installed has no version (null), rather than failing the record.
const firstLine = (cmd, args) => {
  let r;
  try {
    r = sh(cmd, args);
  } catch {
    return null;
  }
  return r.code === 0 ? r.stdout.trim().split('\n')[0] || null : null;
};

/** Antigravity's version as T3 last checked it. */
export function antigravityVersion(cache = join(homedir(), '.t3', 'caches', 'antigravity.json')) {
  try {
    return existsSync(cache) ? (JSON.parse(readFileSync(cache, 'utf8')).version ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * `harness`: 'pi' (with the Pi binary used) or 't3' (with the T3 arm's provider instance).
 * A Pi run loads the extension, so its record needs it: throws ExtensionNotFound when
 * PI_ORCHESTRATOR_MODE_DIR does not name a checkout. A T3 run records it when it can.
 */
export function runVersions({ harness, pi = 'pi', provider = null, env = process.env, repo = BENCH_ROOT }) {
  const h = repoVersion(repo);
  const out = { harness: h && { repo: HARNESS_REPO, ...h }, extension: null };
  if (harness === 'pi' || !extensionProblem(env))
    out.extension = extensionVersion(extensionPaths(env, { need: 'the record of a Pi run' }));
  if (harness === 'pi') out.pi = firstLine(pi, ['--version']);
  if (harness === 't3') {
    out.t3 = firstLine('t3', ['--version'])?.replace(/^t3\s+v?/, '') ?? null;
    if (provider === 'antigravity') out.antigravity = antigravityVersion();
  }
  return out;
}

/**
 * A record's versions in one form, whichever shape it was written in:
 * { layout: 'split' | 'combined', harness: { commit, dirty } | null,
 *   extension: { commit, dirty, prompts, skill } | null, programs: { pi, t3, antigravity } }.
 * For a combined record (`versions.repo`) the one commit is both the harness's and
 * the extension's, and no prompt hashes were recorded beside it (the record's
 * `variant` has the ones the extension reported). Null when the record has no versions.
 */
export function recordVersions(record) {
  const v = record?.versions;
  if (!v || typeof v !== 'object') return null;
  const programs = Object.fromEntries(['pi', 't3', 'antigravity'].filter((k) => k in v).map((k) => [k, v[k]]));
  if ('harness' in v || 'extension' in v) {
    return { layout: 'split', harness: v.harness ?? null, extension: v.extension ?? null, programs };
  }
  const repo = v.repo ? { commit: v.repo.commit ?? null, dirty: v.repo.dirty ?? null } : null;
  return { layout: 'combined', harness: repo, extension: repo && { ...repo, prompts: null, skill: null }, programs };
}
