// Common usage schema. One record per model call (one assistant response).
//
// usage@1 = {
//   schema: 'usage@1',
//   source: 'claude-code' | 'codex' | 'antigravity' | 'pi',
//   session: string,              // sha256 prefix of the provider session id (never the id itself)
//   ts: ISO-8601 | null,          // response time as logged by the provider
//   provider: string | null, model: string | null,
//   phase: 'planner' | 'executor' | 'solo' | null,
//   uncached_input: int | null,   // input tokens billed at the full input rate
//   cache_read: int | null,
//   cache_write: int | null,      // all cache writes (any TTL)
//   cache_write_1h: int | null,   // subset of cache_write written with a 1 h TTL, when the source says
//   output: int | null,           // all output tokens, reasoning included
//   reasoning_output: int | null, // subset of output, when the source reports it
//   reported_cost_usd: number | null  // only when the harness itself reports a cost (Pi)
// }
// null means "the source does not report this"; it is never replaced by a guess.
import { createHash } from 'node:crypto';

export const COUNTERS = ['uncached_input', 'cache_read', 'cache_write', 'output', 'reasoning_output'];

export const hashId = (id) => (id == null ? null : createHash('sha256').update(String(id)).digest('hex').slice(0, 12));

const int = (v) => (v == null || Number.isNaN(Number(v)) ? null : Math.trunc(Number(v)));

export function makeUsage(f) {
  return {
    schema: 'usage@1',
    source: f.source,
    session: f.session ?? null,
    ts: f.ts ?? null,
    provider: f.provider ?? null,
    model: f.model ?? null,
    phase: f.phase ?? null,
    uncached_input: int(f.uncached_input),
    cache_read: int(f.cache_read),
    cache_write: int(f.cache_write),
    cache_write_1h: int(f.cache_write_1h),
    output: int(f.output),
    reasoning_output: int(f.reasoning_output),
    reported_cost_usd: f.reported_cost_usd == null ? null : Number(f.reported_cost_usd),
  };
}

/** Which counters a set of records actually carries (true = every record has it). */
export function availability(records) {
  const out = {};
  for (const c of [...COUNTERS, 'cache_write_1h', 'reported_cost_usd']) {
    const n = records.filter((r) => r[c] != null).length;
    out[c] = records.length === 0 ? null : n === records.length ? true : n === 0 ? false : 'partial';
  }
  return out;
}

/** Sum per (provider, model, phase). A counter is null when no record carries it. */
export function aggregate(records) {
  const groups = new Map();
  for (const r of records) {
    const k = JSON.stringify([r.provider, r.model, r.phase]);
    if (!groups.has(k)) groups.set(k, { provider: r.provider, model: r.model, phase: r.phase, calls: 0, records: [] });
    const g = groups.get(k);
    g.calls += 1;
    g.records.push(r);
  }
  return [...groups.values()].map(({ records: rs, ...g }) => {
    const row = { ...g };
    for (const c of [...COUNTERS, 'cache_write_1h', 'reported_cost_usd']) {
      const vals = rs.map((r) => r[c]).filter((v) => v != null);
      row[c] = vals.length === 0 ? null : vals.reduce((a, b) => a + b, 0);
      if (vals.length > 0 && vals.length < rs.length) (row.partial ??= []).push(c);
    }
    const ts = rs.map((r) => Date.parse(r.ts)).filter((t) => !Number.isNaN(t));
    row.first_ts = ts.length ? new Date(Math.min(...ts)).toISOString() : null;
    row.last_ts = ts.length ? new Date(Math.max(...ts)).toISOString() : null;
    return row;
  });
}
