import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_DIR } from './paths.mjs';

/** Environment variable naming an external arms file (same as `--arms-file`). */
export const ARMS_FILE_ENV = 'PLAN_EXECUTE_EVALS_ARMS_FILE';

/** When the planner reviews the executor's work: never, when the executor hands back (the extension's default), or then and once more at the end. */
export const REVIEW_MODES = ['never', 'stuck', 'final'];

/** Extension settings an arm may carry for its cells (written into the Pi agent dir's config). */
export const ARM_EXTENSION_KEYS = ['bashGuard', 'review', 'plannerPromptPath', 'executorPromptPath'];

/**
 * The public arms (`config/arms.json`), plus the arms of an external file when one is named
 * (`armsFile`, default `$PLAN_EXECUTE_EVALS_ARMS_FILE`). The external file is
 * `{ "arms": [ ... ] }` with arms in the public format; their ids must be new, and relative
 * prompt paths in their `extension` block are relative to that file. Its optional
 * `t3.targets` gives the `delegate_task` targets of its own T3 arms.
 */
export function loadArms(file = join(CONFIG_DIR, 'arms.json'), { armsFile = process.env[ARMS_FILE_ENV] || null } = {}) {
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  const resolveModel = (v, where) => {
    if (typeof v !== 'string' || !v.startsWith('$')) return v ?? null;
    if (!Object.hasOwn(cfg.models, v.slice(1)))
      throw new Error(
        `${where}: unknown model alias ${v} (known: ${Object.keys(cfg.models)
          .map((k) => `$${k}`)
          .join(', ')})`,
      );
    return cfg.models[v.slice(1)];
  };
  const prepare = (a, base, source) => {
    validateArm(a, source);
    const where = `${source}: arm ${JSON.stringify(a.id)}`;
    const arm = { ...a, planner: resolveModel(a.planner, where), executor: resolveModel(a.executor, where) };
    if (a.extension) {
      arm.extension = { ...a.extension };
      for (const k of ['plannerPromptPath', 'executorPromptPath'])
        if (arm.extension[k]) arm.extension[k] = resolve(base, arm.extension[k]);
    }
    return arm;
  };
  const ev = cfg.pi?.env_version;
  if (ev !== undefined && !(Number.isInteger(ev) && ev >= 1))
    throw new Error(`${file}: pi.env_version must be a positive integer`);
  cfg.arms = cfg.arms.map((a) => prepare(a, dirname(file), file));
  if (armsFile) {
    const path = resolve(armsFile);
    const ext = JSON.parse(readFileSync(path, 'utf8'));
    if (!ext || !Array.isArray(ext.arms)) throw new Error(`${path}: expected { "arms": [ ... ] }`);
    const unknown = Object.keys(ext).filter((k) => !['arms', 'note', 't3'].includes(k));
    if (unknown.length) throw new Error(`${path}: unknown key(s) ${unknown.join(', ')} (only "arms", "note" and "t3")`);
    const own = new Set();
    for (const a of ext.arms) {
      if (cfg.arms.some((x) => x.id === a?.id))
        throw new Error(`${path}: arm id ${JSON.stringify(a?.id)} is already defined`);
      cfg.arms.push(prepare(a, dirname(path), path));
      own.add(a.id);
    }
    for (const [id, t] of Object.entries(ext.t3?.targets ?? {})) {
      if (!own.has(id)) throw new Error(`${path}: t3 target ${JSON.stringify(id)} is not an arm of this file`);
      cfg.t3 = { ...cfg.t3, targets: { ...cfg.t3?.targets, [id]: t } };
    }
    cfg.armsFile = path;
  }
  return cfg;
}

/** The external arms file of a suite's runner: the `--arms-file` value, else `$PLAN_EXECUTE_EVALS_ARMS_FILE`, else `arms.json` beside the script. */
export function suiteArmsFile(option, scriptUrl) {
  if (option) return resolve(option);
  return process.env[ARMS_FILE_ENV] || fileURLToPath(new URL('./arms.json', scriptUrl));
}

function validateArm(a, source) {
  const where = `${source}: arm ${JSON.stringify(a?.id)}`;
  if (!a || typeof a.id !== 'string' || !a.id) throw new Error(`${source}: every arm needs a string id`);
  if (typeof a.harness !== 'string') throw new Error(`${where}: needs a harness`);
  if (a.prompt_version !== undefined && !(Number.isInteger(a.prompt_version) && a.prompt_version >= 1)) {
    throw new Error(`${where}: prompt_version must be a positive integer`);
  }
  if (a.harness === 'pi' && a.protocol === true && !(a.activation?.type === 'command' && a.activation.text))
    throw new Error(`${where}: a Pi pair needs an activation command, or the planner works alone`);
  if (a.extension === undefined) return;
  if (a.harness !== 'pi') throw new Error(`${where}: extension settings apply to Pi arms only`);
  if (!a.extension || typeof a.extension !== 'object' || Array.isArray(a.extension))
    throw new Error(`${where}: extension must be an object`);
  for (const [k, v] of Object.entries(a.extension)) {
    if (!ARM_EXTENSION_KEYS.includes(k))
      throw new Error(`${where}: unknown extension setting ${k} (allowed: ${ARM_EXTENSION_KEYS.join(', ')})`);
    if (k === 'bashGuard' && v !== 'allowlist' && v !== 'off')
      throw new Error(`${where}: bashGuard must be "allowlist" or "off"`);
    if (k === 'review' && !REVIEW_MODES.includes(v))
      throw new Error(`${where}: review must be one of ${REVIEW_MODES.join(', ')}`);
    if (k === 'review' && a.protocol !== true)
      throw new Error(`${where}: review needs protocol: true (a single model has no planner to review its work)`);
    if (k.endsWith('Path') && (typeof v !== 'string' || !v)) throw new Error(`${where}: ${k} must be a non-empty path`);
  }
}

/**
 * The exact message sent to the agent. Identical across arms except for the
 * activation line of arms whose activation is a prompt line.
 */
export function composeMessage({ arm, prompt, runDir }) {
  const lines = [];
  if (arm?.activation?.type === 'prompt-line') lines.push(arm.activation.text, '');
  lines.push(`The project is in ${runDir}. Work only inside that directory.`, '', prompt.trimEnd(), '');
  return lines.join('\n');
}
