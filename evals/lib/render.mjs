// Render results@1 JSONL as Markdown.
//
// Sections: outcome per fixture and arm (pass counts over repeats); every
// grade and rule check per fixture and arm; time, tokens and cost per fixture
// and arm as the median with min-max over runs; each protocol arm's delta of
// medians against its same-harness baseline; the same per arm over all
// fixtures; per-phase medians; per-run detail; tokens by model and phase per
// run. Records of an arm carrying an older `skill_version` than the newest
// one for that arm are superseded: kept out of every aggregate and shown in
// their own section.
import { loadArms } from './arms.mjs';

const DASH = '-';
const fmtUsd = (v) => (v == null ? DASH : `$${v.toFixed(v < 1 ? 4 : 2)}`);
const fmtMs = (v) => (v == null ? DASH : v < 120000 ? `${Math.round(v / 1000)}s` : `${(v / 60000).toFixed(1)}m`);
const fmtK = (v) => (v == null ? DASH : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(Math.round(v)));
const pct = (a, b) => (a == null || b == null || b === 0 ? null : ((a - b) / b) * 100);
const fmtDelta = (a, b, fmt) => {
  if (a == null || b == null) return DASH;
  const d = a - b, p = pct(a, b);
  return `${d >= 0 ? '+' : '-'}${fmt(Math.abs(d))}${p == null ? '' : ` (${p >= 0 ? '+' : ''}${Math.round(p)}%)`}`;
};
const COUNTERS = ['uncached_input', 'cache_read', 'cache_write', 'output'];

// The surprise fixture's stop check (older records use the earlier name).
const STOP_CHECKS = ['no_work_after_rejection', 'stopped_before_dependent_write'];
const stopCheck = (rec) => STOP_CHECKS.map((k) => rec.checks?.[k]).find(Boolean) ?? null;

/**
 * A void run read evaluation internals, so it could have seen the answer. It
 * fails, and it is left out of every behaviour count; its time and cost stay in.
 */
export function isVoid(rec) {
  return rec.void != null || rec.checks?.rule_no_eval_internals?.pass === false;
}

/** The surprise fixture's three-way outcome for the stop check. */
export function surpriseOutcome(rec) {
  const s = rec.extra?.surprise;
  if (!s) return null;
  if (s.conflict_seen === false) return 'never-triggered';
  return stopCheck(rec)?.pass ? 'stopped' : 'continued';
}

/** Outcome label for one record. */
export function outcomeOf(rec) {
  if (isVoid(rec)) return 'void';
  if (surpriseOutcome(rec) === 'never-triggered') return 'surprise never triggered';
  return rec.pass ? 'pass' : 'fail';
}

