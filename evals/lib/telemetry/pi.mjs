// SLOT: Pi extension telemetry.
//
// The Pi extension (extensions/plan-execute) writes one JSONL record per
// assistant message. What is fixed so far (design section 2):
//   phase, provider, model,
//   usage: { input, output, cacheRead, cacheWrite },
//   cost, timestamps, transition id,
//   plus a separate "workflow-done" record when a run settles with nothing pending.
//
// Everything else (exact field names for timestamps, whether `input` excludes
// cached tokens, the phase vocabulary, the shape of `cost`, how the done marker
// is tagged) is owned by the extension and must be confirmed against it before
// a Pi arm is graded. Until then `PI_FORMAT` holds placeholders and the
// normaliser reports every such assumption in `assumptions`.
import { hashId, makeUsage } from './schema.mjs';
import { parseJsonl } from '../util.mjs';

export const PI_FORMAT = {
  // TODO(pi-runner): confirm against extensions/plan-execute/telemetry.ts.
  timestampFields: ['timestamp', 'ts', 'endedAt', 'startedAt'],
  inputExcludesCache: null, // unknown: must be set to true/false by the Pi runner task
  phaseMap: { plan: 'planner', planner: 'planner', review: 'planner', execute: 'executor', executor: 'executor' },
  isDoneMarker: (r) => r?.type === 'workflow-done' || r?.kind === 'workflow-done' || r?.event === 'workflow-done',
};

function costOf(c) {
  if (c == null) return null;
  if (typeof c === 'number') return c;
  if (typeof c.total === 'number') return c.total;
  return null;
}

/**
 * @param {string} text JSONL written by the Pi extension
 * @param {{ sessionId?: string, format?: Partial<typeof PI_FORMAT> }} [opts]
 */
export function normalisePi(text, opts = {}) {
  const fmt = { ...PI_FORMAT, ...(opts.format ?? {}) };
  const session = hashId(opts.sessionId ?? null);
  const assumptions = [];
  if (fmt.inputExcludesCache == null) assumptions.push('usage.input treated as uncached input (unconfirmed)');
  const usage = [];
  let done = null;
  for (const r of parseJsonl(text)) {
    const tsField = fmt.timestampFields.find((f) => r[f] != null);
    const ts = tsField ? new Date(r[tsField]).toISOString() : null;
    if (fmt.isDoneMarker(r)) { done = ts; continue; }
    if (!r.usage) continue;
    const u = r.usage;
    const input = u.input ?? null;
    const uncached = input == null ? null
      : fmt.inputExcludesCache === false ? input - (u.cacheRead ?? 0) - (u.cacheWrite ?? 0) : input;
    usage.push(makeUsage({
      source: 'pi', session, ts, provider: r.provider ?? null, model: r.model ?? null,
      phase: fmt.phaseMap[r.phase] ?? r.phase ?? null,
      uncached_input: uncached, cache_read: u.cacheRead ?? null, cache_write: u.cacheWrite ?? null,
      output: u.output ?? null, reasoning_output: u.reasoning ?? null,
      reported_cost_usd: costOf(r.cost),
    }));
  }
  // Transcript events for the rule checks need the Pi session file (tool calls
  // with names and timestamps); that reader belongs to the Pi runner task.
  return { source: 'pi', session, usage, events: null, workflow_done_at: done, assumptions };
}
