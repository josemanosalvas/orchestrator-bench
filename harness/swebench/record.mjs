// One SWE-bench Pro result record: the replay grade of the run's patch, the
// patch's size, the transcript rules shared with the fixture benchmark, and
// usage. No message text, command text or absolute path.
import { commonRules, protocolRules } from '../lib/rules.mjs';
import { fileURLToPath } from 'node:url';
import { availability } from '../lib/telemetry/schema.mjs';
import { aggregateWithCosts, loadPrices } from '../lib/telemetry/cost.mjs';
import { BENCHMARK_NAMES } from './tasks.mjs';

export const SBP_RESULT_SCHEMA = 'plan-execute-evals/sbp-result@1';

/** The SWE-bench price table: every model of the providers in use, with long-input tiers, priced per request. */
export const SBP_PRICES = fileURLToPath(new URL('./prices.json', import.meta.url));

/** Calls of a web tool: the benchmark's protocol keeps the agent offline, which a host harness cannot enforce. */
export function webCalls(events) {
  return (events ?? []).filter((e) => e.blocked !== true && e.class === 'web').length;
}

export function usageSummary(usage) {
  if (!usage) return null;
  const prices = loadPrices(SBP_PRICES);
  const rows = aggregateWithCosts(usage, prices);
  const costs = rows.map((r) => r.cost_usd_est);
  return {
    price_table: prices.version,
    cost_label: 'estimate',
    by_model_phase: rows,
    availability: availability(usage),
    cost_usd_est: costs.some((c) => c == null) ? null : Math.round(costs.reduce((a, b) => a + b, 0) * 1e6) / 1e6,
  };
}

/** The transcript rules of a run's events (null without events). */
export function recordRules(events, armDef) {
  if (!events) return null;
  const rules = { common: commonRules(events), web_calls: webCalls(events) };
  if (armDef?.protocol) rules.protocol = protocolRules(events);
  return rules;
}

/**
 * Why a run does not count. From its rules: evaluation data could have reached
 * the model (rules from before `eval_internals_reached` count every access).
 * From its runner block: the session ended on a provider rate limit, usage limit
 * or quota, so the agent was cut off and the patch is whatever it had so far.
 */
export function voidReason(rules, runner = null) {
  const c = rules?.common;
  if ((c?.eval_internals_reached ?? c?.eval_internals_access) > 0) return 'read evaluation internals';
  return runner?.ended_on === 'provider-limit' ? 'ended on a provider limit' : null;
}

/** The record's numbers for a patch (collectPatch's stats). */
const patchBlock = (s) => ({
  files: s.files.length,
  added: s.added,
  removed: s.removed,
  bytes: s.bytes,
  sha256: s.sha256,
  commits_added: s.commits_added,
  ...(s.core_dumps_left_out ? { core_dumps_left_out: s.core_dumps_left_out } : {}),
});
/** The record's fields of a replay (replayPatch). */
const replayBlock = (r) => ({
  reward: r.reward,
  apply: r.apply,
  verifier_exit: r.verifier_exit,
  duration_ms: r.duration_ms,
  timed_out: r.timed_out,
  tests: r.tests ?? null,
});

/**
 * The record's `before_final_review`: the patch when the final review started
 * and its grade, which is null when the review left the patch as it was (the
 * run's own grade is then the grade of both). Null when that patch could not be
 * collected.
 */
export const beforeFinalReview = ({ stats, replay = null }) =>
  stats ? { patch: patchBlock(stats), replay: replay && replayBlock(replay) } : null;

export function buildRecord({
  manifest,
  task,
  sbpCommit,
  armDef,
  rep = 1,
  timing = {},
  patchStats,
  replay,
  events = null,
  usage = null,
  finalText = null,
  runner = null,
}) {
  const rules = recordRules(events, armDef);
  const started = timing.started_at ? Date.parse(timing.started_at) : null;
  const ended = timing.ended_at ? Date.parse(timing.ended_at) : null;
  const why = voidReason(rules, runner);
  return {
    schema: SBP_RESULT_SCHEMA,
    run_id: manifest.runId,
    // The converted SWE-rebench tasks are a download, not a checkout: a commit found there would be that of whatever repository the directory sits in.
    benchmark: {
      name: BENCHMARK_NAMES[task.source] ?? BENCHMARK_NAMES['swebench-pro'],
      commit: task.source === 'swe-rebench' ? null : (sbpCommit ?? null),
    },
    task: task.id,
    repo: task.repo,
    hard51: task.hard,
    arm: armDef?.id ?? manifest.arm ?? null,
    rep,
    graded_at: new Date().toISOString(),
    started_at: timing.started_at ?? null,
    ended_at: timing.ended_at ?? null,
    wall_clock_ms: started != null && ended != null ? ended - started : null,
    // Resolved counts only for a run that did not read the benchmark's own files and was not cut off by a provider limit.
    resolved: replay.resolved && !why,
    void: why,
    replay: replayBlock(replay),
    patch: patchBlock(patchStats),
    base_dirty: manifest.baseDirty ?? null,
    rules,
    usage: usageSummary(usage),
    inputs: { final_message: finalText != null, events: events != null, usage: usage != null },
    runner,
  };
}