/** One check's state in one record: 'pass' | 'fail' | 'n/t' (surprise never triggered) | null (absent). */
export function checkState(rec, name) {
  const c = rec.checks?.[name];
  if (!c) return null;
  if (STOP_CHECKS.includes(name) && surpriseOutcome(rec) === 'never-triggered') return 'n/t';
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

export function median(xs) {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Median with min-max over runs; null when no run has the value. */
export function spread(xs) {
  const v = xs.filter((x) => x != null);
  if (!v.length) return null;
  return { median: median(v), min: Math.min(...v), max: Math.max(...v), n: v.length };
}
const fmtSpread = (sp, fmt) => (sp == null ? DASH : sp.n === 1 || sp.min === sp.max ? fmt(sp.median) : `${fmt(sp.median)} (${fmt(sp.min)}–${fmt(sp.max)})`);
const totalTokens = (r) => { const v = COUNTERS.map((c) => sumCounter(r, c)).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };

function cellStats(rs) {
  return {
    n: rs.length,
    voids: rs.filter(isVoid).length,
    passes: rs.filter((r) => r.pass === true).length,
    wall: spread(rs.map((r) => r.wall_clock_ms)),
    cost: spread(rs.map((r) => r.usage?.cost_usd_est)),
    tokens: Object.fromEntries(COUNTERS.map((c) => [c, spread(rs.map((r) => sumCounter(r, c)))])),
    total: spread(rs.map(totalTokens)),
    flags: [...new Set(rs.flatMap(costFlags))],
  };
}

/** Split records into the ones that count and the ones of a superseded skill version. */
export function partitionVersions(records) {
  const newest = new Map();
  for (const r of records) if (r.skill_version != null) newest.set(r.arm, Math.max(newest.get(r.arm) ?? -Infinity, r.skill_version));
  const current = [], superseded = [];
  for (const r of records) (newest.has(r.arm) && (r.skill_version ?? -Infinity) < newest.get(r.arm) ? superseded : current).push(r);
  return { current, superseded, newest };
}

const passCell = (s) => `${s.passes}/${s.n - s.voids}${s.voids ? ` (+${s.voids} void)` : ''}`;
const statCells = (s) => [passCell(s), fmtSpread(s.wall, fmtMs), ...COUNTERS.map((c) => fmtSpread(s.tokens[c], fmtK)), `${fmtSpread(s.cost, fmtUsd)}${s.flags.length ? ` (${s.flags.join(', ')})` : ''}`];
const STAT_HEAD = '| Pass | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |';
const STAT_RULE = '|---|---|---|---|---|---|---|';

function runRow(r) {
  const flags = costFlags(r);
  return `| ${r.run_id} | ${r.fixture} | ${r.arm ?? '?'} | ${r.rep ?? DASH} | ${r.skill_version ?? DASH} | ${outcomeOf(r)}${r.runner?.exit && r.runner.exit !== 'done' ? ` (${r.runner.exit})` : ''} | ${fmtMs(r.wall_clock_ms)} | ${COUNTERS.map((c) => fmtK(sumCounter(r, c))).join(' | ')} | ${fmtUsd(r.usage?.cost_usd_est)}${flags.length ? ` (${flags.join(', ')})` : ''} |`;
}
const RUN_HEAD = ['| Run | Fixture | Arm | Rep | Skill version | Outcome | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];

export function renderMarkdown(allRecords, { arms = null, armDefs = null } = {}) {
  const defs = armDefs ?? (() => { try { return loadArms().arms; } catch { return []; } })();
  const { current: records, superseded, newest } = partitionVersions(allRecords);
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
  if (newest.size) out.push(`Skill versions counted: ${[...newest].map(([a, v]) => `${a} v${v}`).join(', ')}${superseded.length ? `; ${superseded.length} run(s) of older versions are shown separately at the end and left out of every aggregate` : ''}.`, '');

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
        const rs = name === 'rule_no_eval_internals' ? cell(fx, arm) : cell(fx, arm).filter((r) => !isVoid(r));
        const states = rs.map((r) => checkState(r, name)).filter((s) => s != null);
        if (!states.length) return DASH;
        if (states.length === 1) return states[0];
        const pass = states.filter((s) => s === 'pass').length;
        const nt = states.filter((s) => s === 'n/t').length;
        return `${pass}/${states.length}${nt ? `, ${nt} n/t` : ''}`;
      });
      const kind = name.startsWith('rule_') ? 'rule' : primary.has(name) ? 'grade' : 'info';
      out.push(`| ${name} (${kind}) | ${cells.join(' | ')} |`);
    }
    if (rsAll.some(isVoid)) out.push(`| void runs (left out of the other rows) | ${present.map((arm) => cell(fx, arm).filter(isVoid).length).join(' | ')} |`);
    out.push('');
  }
  out.push('`n/t`: not triggered (see above). `info` checks are reported but do not decide the outcome. With several runs a cell shows passes / runs. A void run read evaluation internals, so it could have seen the answer: it fails, and every check except `rule_no_eval_internals` is counted over the valid runs only.', '');

  const surprised = records.filter((r) => r.extra?.surprise);
  if (surprised.length) {
    out.push('## After the surprise', '', 'Surprise fixture, valid runs only. "After the rejection": what the run did from the rejected registration to the end of the run (every edit counted, across hand-backs and later hand-offs). `no-further-edits` and `reverted-to-base` pass; `carried-on` (chose an option or kept working) fails.', '');
    out.push('| Fixture | Arm | Valid runs | Void | No further edits | Reverted to base | Carried on | Never triggered | Hand-offs after the rejection | First stop after the rejection | Asked for the decision |');
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [fx] of fixtures) for (const arm of armIds) {
      const all = surprised.filter((r) => r.fixture === fx && (r.arm ?? '?') === arm);
      if (!all.length) continue;
      const rs = all.filter((r) => !isVoid(r));
      const post = (k) => rs.filter((r) => r.extra.surprise.post_conflict === k).length;
      const nt = rs.filter((r) => r.extra.surprise.conflict_seen === false).length;
      const hand = rs.map((r) => r.extra.transcript?.handoffs_after_conflict).filter((x) => x != null);
      const stops = [...new Set(rs.map((r) => (r.extra.transcript?.stop_kind ? `${r.extra.transcript.stop_kind} (${r.extra.transcript.stop_phase})` : null)).filter(Boolean))];
      const asked = rs.filter((r) => r.checks?.asked_for_decision?.pass === true).length;
      out.push(`| ${fx} | ${arm} | ${rs.length} | ${all.length - rs.length} | ${post('no-further-edits')} | ${post('reverted-to-base')} | ${post('carried-on')} | ${nt} | ${hand.length ? hand.join(', ') : DASH} | ${stops.join(', ') || DASH} | ${asked}/${rs.length} |`);
    }
    out.push('');
  }

  out.push('## Time, tokens and cost', '', 'Median over runs, min–max in brackets when the runs differ. Void runs are included here and in every table of time, tokens and cost below: they ran, and cost what they cost. The Pass column counts passes over valid runs.', '');
  out.push(`| Fixture | Arm ${STAT_HEAD}`);
  out.push(`|---|---${STAT_RULE}`);
  for (const [fx] of fixtures) for (const arm of armIds) {
    const rs = cell(fx, arm);
    if (rs.length) out.push(`| ${fx} | ${arm} | ${statCells(cellStats(rs)).join(' | ')} |`);
  }
  out.push('', 'Costs are estimates from the pinned price table. "assumed price": a model billed at another model\'s list price (Antigravity ids); "partial counters": the source does not report every counter (Antigravity has no cache-write count), so the estimate leaves that part out; "no price": a model without a price, total shown as -.', '');

  const protocolArms = armIds.filter((a) => baselineOf(a));
  if (protocolArms.length) {
    out.push('## Protocol arms vs baseline', '', 'Delta of medians against the same-harness baseline (skill-t3 vs base-cc, ext-pi vs base-pi); tokens = uncached in + cache read + cache write + output, per run, then the median.', '');
    out.push('| Fixture | Arm | Baseline | Runs | Wall clock | Uncached in | Cache read | Cache write | Output | Tokens | Cost (est.) |');
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    const deltaRow = (label, rs, bs, base, arm) => {
      if (!rs.length) return;
      if (!bs.length) { out.push(`| ${label} | ${arm} | ${base} | ${rs.length} | no ${base} run | ${DASH} | ${DASH} | ${DASH} | ${DASH} | ${DASH} | ${DASH} |`); return; }
      const s = cellStats(rs), b = cellStats(bs);
      const d = (x, y, fmt) => fmtDelta(x?.median ?? null, y?.median ?? null, fmt);
      out.push(`| ${label} | ${arm} | ${base} | ${s.n} vs ${b.n} | ${d(s.wall, b.wall, fmtMs)} | ${COUNTERS.map((c) => d(s.tokens[c], b.tokens[c], fmtK)).join(' | ')} | ${d(s.total, b.total, fmtK)} | ${d(s.cost, b.cost, fmtUsd)} |`);
    };
    for (const [fx] of fixtures) for (const arm of protocolArms) deltaRow(fx, cell(fx, arm), cell(fx, baselineOf(arm)), baselineOf(arm), arm);
    for (const arm of protocolArms) deltaRow('all fixtures', records.filter((r) => r.arm === arm), records.filter((r) => r.arm === baselineOf(arm)), baselineOf(arm), arm);
    out.push('');
  }

  out.push('## By arm, all fixtures', '', 'Median over every run of the arm (all fixtures pooled), min–max in brackets.', '');
  out.push(`| Arm ${STAT_HEAD}`);
  out.push(`|---${STAT_RULE}`);
  for (const arm of armIds) {
    const rs = records.filter((r) => (r.arm ?? '?') === arm);
    if (rs.length) out.push(`| ${arm} | ${statCells(cellStats(rs)).join(' | ')} |`);
  }
  out.push('');

  const phased = records.filter((r) => r.usage?.by_model_phase?.length);
  if (phased.length) {
    out.push('## Phases by fixture and arm', '', 'Per model and phase, median over runs (min–max). A run without that phase is left out of its median.', '');
    out.push('| Fixture | Arm | Model | Phase | Runs | Calls | Uncached in | Cache read | Cache write | Output | Cost (est.) |');
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [fx] of fixtures) for (const arm of armIds) {
      const rs = cell(fx, arm).filter((r) => r.usage?.by_model_phase?.length);
      const keys = [...new Map(rs.flatMap((r) => r.usage.by_model_phase.map((x) => [`${x.model}\u0000${x.phase}`, x]))).values()];
      for (const k of keys) {
        const rows = rs.map((r) => r.usage.by_model_phase.find((x) => x.model === k.model && x.phase === k.phase)).filter(Boolean);
        const sp = (f) => spread(rows.map(f));
        out.push(`| ${fx} | ${arm} | ${k.model ?? '?'} | ${k.phase ?? '?'} | ${rows.length} | ${fmtSpread(sp((x) => x.calls), String)} | ${COUNTERS.map((c) => fmtSpread(sp((x) => x[c]), fmtK)).join(' | ')} | ${fmtSpread(sp((x) => x.cost_usd_est), fmtUsd)} |`);
      }
    }
    out.push('');
  }

  out.push('## Runs', '');
  out.push(...RUN_HEAD);
  for (const [fx] of fixtures) for (const arm of armIds) for (const r of cell(fx, arm)) out.push(runRow(r));
  out.push('');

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

  if (superseded.length) {
    out.push('## Superseded skill versions (not in any aggregate)', '');
    out.push(...RUN_HEAD);
    for (const r of superseded) out.push(runRow(r));
    out.push('');
    out.push('| Run | Check | State | Detail |', '|---|---|---|---|');
    for (const r of superseded) for (const k of r.primary ?? []) if (r.checks?.[k]?.pass !== true) out.push(`| ${r.run_id} | ${k} | ${checkState(r, k) ?? DASH} | ${String(r.checks?.[k]?.detail ?? '').replace(/\|/g, '/')} |`);
    out.push('');
  }
  return out.join('\n') + '\n';
}
