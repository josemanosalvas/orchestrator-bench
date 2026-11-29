// Where run directories, tools and results live. Always outside this repository.
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EVALS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURES_DIR = join(EVALS_ROOT, 'fixtures');
export const CONFIG_DIR = join(EVALS_ROOT, 'config');

const RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

export function evalsHome(env = process.env) {
  const home = resolve(env.PLAN_EXECUTE_EVALS_HOME || join(homedir(), '.cache', 'plan-execute-evals'));
  // The repository (one level above evals/) must never contain run state.
  const repo = resolve(EVALS_ROOT, '..');
  if (home === repo || home.startsWith(repo + sep)) {
    throw new Error(`evals home must be outside the repository: ${home}`);
  }
  return home;
}

export function assertRunId(runId) {
  if (typeof runId !== 'string' || !RUN_ID.test(runId)) {
    throw new Error(`invalid run id ${JSON.stringify(runId)} (letters, digits, . _ -; max 80)`);
  }
  return runId;
}

/** Opaque directory name so the path handed to the agent says nothing about fixture or arm. */
export function runKey(runId) {
  return 'w' + createHash('sha256').update(assertRunId(runId)).digest('hex').slice(0, 11);
}

export function runPaths(runId, env = process.env) {
  const home = evalsHome(env);
  const key = runKey(runId);
  return {
    home,
    key,
    runDir: join(home, 'runs', key),
    toolDir: join(home, 'tools', key),
    manifest: join(home, 'manifests', `${runId}.json`),
    outDir: join(home, 'results', runId),
    archive: join(home, 'archive', `${runId}.tgz`),
  };
}
