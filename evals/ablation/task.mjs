// Task directory layout and its validator.
//
// <task dir>/
//   task.json           described by TASK_SCHEMA below
//   <prompt>            the prompt sent to the agent (task.json `prompt`)
//   <reference_patch>   a git patch against the base snapshot that solves the task
//   <hidden test files> copied into the finished workspace only at probe time
//
// One hidden test entry is one probe: the score uses the fraction of entries
// whose command exits 0. A hidden test marked "guard": true protects existing
// behaviour: it must pass on the base and with the reference; every other
// hidden test must fail on the base and pass with the reference
// (validate-task.mjs). Guards count in the probe fraction like any other probe. Existing checks run on the finished tree before any
// hidden file is copied in, so a hidden file can never be picked up by them.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, normalize } from 'node:path';

/** Checks run when task.json names none: the repository's own. */
export const DEFAULT_CHECKS = [
  { id: 'root-check', cwd: '.', cmd: ['npm', 'run', 'check'], timeout_s: 900 },
  { id: 'evals-tests', cwd: 'evals', cmd: ['node', '--test'], timeout_s: 900 },
];
export const DEFAULT_TIMEOUT_S = 600;

const ID = '^[a-z0-9][a-z0-9._-]{0,63}$';
const command = {
  type: 'object', additionalProperties: false, required: ['id', 'cmd'],
  properties: {
    id: { type: 'string', pattern: ID },
    cwd: { type: 'string', description: 'directory inside the workspace to run in; default "."' },
    cmd: { type: 'array', minItems: 1, items: { type: 'string' }, description: 'argv, run without a shell' },
    timeout_s: { type: 'number', exclusiveMinimum: 0 },
  },
};

/** JSON Schema (draft 2020-12) of task.json. validateTask enforces it plus the file checks. */
export const TASK_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'ablation/task@1',
  type: 'object', additionalProperties: false,
  required: ['schema', 'id', 'prompt', 'reference_patch', 'hidden_tests'],
  properties: {
    schema: { const: 'ablation/task@1' },
    id: { type: 'string', pattern: ID },
    prompt: { type: 'string', description: 'prompt file, relative to the task dir' },
    reference_patch: { type: 'string', description: 'git patch against the base snapshot, relative to the task dir' },
    hidden_tests: {
      type: 'array', minItems: 1,
      items: {
        ...command,
        required: ['id', 'file', 'dest', 'cmd'],
        properties: {
          ...command.properties,
          file: { type: 'string', description: 'test file, relative to the task dir' },
          dest: { type: 'string', description: 'where the file goes in the workspace, relative to its root' },
          guard: { type: 'boolean', description: 'true: guards existing behaviour, so it passes on the base as well as with the reference; default false' },
        },
      },
    },
    checks: { type: 'array', items: command, description: `existing checks; default ${DEFAULT_CHECKS.map((c) => c.id).join(', ')}` },
    notes: { type: 'string' },
  },
};

const isRel = (p) => typeof p === 'string' && p.length > 0 && !isAbsolute(p) && !normalize(p).split(/[\\/]/).includes('..');

/**
 * Problems with a parsed task.json (empty when valid). With `dir`, also checks
 * that the files it names exist.
 * @returns {string[]}
 */
export function validateTask(t, dir = null) {
  const p = [];
  if (!t || typeof t !== 'object' || Array.isArray(t)) return ['task.json must be an object'];
  const known = new Set(Object.keys(TASK_SCHEMA.properties));
  for (const k of Object.keys(t)) if (!known.has(k)) p.push(`unknown field ${k}`);
  for (const k of TASK_SCHEMA.required) if (t[k] == null) p.push(`missing ${k}`);
  if (t.schema != null && t.schema !== 'ablation/task@1') p.push(`schema must be "ablation/task@1"`);
  if (t.id != null && !new RegExp(ID).test(t.id)) p.push(`id ${JSON.stringify(t.id)} does not match ${ID}`);
  for (const k of ['prompt', 'reference_patch']) {
    if (t[k] == null) continue;
    if (!isRel(t[k])) p.push(`${k} must be a relative path inside the task dir`);
    else if (dir && !isFile(join(dir, t[k]))) p.push(`${k} ${t[k]} not found`);
  }
  const cmdProblems = (c, where, extra = []) => {
    if (!c || typeof c !== 'object') return [`${where} must be an object`];
    const q = [];
    const allowed = new Set(['id', 'cwd', 'cmd', 'timeout_s', ...extra]);
    for (const k of Object.keys(c)) if (!allowed.has(k)) q.push(`${where}: unknown field ${k}`);
    if (typeof c.id !== 'string' || !new RegExp(ID).test(c.id)) q.push(`${where}: id must match ${ID}`);
    if (!Array.isArray(c.cmd) || !c.cmd.length || !c.cmd.every((x) => typeof x === 'string')) q.push(`${where}: cmd must be a non-empty array of strings`);
    if (c.cwd != null && !isRel(c.cwd) && c.cwd !== '.') q.push(`${where}: cwd must be relative to the workspace`);
    if (c.timeout_s != null && !(typeof c.timeout_s === 'number' && c.timeout_s > 0)) q.push(`${where}: timeout_s must be a positive number`);
    return q;
  };
  if (t.hidden_tests != null) {
    if (!Array.isArray(t.hidden_tests) || !t.hidden_tests.length) p.push('hidden_tests must be a non-empty array');
    else {
      const ids = new Set(), dests = new Set();
      t.hidden_tests.forEach((h, i) => {
        const where = `hidden_tests[${i}]`;
        p.push(...cmdProblems(h, where, ['file', 'dest', 'guard']));
        if (!h || typeof h !== 'object') return;
        if (h.guard != null && typeof h.guard !== 'boolean') p.push(`${where}: guard must be a boolean`);
        if (ids.has(h.id)) p.push(`${where}: duplicate id ${h.id}`);
        ids.add(h.id);
        if (!isRel(h.file)) p.push(`${where}: file must be a relative path inside the task dir`);
        else if (dir && !isFile(join(dir, h.file))) p.push(`${where}: file ${h.file} not found`);
        if (!isRel(h.dest)) p.push(`${where}: dest must be a relative path inside the workspace`);
        else if (/^(\.git|node_modules)(\/|$)/.test(normalize(h.dest))) p.push(`${where}: dest may not be under .git or node_modules`);
        if (dests.has(h.dest)) p.push(`${where}: duplicate dest ${h.dest}`);
        dests.add(h.dest);
      });
    }
  }
  if (t.checks != null) {
    if (!Array.isArray(t.checks)) p.push('checks must be an array');
    else {
      const ids = new Set();
      t.checks.forEach((c, i) => {
        p.push(...cmdProblems(c, `checks[${i}]`));
        if (ids.has(c?.id)) p.push(`checks[${i}]: duplicate id ${c.id}`);
        ids.add(c?.id);
      });
    }
  }
  if (t.notes != null && typeof t.notes !== 'string') p.push('notes must be a string');
  return p;
}

function isFile(p) {
  try { return statSync(p).isFile(); } catch { return false; }
}

/** Reads and validates <dir>/task.json; throws listing every problem. */
export function loadTask(dir) {
  const file = join(dir, 'task.json');
  if (!existsSync(file)) throw new Error(`no task.json in ${dir}`);
  let t;
  try { t = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`task.json is not valid JSON: ${e.message}`); }
  const problems = validateTask(t, dir);
  if (problems.length) throw new Error(`task.json is not valid:\n  ${problems.join('\n  ')}`);
  return { ...t, checks: t.checks ?? DEFAULT_CHECKS, dir };
}
