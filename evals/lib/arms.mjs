import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_DIR } from './paths.mjs';

export function loadArms(file = join(CONFIG_DIR, 'arms.json')) {
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  const resolveModel = (v) => (typeof v === 'string' && v.startsWith('$') ? cfg.models[v.slice(1)] ?? null : v ?? null);
  cfg.arms = cfg.arms.map((a) => ({ ...a, planner: resolveModel(a.planner), executor: resolveModel(a.executor) }));
  return cfg;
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
