// ProgramBench tasks, read from local checkouts kept outside this repository:
// the benchmark's own repository (task list) and mini-swe-agent (the baseline
// agent's task text and limits). Only task ids and the checkouts' commits are
// recorded here.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { sh } from '../lib/util.mjs';

/** Directory holding the checkouts (`ProgramBench`, `mini-swe-agent`) and the grader's downloads (`hf`). */
export const PB_HOME_ENV = 'PLAN_EXECUTE_PB_HOME';
export const DEFAULT_PB_HOME = join(homedir(), '.cache', 'pb');
export const IMAGE_TAG = 'task_cleanroom_v6';

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]*__[A-Za-z0-9_.-]+\.[0-9a-f]{7}$/;
const BASELINE_CONFIG = join('src', 'minisweagent', 'config', 'benchmarks', 'programbench.yaml');

export function pbHome(env = process.env) {
  return resolve(env[PB_HOME_ENV] || DEFAULT_PB_HOME);
}
export const benchRoot = (env = process.env) => join(pbHome(env), 'ProgramBench');
export const promptRoot = (env = process.env) => join(pbHome(env), 'mini-swe-agent');
const tasksDir = (env) => join(benchRoot(env), 'src', 'programbench', 'data', 'tasks');

/** A checkout's commit, so a record names the exact task list and task text it ran. */
export function commitOf(root) {
  const r = sh('git', ['-C', root, 'rev-parse', 'HEAD']);
  return r.code === 0 ? r.stdout.trim() : null;
}

/** The image of a task, as the benchmark names it. */
export function imageName(id) {
  return `programbench/${id.replaceAll('__', '_1776_')}:${IMAGE_TAG}`;
}

/** Top-level `key: value` lines of a task.yaml. */
export function parseTaskYaml(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const kv = line.match(/^([A-Za-z_]+):\s*(\S.*)$/);
    if (kv) out[kv[1]] = kv[2].trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return out;
}

export function loadTask(id, { env = process.env } = {}) {
  if (!ID.test(id)) throw new Error(`invalid task id: ${id}`);
  const file = join(tasksDir(env), id, 'task.yaml');
  if (!existsSync(file))
    throw new Error(
      `task ${id} not found under ${tasksDir(env)} (set ${PB_HOME_ENV} to the directory holding the ProgramBench checkout)`,
    );
  const y = parseTaskYaml(readFileSync(file, 'utf8'));
  return {
    id,
    repo: y.repository ?? null,
    language: y.language ?? null,
    difficulty: y.difficulty ?? null,
    image: imageName(id),
  };
}

export function listTaskIds({ env = process.env } = {}) {
  return readdirSync(tasksDir(env))
    .filter((d) => ID.test(d))
    .sort();
}

/** The text of a YAML literal block (`key: |`), dedented. Throws when the key is not there exactly once. */
export function yamlBlock(text, key) {
  const lines = text.split('\n');
  const starts = lines.flatMap((l, i) => (new RegExp(`^\\s*${key}:\\s*\\|\\s*$`).test(l) ? [i] : []));
  if (starts.length !== 1) throw new Error(`expected the block ${key} once, found ${starts.length}`);
  const indentOf = (l) => l.match(/^ */)[0].length;
  const body = [];
  for (const l of lines.slice(starts[0] + 1)) {
    if (l.trim() !== '' && indentOf(l) <= indentOf(lines[starts[0]])) break;
    body.push(l);
  }
  const indent = Math.min(...body.filter((l) => l.trim() !== '').map(indentOf));
  return (
    body
      .map((l) => l.slice(indent))
      .join('\n')
      .trim() + '\n'
  );
}

/** The baseline agent's task text and wall-clock limit, from the mini-swe-agent checkout. */
export function loadBaseline({ env = process.env } = {}) {
  const file = join(promptRoot(env), BASELINE_CONFIG);
  if (!existsSync(file))
    throw new Error(
      `baseline config not found: ${file} (set ${PB_HOME_ENV} to the directory holding the mini-swe-agent checkout)`,
    );
  const text = readFileSync(file, 'utf8');
  const wall = text.match(/^\s*wall_time_limit_seconds:\s*(\d+)\s*$/m);
  if (!wall) throw new Error(`${file}: no wall_time_limit_seconds`);
  return {
    system: yamlBlock(text, 'system_template'),
    instance: yamlBlock(text, 'instance_template'),
    wallTimeSec: Number(wall[1]),
  };
}

/** Seconds after which `sbx` stops a command: the baseline's per-command timeout. */
export const COMMAND_TIMEOUT_SEC = 180;

// The baseline agent lives in the container; here the agent edits the workspace on
// the host and reaches the container through `sbx`.
export const SANDBOX_NOTE = [
  '## Where things run',
  '',
  'The workspace root is the project directory: read and edit its files directly.',
  'Everything else runs in a container that has the workspace mounted, the toolchains and tmux installed, and no network.',
  'Run every command that executes something (the reference `./executable`, compilers, `./compile.sh`, your tests, tmux for a TUI) through `sbx`, which runs its arguments in that container, in the matching directory of the workspace.',
  'For example `sbx ./executable --help`, or `sbx "<command> && <command>"` for a shell command line.',
  `\`sbx\` stops a command after ${COMMAND_TIMEOUT_SEC} seconds; start a longer job in the background there and poll it.`,
  'Do not run the reference executable, a compiler or a package manager directly on this machine, and do not use the network from it: `compile.sh` will be run in such a container, offline, on a fresh copy of your files.',
  'The workspace as you leave it is your submission. Say so in your last message when you are done.',
].join('\n');

// Everything from this heading on describes the baseline agent's own command loop.
const SCAFFOLD_SECTION = '## Command Execution Rules';

/**
 * The task text as every arm gets it: the baseline's rules and task description,
 * its command-loop section replaced by the sandbox note. Throws when the baseline
 * text no longer has the expected shape.
 */
export function taskPrompt({ system, instance }) {
  const parts = instance.split(SCAFFOLD_SECTION);
  if (parts.length !== 2)
    throw new Error(`expected "${SCAFFOLD_SECTION}" once in the baseline task text, found ${parts.length - 1}`);
  const text = `${system.trim()}\n\n${parts[0].trim()}\n\n${SANDBOX_NOTE}\n`;
  if (/\{\{|\{%/.test(text)) throw new Error('the baseline task text has a template placeholder left');
  return text;
}
