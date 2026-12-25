// SWE-bench Pro V2 tasks, read from a local checkout of the benchmark's
// repository (v2/tasks/<instance_id>/: instruction.md, task.toml, tests/,
// solution/). The checkout stays outside this repository; only task ids and the
// checkout's commit are recorded here. Tasks in the same format kept in this
// repository (tasks/long/, tasks/session/: <instance_id>/ directly under the
// root, without solution/) are read the same way with the root set to that
// directory.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sh } from '../lib/util.mjs';

export const SBP_ROOT_ENV = 'PLAN_EXECUTE_SBP_ROOT';
export const DEFAULT_SBP_ROOT = join(homedir(), '.cache', 'sbp', 'SWE-bench_Pro-os');
export const SETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tasks', 'sets');

const ID = /^instance_[A-Za-z0-9_.-]+$/;

/**
 * benchmark.name of a record, by the task source: SWE-bench Pro V2 itself, SWE-rebench tasks
 * converted by rebench.mjs, and this repository's own long tasks (tasks/long).
 */
export const BENCHMARK_NAMES = Object.freeze({
  'swebench-pro': 'swebench-pro-v2',
  'swe-rebench': 'swe-rebench',
  long: 'orchestrator-bench-long',
});

export function sbpRoot(env = process.env) {
  return resolve(env[SBP_ROOT_ENV] || DEFAULT_SBP_ROOT);
}

/** The checkout's commit, so a record names the exact task text and verifier it ran. */
export function sbpCommit(root = sbpRoot()) {
  const r = sh('git', ['-C', root, 'rev-parse', 'HEAD']);
  return r.code === 0 ? r.stdout.trim() : null;
}

/** The few task.toml values the runner needs (flat `key = value` lines). */
export function parseTaskToml(text) {
  const out = {};
  let section = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const sec = line.match(/^\[([^\]]+)\]$/);
    if (sec) {
      section = sec[1];
      continue;
    }
    const kv = line.match(/^([A-Za-z_]+)\s*=\s*(.+)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^".*"$/.test(v)) v = v.slice(1, -1);
    else if (/^-?\d+(\.\d+)?$/.test(v)) v = Number(v);
    out[`${section}.${kv[1]}`] = v;
  }
  return out;
}

/**
 * Where a task directory came from, read from the directory itself so tasks converted or
 * written earlier are told apart too: `task.harbor.toml` beside the converted files is the
 * mark rebench.mjs leaves (the Harbor original, kept); an in-repository long task names itself
 * `sbp-long/<id>` in task.toml. The nested v2/tasks layout, or neither mark, is SWE-bench Pro.
 */
export function taskSource({ dir, nested, toml }) {
  if (nested) return 'swebench-pro';
  if (existsSync(join(dir, 'task.harbor.toml'))) return 'swe-rebench';
  if (typeof toml['task.name'] === 'string' && toml['task.name'].startsWith('sbp-long/')) return 'long';
  return 'swebench-pro';
}

export function loadTask(id, { root = sbpRoot() } = {}) {
  if (!ID.test(id)) throw new Error(`invalid task id: ${id}`);
  const nested = join(root, 'v2', 'tasks', id);
  const isNested = existsSync(join(nested, 'task.toml')) || !existsSync(join(root, id, 'task.toml'));
  const dir = isNested ? nested : join(root, id);
  if (!existsSync(join(dir, 'task.toml')))
    throw new Error(
      `task ${id} not found under ${join(root, 'v2', 'tasks')} or ${root} (set ${SBP_ROOT_ENV} to the SWE-bench Pro checkout, or to tasks/long or tasks/session of this repository)`,
    );
  const toml = parseTaskToml(readFileSync(join(dir, 'task.toml'), 'utf8'));
  const image = toml['environment.docker_image'];
  if (typeof image !== 'string' || !image) throw new Error(`task ${id}: no environment.docker_image in task.toml`);
  const hard =
    existsSync(join(root, 'v2', 'hard51_ids.txt')) &&
    readFileSync(join(root, 'v2', 'hard51_ids.txt'), 'utf8')
      .split('\n')
      .map((s) => s.trim())
      .includes(id);
  return {
    id,
    source: taskSource({ dir, nested: isNested, toml }),
    repo: id.replace(/^instance_/, '').split('__')[0],
    dir,
    image,
    cpus: toml['environment.cpus'] ?? 1,
    memoryMb: toml['environment.memory_mb'] ?? 4096,
    agentTimeoutSec: toml['agent.timeout_sec'] ?? 3000,
    verifierTimeoutSec: toml['verifier.timeout_sec'] ?? 3000,
    instruction: readFileSync(join(dir, 'instruction.md'), 'utf8'),
    testsDir: join(dir, 'tests'),
    goldPatchFile: join(dir, 'solution', 'gold_patch.diff'),
    hard,
  };
}

/** A named task set (tasks/sets/<name>.json): `{ name, tasks: [ids], ... }`. */
export function loadSet(name) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error(`invalid set name: ${name}`);
  const set = JSON.parse(readFileSync(join(SETS_DIR, `${name}.json`), 'utf8'));
  if (set.name !== name || !Array.isArray(set.tasks) || !set.tasks.length)
    throw new Error(`tasks/sets/${name}.json: expected { "name": "${name}", "tasks": [ ... ] }`);
  return set;
}

// The task text names the container path of the repository; the agent gets the
// project directory instead (composeMessage names it), and `sbx` to run code.
export const LOCATION = /A code repository is available in the `\/(?:app|testbed)` directory\./g;

export const SANDBOX_NOTE = [
  'Running code:',
  '',
  "The project's toolchain (language runtime, dependencies and services) is installed in a container, not on this machine.",
  'Run every build, test or script through `sbx`, which runs its arguments in that container, in the matching directory of the project, with no network access.',
  'For example `sbx <test command>`, or `sbx "<command> && <command>"` for a shell command line.',
  'Edits you make to the project files are visible to `sbx` at once, and files `sbx` writes appear in the project.',
].join('\n');

/** Observe commands the Pi planner may run while planning: the task's tests, through sbx. */
export const PLAN_OBSERVE = [
  'sbx go test',
  'sbx go vet',
  'sbx go build',
  'sbx python -m pytest',
  'sbx pytest',
  'sbx npx mocha',
  'sbx npm test',
  'sbx npx jest',
  'sbx git status',
  'sbx git diff',
];

/** The task text as every arm gets it. Throws when the location sentence is not there exactly once. */
export function taskPrompt(instruction) {
  const n = [...instruction.matchAll(LOCATION)].length;
  if (n !== 1) throw new Error(`expected the repository location sentence once in the instruction, found ${n}`);
  return `${instruction.replace(LOCATION, 'A code repository is available in the project directory.').trimEnd()}\n\n${SANDBOX_NOTE}\n`;
}
