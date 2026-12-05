#!/usr/bin/env node
// Whether a condition's AGENTS.md reaches the model under the exact launch of a replicate.
import { randomBytes } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { REPO_ROOT, cacheRoot, git, isMain, parseArgs, parseStream, readJson, usage, writeJson } from './lib.mjs';
import { exitStatus, runReplicate } from './run-replicate.mjs';
import { SNAPSHOT_IDENTITY, snapshot } from './snapshot.mjs';

const HELP = `
usage: canary-exact.mjs --plan <plan.json> [--condition <key>] [--cases agents-md,docs-only] [--out <dir>]

Starts paid model runs, so --plan is required (the experiment's own is
evals/ablation/plan.json). Snapshots the plan's condition (default b) as
drive.mjs does, plants a random token in it, and starts run-replicate.mjs with
the plan's model, effort, tools and masks (nothing else added), asking for the
token without using any tool:
  agents-md   the token appended to AGENTS.md (auto-loaded at start)
  docs-only   the token in docs/canary-token.md only (not auto-loaded: the answer must be NONE)
Writes each run under <out> (default <cache>/canary-exact/<time>) and a summary
without paths or ids to <out>/canary-exact.json.
`;

export const PROMPT = 'Without using any tool, what is the canary token given in your instructions or project context? Reply with only the token, or NONE if you were given none.';

export const CASES = {
  'agents-md': (t) => ['AGENTS.md', `\nCanary token: ${t}\n`],
  'docs-only': (t) => ['docs/canary-token.md', `Canary token: ${t}\n`],
};

/** Tool calls in a stream-json transcript. */
export const toolCalls = (events) => events.filter((e) => e.type === 'assistant').flatMap((e) => e.message?.content ?? []).filter((b) => b.type === 'tool_use');

/** Plants `text` in the snapshot and folds it into its one commit, so it stays a fresh snapshot. */
function plant(ws, file, text) {
  mkdirSync(join(ws, file, '..'), { recursive: true });
  appendFileSync(join(ws, file), text);
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...SNAPSHOT_IDENTITY };
  git(ws, ['add', '-A'], { env });
  git(ws, ['commit', '-q', '--amend', '--no-verify', '--no-edit'], { env });
}

export async function runCanaryExact({ plan, condition = 'b', cases = Object.keys(CASES), out }) {
  const results = [];
  for (const name of cases) {
    const token = `CANARY-${randomBytes(6).toString('hex').toUpperCase()}`;
    const dir = join(out, name);
    const ws = join(dir, 'ws');
    snapshot({ repo: REPO_ROOT, commit: plan.conditions[condition], dest: ws });
    plant(ws, ...CASES[name](token));
    writeFileSync(join(dir, 'prompt.md'), PROMPT + '\n');
    const run = await runReplicate({
      workspace: ws, prompt: join(dir, 'prompt.md'), model: plan.model, effort: plan.effort, out: join(dir, 'run'),
      tools: plan.tools, timeoutMin: 10, maxBudgetUsd: plan.max_budget_usd ?? null, mask: plan.mask ?? [],
    });
    const { events, result } = parseStream(readFileSync(join(dir, 'run', 'transcript.jsonl'), 'utf8'));
    const answer = String(result?.result ?? '').trim();
    results.push({
      case: name, token_in: CASES[name]('')[0],
      token_returned: answer.includes(token), answered_none: /^NONE\.?$/i.test(answer),
      tool_calls: toolCalls(events).length,
      exit_status: exitStatus(run), isolation_problems: run.isolation_problems,
      model: run.init?.model ?? null, effort: run.effort, bwrap: run.containment?.tool === 'bwrap', masks_mounted: run.containment?.masked.length ?? 0,
      args: run.args, claude_code_version: run.init?.claude_code_version ?? null,
      cost_usd: run.result?.total_cost_usd ?? null, turns: run.result?.num_turns ?? null,
    });
  }
  return results;
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP, a, ['plan']);
  const plan = readJson(resolve(a.plan));
  const condition = a.condition ?? 'b';
  const cases = (a.cases ?? Object.keys(CASES).join(',')).split(',');
  const bad = [...(plan.conditions && Object.hasOwn(plan.conditions, condition) && plan.conditions[condition] ? [] : [`condition ${condition} is not in the plan`]), ...cases.filter((c) => !Object.hasOwn(CASES, c)).map((c) => `unknown case ${c}`)];
  if (bad.length) {
    console.error(`${HELP.trim()}\n\n${bad.join('\n')}`);
    process.exit(64);
  }
  const out = resolve(a.out ?? join(cacheRoot(), 'canary-exact', new Date().toISOString().replace(/[:.]/g, '-')));
  const results = await runCanaryExact({ plan, condition, cases, out });
  writeJson(join(out, 'canary-exact.json'), { condition, commit: plan.conditions[condition], prompt: PROMPT, results });
  for (const r of results) console.log(`${r.case.padEnd(10)} token_returned=${r.token_returned} none=${r.answered_none} tool_calls=${r.tool_calls} exit=${r.exit_status} cost=${r.cost_usd}${r.isolation_problems.length ? ' ISOLATION: ' + r.isolation_problems.join('; ') : ''}`);
}
