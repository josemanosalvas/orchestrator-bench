// Writes the task text exactly as the agents were sent it (taskPrompt) to
// prompts/<set>/<short>.txt. Reads instruction.md only; never solution/ or tests/.
// usage: node build_prompts.mjs
// Environment: SWE_REBENCH_TASKS and SWEBENCH_PRO_TASKS (the v2/tasks directories),
// REB_TASKS_TSV (default <evals home>/sbp-rebench/tasks.tsv), HARD51_ORDER
// (default <evals home>/sbp-queue/hard51-order.tsv); the evals home is
// PLAN_EXECUTE_EVALS_HOME.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { taskPrompt } = await import(pathToFileURL(join(here, '..', '..', 'harness', 'swebench', 'tasks.mjs')).href);
if (typeof taskPrompt !== 'function') throw new Error('harness/swebench/tasks.mjs does not export taskPrompt');
const need = (name) => {
  if (!process.env[name]) throw new Error(`environment variable ${name} is not set`);
  return process.env[name];
};
const evalsHome = () => {
  if (process.env.PLAN_EXECUTE_EVALS_HOME) return process.env.PLAN_EXECUTE_EVALS_HOME;
  throw new Error('set PLAN_EXECUTE_EVALS_HOME');
};
const sets = {
  reb: {
    tsv: () => process.env.REB_TASKS_TSV || join(evalsHome(), 'sbp-rebench/tasks.tsv'),
    root: () => need('SWE_REBENCH_TASKS'),
  },
  hard51: {
    tsv: () => process.env.HARD51_ORDER || join(evalsHome(), 'sbp-queue/hard51-order.tsv'),
    root: () => need('SWEBENCH_PRO_TASKS'),
  },
};
for (const [name, s] of Object.entries(sets)) {
  const root = s.root();
  mkdirSync(join(here, 'prompts', name), { recursive: true });
  const rows = readFileSync(s.tsv(), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split('\t'));
  for (const [short, id] of rows) {
    const text = taskPrompt(readFileSync(join(root, id, 'instruction.md'), 'utf8'));
    writeFileSync(join(here, 'prompts', name, `${short}.txt`), text);
  }
  writeFileSync(join(here, 'prompts', `${name}.tsv`), rows.map((r) => r.slice(0, 2).join('\t')).join('\n') + '\n');
  console.log(name, rows.length);
}
