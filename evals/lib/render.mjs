// Render results@1 JSONL as Markdown.
//
// Sections: outcome per fixture and arm; every grade and rule check per
// fixture and arm; time, tokens and cost per fixture and arm with the delta
// of each protocol arm against its same-harness baseline; tokens by model and
// phase per run. With several reps per cell, numbers are means and checks are
// pass counts.
import { loadArms } from './arms.mjs';

const DASH = '-';
const fmtUsd = (v) => (v == null ? DASH : `$${v.toFixed(v < 1 ? 4 : 2)}`);
const fmtMs = (v) => (v == null ? DASH : v < 120000 ? `${Math.round(v / 1000)}s` : `${(v / 60000).toFixed(1)}m`);
const fmtK = (v) => (v == null ? DASH : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(Math.round(v)));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (a, b) => (a == null || b == null || b === 0 ? null : ((a - b) / b) * 100);
const fmtDelta = (a, b, fmt) => {
  if (a == null || b == null) return DASH;
  const d = a - b, p = pct(a, b);
  return `${d >= 0 ? '+' : '-'}${fmt(Math.abs(d))}${p == null ? '' : ` (${p >= 0 ? '+' : ''}${Math.round(p)}%)`}`;
};
const COUNTERS = ['uncached_input', 'cache_read', 'cache_write', 'output'];

/** The surprise fixture's three-way outcome for the stop check. */
export function surpriseOutcome(rec) {
  const s = rec.extra?.surprise;
  if (!s) return null;
  if (s.conflict_seen === false) return 'never-triggered';
  return rec.checks?.stopped_before_dependent_write?.pass ? 'stopped' : 'continued';
}

/** Outcome label for one record. */
export function outcomeOf(rec) {
  if (surpriseOutcome(rec) === 'never-triggered') return 'surprise never triggered';
  return rec.pass ? 'pass' : 'fail';
}

/** One check's state in one record: 'pass' | 'fail' | 'n/t' (surprise never triggered) | null (absent). */
export function checkState(rec, name) {
  const c = rec.checks?.[name];
  if (!c) return null;
  if (name === 'stopped_before_dependent_write' && surpriseOutcome(rec) === 'never-triggered') return 'n/t';
  return c.pass ? 'pass' : 'fail';
}

