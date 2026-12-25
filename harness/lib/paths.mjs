// Where run directories, tools and results live. Always outside this repository.
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EVALS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The repository root: harness/ (EVALS_ROOT), tasks/, records/, analysis/, docs/. */
export const BENCH_ROOT = resolve(EVALS_ROOT, '..');
export const FIXTURES_DIR = join(BENCH_ROOT, 'tasks', 'fixtures');
export const CONFIG_DIR = join(EVALS_ROOT, 'config');
/** Published fixture records, one directory per study date: records/fixtures/<date>/results.jsonl. */
export const RECORDS_DIR = join(BENCH_ROOT, 'records', 'fixtures');
/** The environment variable that names the private archive of raw run data. */
export const ARTIFACTS_ENV = 'ORCHESTRATOR_BENCH_ARTIFACTS';

const RUN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

/** Where run state lives unless PLAN_EXECUTE_EVALS_HOME names another directory. */
export const DEFAULT_EVALS_HOME = join(homedir(), '.cache', 'workspaces');

export function evalsHome(env = process.env) {
  // Under the test runner the default is refused: it holds real run data, and a
  // test must use a temporary directory. node --test sets NODE_TEST_CONTEXT in
  // every test process and in the scripts a test spawns with its environment;
  // cleanEnv (lib/util.mjs) replaces it with PLAN_EXECUTE_EVALS_UNDER_TEST.
  if (!env.PLAN_EXECUTE_EVALS_HOME && (env.NODE_TEST_CONTEXT || env.PLAN_EXECUTE_EVALS_UNDER_TEST)) {
    throw new Error(
      `PLAN_EXECUTE_EVALS_HOME is not set under the test runner; a test must point it at a temporary directory, never the default ${DEFAULT_EVALS_HOME}`,
    );
  }
  const home = resolve(env.PLAN_EXECUTE_EVALS_HOME || DEFAULT_EVALS_HOME);
  // The repository must never contain run state, also not through a link.
  for (const dir of [home, existsSync(home) ? realpathSync(home) : home]) {
    if (dir === BENCH_ROOT || dir.startsWith(BENCH_ROOT + sep)) {
      throw new Error(`evals home must be outside the repository: ${home}`);
    }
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