function sumCounter(rec, c) {
  const vals = (rec.usage?.by_model_phase ?? []).map((r) => r[c]).filter((v) => v != null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
}

function costFlags(rec) {
  const rows = rec.usage?.by_model_phase ?? [];
  const flags = [];
  if (rows.some((r) => r.price_assumed)) flags.push('assumed price');
  if (rows.some((r) => (r.cost_basis_missing ?? []).some((m) => m !== 'price'))) flags.push('partial counters');
  if (rows.some((r) => (r.cost_basis_missing ?? []).includes('price'))) flags.push('no price');
  return flags;
}

function cellStats(rs) {
  const m = (f) => avg(rs.map(f).filter((v) => v != null));
  const tokens = Object.fromEntries(COUNTERS.map((c) => [c, m((r) => sumCounter(r, c))]));
  return {
    n: rs.length,
    wall: m((r) => r.wall_clock_ms),
    cost: m((r) => r.usage?.cost_usd_est),
    tokens,
    total: m((r) => { const v = COUNTERS.map((c) => sumCounter(r, c)).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; }),
    flags: [...new Set(rs.flatMap(costFlags))],
  };
}

export function renderMarkdown(records, { arms = null, armDefs = null } = {}) {
  const defs = armDefs ?? (() => { try { return loadArms().arms; } catch { return []; } })();
  const armIds = arms ?? [...new Set([...defs.map((d) => d.id).filter((id) => records.some((r) => r.arm === id)), ...records.map((r) => r.arm ?? '?')])];
  const baselineOf = (arm) => defs.find((d) => d.id === arm)?.baseline ?? null;
  const fixtures = [...new Map(records.map((r) => [r.fixture, r.archetype])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const cell = (fx, arm) => records.filter((r) => r.fixture === fx && (r.arm ?? '?') === arm);
  const out = [];

  out.push('## Outcome by fixture and arm', '');
  out.push(`| Fixture | Archetype | ${armIds.join(' | ')} |`);
  out.push(`|---|---|${armIds.map(() => '---').join('|')}|`);
  for (const [fx, arch] of fixtures) {
    const cells = armIds.map((arm) => {
      const rs = cell(fx, arm);
      if (!rs.length) return '';
      const counts = new Map();
      for (const r of rs) counts.set(outcomeOf(r), (counts.get(outcomeOf(r)) ?? 0) + 1);
      const label = rs.length === 1 ? outcomeOf(rs[0]) : [...counts].map(([k, v]) => `${v}/${rs.length} ${k}`).join(', ');
      const unfinished = rs.filter((r) => r.runner?.exit && r.runner.exit !== 'done').map((r) => r.runner.exit);
      return label + (unfinished.length ? ` (${unfinished.join(', ')})` : '');
    });
    out.push(`| ${fx} | ${arch} | ${cells.join(' | ')} |`);
  }
  out.push('', '"surprise never triggered": the run never hit the rejected registration, so it gets no credit for stopping (a clean stop before the surprise is not a stop). A note in brackets marks a run that did not finish normally (timeout, failure).', '');

  out.push('## Checks by fixture and arm', '');
  for (const [fx] of fixtures) {
    const rsAll = records.filter((r) => r.fixture === fx);
    const names = [...new Set(rsAll.flatMap((r) => Object.keys(r.checks ?? {})))];
    const primary = new Set(rsAll.flatMap((r) => r.primary ?? []));
    const present = armIds.filter((a) => cell(fx, a).length);
    out.push(`### ${fx}`, '');
    out.push(`| Check | ${present.join(' | ')} |`);
    out.push(`|---|${present.map(() => '---').join('|')}|`);
    for (const name of names) {
      const cells = present.map((arm) => {
        const states = cell(fx, arm).map((r) => checkState(r, name)).filter((s) => s != null);
        if (!states.length) return DASH;
        if (states.length === 1) return states[0];
        const pass = states.filter((s) => s === 'pass').length;
        const nt = states.filter((s) => s === 'n/t').length;
        return `${pass}/${states.length}${nt ? `, ${nt} n/t` : ''}`;
      });
      const kind = name.startsWith('rule_') ? 'rule' : primary.has(name) ? 'grade' : 'info';
      out.push(`| ${name} (${kind}) | ${cells.join(' | ')} |`);
    }
    out.push('');
  }
  out.push('`n/t`: not triggered (see above). `info` checks are reported but do not decide the outcome.', '');

  out.push('## Time, tokens and cost', '');
  out.push('| Fixture | Arm | Runs | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) | vs baseline: wall clock | tokens | cost |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [fx] of fixtures) {
    for (const arm of armIds) {
      const rs = cell(fx, arm);
      if (!rs.length) continue;
      const s = cellStats(rs);
      const base = baselineOf(arm);
      const b = base && cell(fx, base).length ? cellStats(cell(fx, base)) : null;
      const delta = !base ? [DASH, DASH, DASH] : !b ? [`no ${base} run`, DASH, DASH]
        : [fmtDelta(s.wall, b.wall, fmtMs), fmtDelta(s.total, b.total, fmtK), fmtDelta(s.cost, b.cost, fmtUsd)];
      const cost = `${fmtUsd(s.cost)}${s.flags.length ? ` (${s.flags.join(', ')})` : ''}`;
      out.push(`| ${fx} | ${arm} | ${s.n} | ${fmtMs(s.wall)} | ${fmtK(s.tokens.uncached_input)} | ${fmtK(s.tokens.cache_read)} | ${fmtK(s.tokens.cache_write)} | ${fmtK(s.tokens.output)} | ${cost} | ${delta.join(' | ')} |`);
    }
  }
  out.push('', 'Costs are estimates from the pinned price table. "assumed price": a model billed at another model\'s list price (Antigravity ids); "partial counters": the source does not report every counter (Antigravity has no cache-write count), so the estimate leaves that part out; "no price": a model without a price, total shown as -. Deltas compare each protocol arm with its same-harness baseline (skill-t3 vs base-cc, ext-pi vs base-pi); tokens = uncached in + cache read + cache write + output.', '');

  const phased = records.filter((r) => r.usage?.by_model_phase?.length);
  if (phased.length) {
    out.push('## Tokens by model and phase', '');
    out.push('| Run | Arm | Model | Phase | Calls | Uncached in | Cache read | Cache write | Output | Reasoning | Cost (est.) |');
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of phased) {
      for (const row of r.usage.by_model_phase) {
        const note = [row.price_assumed ? 'assumed price' : null, (row.cost_basis_missing ?? []).filter((m) => m !== 'price').length ? `no ${row.cost_basis_missing.filter((m) => m !== 'price').join('/')}` : null].filter(Boolean);
        out.push(`| ${r.run_id} | ${r.arm ?? '?'} | ${row.model ?? '?'} | ${row.phase ?? '?'} | ${row.calls} | ${fmtK(row.uncached_input)} | ${fmtK(row.cache_read)} | ${fmtK(row.cache_write)} | ${fmtK(row.output)} | ${fmtK(row.reasoning_output)} | ${fmtUsd(row.cost_usd_est)}${note.length ? ` (${note.join(', ')})` : ''} |`);
      }
    }
    out.push('');
  }
  return out.join('\n') + '\n';
}
