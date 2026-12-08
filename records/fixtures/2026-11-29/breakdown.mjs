#!/usr/bin/env node
// Where the protocol arms' extra cost goes, per fixture, from results.jsonl here.
//   node records/fixtures/2026-11-29/breakdown.mjs [--env-version 1] [--prompt-version 1]
//
// The Pi figures use the counted Pi records: the newest environment version
// (`variant.env_version`) and, for ext-pi, the newest extension prompt version
// (`variant.prompt_version`); unlabelled records are version 1 of either.
// `--env-version 1` prints the same tables with the superseded environment-1
// records of both Pi arms in their place (ext-pi at its newest prompt version
// there, 2); add `--prompt-version 1` for the version-1 ext-pi records.
// `--prompt-version 1` alone implies `--env-version 1`, the only environment
// those records ran in. The T3 arms are the same either way.
//
// Means over the counted runs (not medians), so the parts add up to the total.
// Each protocol arm is compared only with its same-harness baseline.
//
// skill-t3 vs base-cc: "Planner beyond solo" is the planner phase's cost minus
// the base-cc run's cost. The executor's cost is split into its cache writes
// and everything else (uncached input, cache reads, output).
//
// ext-pi vs base-pi: from the Pi runner's `runner.loop.segments` (consecutive
// model calls of one phase, in order). ext-pi's cost is split into the
// planner's turns before the first hand-off, the executor's first call after
// each switch to the executor model, the rest of the executor's work, and
// planner review turns (after a hand-back), so that
//   ext-pi = planning + executor first calls + executor rest + review
// and Extra = ext-pi - base-pi. The first-call and review parts are split
// further by counter. All costs are priced with config/prices.json.
//
// Further tables (Pi): ext-pi/base-pi ratios as recorded and with the
// first-call cache reads billed as cache writes; where those first-call reads
// happened and what they are worth per cell; the feedpoll planner review per
// run; and the figures behind the cross-harness comparison.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { envVersionOf, median, partitionAll, partitionVersions, promptVersionOf } from '../../../harness/lib/render.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const prices = JSON.parse(readFileSync(join(here, '..', '..', '..', 'harness', 'config', 'prices.json'), 'utf8'));
const all = readFileSync(join(here, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const { current: counted } = partitionAll(all);
const flag = (name) => { const i = process.argv.indexOf(name); return i === -1 ? null : Number(process.argv[i + 1]); };
const wantPv = flag('--prompt-version');
const wantEnv = flag('--env-version') ?? (wantPv != null ? 1 : null);
const isPi = (r) => r.arm === 'base-pi' || r.arm === 'ext-pi';
const pvOf = (r) => promptVersionOf(r) ?? 1, envOf = (r) => envVersionOf(r) ?? 1;
let records = counted;
if (wantEnv != null) {
  // Pi records of that environment; ext-pi at the requested prompt version, else the newest one there.
  const pool = partitionVersions(all).current.filter((r) => isPi(r) && envOf(r) === wantEnv);
  const extPool = pool.filter((r) => r.arm === 'ext-pi');
  const pv = wantPv ?? Math.max(...extPool.map(pvOf));
  const pick = pool.filter((r) => r.arm !== 'ext-pi' || pvOf(r) === pv);
  if (!pick.some((r) => r.arm === 'base-pi') || !pick.some((r) => r.arm === 'ext-pi')) throw new Error(`no Pi records of environment version ${wantEnv}${wantPv != null ? ` and prompt version ${wantPv}` : ''}`);
  records = [...counted.filter((r) => !isPi(r)), ...pick];
}
const label = (arm, f) => [...new Set(records.filter((r) => r.arm === arm).map(f))].join(', ');
// Counted or not follows from the records selected, not from whether a flag was passed.
const countedIds = new Set(counted.map((r) => r.run_id));
const allCounted = records.filter(isPi).every((r) => countedIds.has(r.run_id));
if (records.some(isPi)) console.log(`Pi records in these figures: environment version ${label('base-pi', envOf)} (base-pi), ${label('ext-pi', envOf)} (ext-pi); ext-pi prompt version ${label('ext-pi', pvOf)}${allCounted ? ' (counted)' : ' (superseded, not counted)'}\n`);
for (const r of records) {
  if (r.usage?.price_table !== prices.version) throw new Error(`${r.run_id}: priced with ${r.usage?.price_table}, table is ${prices.version}`);
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const usd = (x) => `$${x.toFixed(4)}`;
const phase = (r, p) => r.usage.by_model_phase.filter((x) => x.phase === p);
const cacheWriteCost = (row) => {
  const p = prices.models[row.price_key];
  const h1 = row.cache_write_1h ?? 0;
  return ((row.cache_write - h1) * p.cache_write_5m + h1 * p.cache_write_1h) / 1e6;
};

const lines = [
  '| Fixture | Runs | base-cc | skill-t3 | Extra | Ratio | Planner beyond solo | Executor cache writes | Executor, rest |',
  '|---|---|---|---|---|---|---|---|---|',
];
for (const fixture of ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll']) {
  const solo = records.filter((r) => r.fixture === fixture && r.arm === 'base-cc');
  const skill = records.filter((r) => r.fixture === fixture && r.arm === 'skill-t3');
  const soloCost = mean(solo.map((r) => r.usage.cost_usd_est));
  const skillCost = mean(skill.map((r) => r.usage.cost_usd_est));
  const planner = mean(skill.map((r) => phase(r, 'planner').reduce((s, x) => s + x.cost_usd_est, 0)));
  const execCw = mean(skill.map((r) => phase(r, 'executor').reduce((s, x) => s + cacheWriteCost(x), 0)));
  const execAll = mean(skill.map((r) => phase(r, 'executor').reduce((s, x) => s + x.cost_usd_est, 0)));
  lines.push(`| ${fixture} | ${solo.length} vs ${skill.length} | ${usd(soloCost)} | ${usd(skillCost)} | +${usd(skillCost - soloCost)} | ${(skillCost / soloCost).toFixed(2)}x | +${usd(planner - soloCost)} | ${usd(execCw)} | ${usd(execAll - execCw)} |`);
}
console.log('skill-t3 vs base-cc\n');
console.log(lines.join('\n'));

// ---- ext-pi vs base-pi ----------------------------------------------------
const rate = (model) => {
  const p = prices.models[model];
  if (!p) throw new Error(`no price for ${model}`);
  return p;
};
// Cost of one counter set (a segment, or a segment's first call) by counter.
const byCounter = (row, model) => {
  const p = rate(model);
  const h1 = row.cache_write_1h ?? 0;
  return {
    uncached_input: (row.uncached_input ?? 0) * p.input / 1e6,
    cache_read: (row.cache_read ?? 0) * p.cache_read / 1e6,
    cache_write: (((row.cache_write ?? 0) - h1) * p.cache_write_5m + h1 * p.cache_write_1h) / 1e6,
    output: (row.output ?? 0) * p.output / 1e6,
  };
};
const total = (c) => c.uncached_input + c.cache_read + c.cache_write + c.output;
const zero = () => ({ uncached_input: 0, cache_read: 0, cache_write: 0, output: 0 });
const add = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]));
const meanOf = (objs) => Object.fromEntries(Object.keys(objs[0]).map((k) => [k, mean(objs.map((o) => o[k]))]));

/** One ext-pi record split into its parts (USD by counter), plus token context. */
function piParts(r) {
  const segs = r.runner?.loop?.segments;
  if (!segs) throw new Error(`${r.run_id}: no runner.loop.segments`);
  const firstExec = segs.findIndex((s) => s.kind === 'execute');
  const parts = { plan: zero(), execFirst: zero(), execRest: zero(), review: zero() };
  const tok = { switches: 0, firstCw: 0, firstIn: 0, firstCr: 0, ctxAtHandoff: 0, reviewCr: 0, reviewCw: 0, reviewCalls: 0 };
  segs.forEach((s, i) => {
    const all = byCounter(s, s.model);
    if (s.kind === 'execute') {
      const first = byCounter(s.first_call, s.model);
      parts.execFirst = add(parts.execFirst, first);
      parts.execRest = add(parts.execRest, Object.fromEntries(Object.keys(all).map((k) => [k, all[k] - first[k]])));
      tok.switches += 1;
      tok.firstCw += s.first_call.cache_write ?? 0;
      tok.firstIn += s.first_call.uncached_input ?? 0;
      tok.firstCr += s.first_call.cache_read ?? 0;
    } else if (s.kind === 'review') {
      parts.review = add(parts.review, all);
      tok.reviewCr += s.cache_read ?? 0;
      tok.reviewCw += s.cache_write ?? 0;
      tok.reviewCalls += s.calls;
    } else if (s.kind === 'plan' && (firstExec === -1 || i < firstExec)) {
      parts.plan = add(parts.plan, all);
    } else {
      // A planning turn for a later user message: none in this benchmark (one message per cell).
      throw new Error(`${r.run_id}: unexpected ${s.kind} segment after the first hand-off`);
    }
  });
  // Context at the hand-off: the input of the planner's last call before the switch.
  if (firstExec > 0) {
    const l = segs[firstExec - 1].last_call;
    tok.ctxAtHandoff = (l.uncached_input ?? 0) + (l.cache_read ?? 0) + (l.cache_write ?? 0);
  }
  return { parts, tok };
}

const piLines = [
  '| Fixture | Runs | base-pi | ext-pi | Extra | Ratio | Planning (before hand-off) | Executor first call after switch | of which cache write | of which uncached input | Executor, rest | Planner review | Hand-offs |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
];
const tokLines = [
  '| Fixture | Planner context at hand-off | Executor first call: cache read | cache write | uncached input | Review calls | Review cache read | Review cache write | Review: cache-read cost | Review: cache-write cost |',
  '|---|---|---|---|---|---|---|---|---|---|',
];
let anyPi = false;
for (const fixture of ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll']) {
  const base = records.filter((r) => r.fixture === fixture && r.arm === 'base-pi');
  const ext = records.filter((r) => r.fixture === fixture && r.arm === 'ext-pi');
  if (!base.length || !ext.length) continue;
  anyPi = true;
  const baseCost = mean(base.map((r) => r.usage.cost_usd_est));
  const extCost = mean(ext.map((r) => r.usage.cost_usd_est));
  const split = ext.map(piParts);
  const m = (k) => meanOf(split.map((x) => x.parts[k]));
  const t = (k) => mean(split.map((x) => x.tok[k]));
  const plan = m('plan'), first = m('execFirst'), rest = m('execRest'), review = m('review');
  const sum = total(plan) + total(first) + total(rest) + total(review);
  if (Math.abs(sum - extCost) > 0.0005) throw new Error(`${fixture}: parts ${sum} != ext-pi ${extCost}`);
  const sign = (x) => `${x >= 0 ? '+' : '-'}${usd(Math.abs(x))}`;
  piLines.push(`| ${fixture} | ${base.length} vs ${ext.length} | ${usd(baseCost)} | ${usd(extCost)} | ${sign(extCost - baseCost)} | ${(extCost / baseCost).toFixed(2)}x | ${usd(total(plan))} | ${usd(total(first))} | ${usd(first.cache_write)} | ${usd(first.uncached_input)} | ${usd(total(rest))} | ${usd(total(review))} | ${split.map((x) => x.tok.switches).join(', ')} |`);
  tokLines.push(`| ${fixture} | ${Math.round(t('ctxAtHandoff'))} | ${Math.round(t('firstCr'))} | ${Math.round(t('firstCw'))} | ${Math.round(t('firstIn'))} | ${split.map((x) => x.tok.reviewCalls).join(', ')} | ${Math.round(t('reviewCr'))} | ${Math.round(t('reviewCw'))} | ${usd(review.cache_read)} | ${usd(review.cache_write)} |`);
}
if (anyPi) {
  console.log('\next-pi vs base-pi\n');
  console.log(piLines.join('\n'));
  console.log('\nTokens (means over runs; first-call values summed over every switch to the executor in a run)\n');
  console.log(tokLines.join('\n'));
}

// ---- Pi: ratios, first-call cache reads, feedpoll review per run -----------
// A first-call cache read: the cache read of the first call a cell makes on a
// model (the first solo or plan segment, and the first execute segment). The
// counters show that read and its size; they do not say which earlier call
// wrote that cache entry. Re-pricing the read as a five-minute cache write is
// a sensitivity calculation: the cell's cost had that read been billed as a
// cache write instead.
// (A review segment's first call is not counted.)
function firstCallReads(r) {
  const seen = new Set();
  const out = [];
  for (const s of r.runner?.loop?.segments ?? []) {
    if (seen.has(s.model)) continue;
    seen.add(s.model);
    const p = rate(s.model);
    const read = s.first_call.cache_read ?? 0;
    out.push({ kind: s.kind, model: s.model, read, usd: read * (p.cache_write_5m - p.cache_read) / 1e6 });
  }
  return out;
}
const repriced = (r) => r.usage.cost_usd_est + firstCallReads(r).reduce((x, y) => x + y.usd, 0);
const piRecs = records.filter((r) => r.arm === 'base-pi' || r.arm === 'ext-pi');
if (piRecs.length) {
  const x = (v) => `${v.toFixed(2)}x`;
  const ratioLines = [
    '| Fixture | Hand-offs | Mean ratio | Median ratio | Mean ratio, first-call cache reads as writes | Median ratio, first-call cache reads as writes |',
    '|---|---|---|---|---|---|',
  ];
  for (const fixture of ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll']) {
    const b = piRecs.filter((r) => r.fixture === fixture && r.arm === 'base-pi');
    const e = piRecs.filter((r) => r.fixture === fixture && r.arm === 'ext-pi');
    const c = (rs, f) => rs.map(f);
    const own = (r) => r.usage.cost_usd_est;
    ratioLines.push(`| ${fixture} | ${e.map((r) => piParts(r).tok.switches).join(', ')} | ${x(mean(c(e, own)) / mean(c(b, own)))} | ${x(median(c(e, own)) / median(c(b, own)))} | ${x(mean(c(e, repriced)) / mean(c(b, repriced)))} | ${x(median(c(e, repriced)) / median(c(b, repriced)))} |`);
  }
  console.log('\next-pi / base-pi cost ratios (all three runs per cell; first-call cache reads as writes = first-call cache reads priced as five-minute cache writes)\n');
  console.log(ratioLines.join('\n'));

  // Where the first-call cache reads happened.
  const ordered = [...piRecs].sort((a, b) => a.started_at.localeCompare(b.started_at));
  const firstOfArm = new Set(['base-pi', 'ext-pi'].map((arm) => ordered.find((r) => r.arm === arm)?.run_id));
  const preLines = [
    '| Arm | Segment | First calls | Of which read none | Mean read: hitwindow | bytefmt | invoicer | feedpoll | Worth when read (USD) |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const [arm, kind] of [['base-pi', 'solo'], ['ext-pi', 'plan'], ['ext-pi', 'execute']]) {
    const rows = piRecs.filter((r) => r.arm === arm).flatMap((r) => firstCallReads(r).filter((p) => p.kind === kind).map((p) => ({ ...p, fixture: r.fixture })));
    const byFx = (f) => { const v = rows.filter((p) => p.fixture === f); return v.length ? Math.round(mean(v.map((p) => p.read))) : 'n/a'; };
    const worth = [...new Set(rows.filter((p) => p.read > 0).map((p) => p.usd.toFixed(4)))].join(', ');
    preLines.push(`| ${arm} | ${kind} | ${rows.length} | ${rows.filter((p) => p.read === 0).length} | ${byFx('hitwindow')} | ${byFx('bytefmt')} | ${byFx('invoicer')} | ${byFx('feedpoll')} | ${worth} |`);
  }
  console.log('\nFirst-call cache reads (first call on each model in a cell)\n');
  console.log(preLines.join('\n'));
  console.log(`\nFirst cell of each arm: ${ordered.filter((r) => firstOfArm.has(r.run_id)).map((r) => `${r.run_id} reads ${firstCallReads(r).map((p) => `${p.kind} ${p.read}`).join(', ')}`).join('; ')}`);
  const prevEnd = new Map();
  const gapLines = [];
  for (const r of ordered) {
    const prev = prevEnd.get(r.arm);
    const gap = prev ? ((Date.parse(r.started_at) - Date.parse(prev)) / 60000).toFixed(1) : 'first';
    gapLines.push(`${r.run_id} (start ${gap === 'first' ? 'first cell of arm' : `${gap} min after the previous cell of the arm ended`}): ${firstCallReads(r).map((p) => `${p.kind} ${p.read}`).join(', ')}`);
    prevEnd.set(r.arm, r.ended_at);
  }
  console.log('First-call reads per cell, in run order:\n  ' + gapLines.join('\n  '));
  console.log(`Cells that read none on some model: ${piRecs.filter((r) => firstCallReads(r).some((p) => p.read === 0)).map((r) => `${r.run_id} (${firstCallReads(r).filter((p) => p.read === 0).map((p) => p.kind).join(', ')})`).join('; ')}`);
  const effect = new Map();
  for (const r of piRecs) {
    const key = `${r.arm}, ${firstCallReads(r).filter((p) => p.read > 0).map((p) => p.kind).join(' + ') || 'none read'}`;
    effect.set(key, [...(effect.get(key) ?? []), repriced(r) - r.usage.cost_usd_est]);
  }
  console.log('Per-cell effect of re-pricing (USD), by what the cell read: ' + [...effect].map(([k, v]) => `${k}: ${v.length} cell(s), ${usd(mean(v))}`).join('; '));

  // Executor's first call against the planner's context at the hand-off.
  const hoLines = [
    '| Fixture | Planner last call before the switch: input | its output, reasoning included | of which reasoning | Executor first call: cache read | cache write | uncached input |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const fixture of ['bytefmt', 'invoicer', 'feedpoll']) {
    const e = piRecs.filter((r) => r.fixture === fixture && r.arm === 'ext-pi');
    const at = (r) => { const s = r.runner.loop.segments; const i = s.findIndex((y) => y.kind === 'execute'); return { last: s[i - 1].last_call, first: s[i].first_call }; };
    const m = (f) => Math.round(mean(e.map((r) => f(at(r)))));
    hoLines.push(`| ${fixture} | ${m((a) => a.last.uncached_input + a.last.cache_read + a.last.cache_write)} | ${m((a) => a.last.output)} | ${m((a) => a.last.reasoning_output ?? 0)} | ${m((a) => a.first.cache_read)} | ${m((a) => a.first.cache_write)} | ${m((a) => a.first.uncached_input)} |`);
  }
  console.log('\nAt the switch (means over the three runs)\n');
  console.log(hoLines.join('\n'));

  // feedpoll: the planner's review per run.
  const fbase = piRecs.filter((r) => r.fixture === 'feedpoll' && r.arm === 'base-pi');
  const fext = piRecs.filter((r) => r.fixture === 'feedpoll' && r.arm === 'ext-pi').sort((a, b) => a.rep - b.rep);
  const baseMean = mean(fbase.map((r) => r.usage.cost_usd_est));
  const baseMed = median(fbase.map((r) => r.usage.cost_usd_est));
  const baseMedT = median(fbase.map((r) => r.wall_clock_ms));
  const revLines = [
    '| Run | Void | Planner last call before the switch: input | Review calls | Review first call: cache read | cache read / that planner input | cache write | Later review calls: cache read | Review cost | ext-pi cost | Extra over base-pi mean | Review share of extra | Wall clock |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of fext) {
    const s = r.runner.loop.segments;
    const i = s.findIndex((y) => y.kind === 'execute');
    const last = s[i - 1].last_call;
    const ctx = last.uncached_input + last.cache_read + last.cache_write;
    const rev = s.filter((y) => y.kind === 'review');
    const revCost = rev.reduce((a, y) => a + total(byCounter(y, y.model)), 0);
    const f = rev[0].first_call;
    const laterRead = rev.reduce((a, y) => a + y.cache_read, 0) - f.cache_read;
    const extra = r.usage.cost_usd_est - baseMean;
    revLines.push(`| r${r.rep} | ${r.void ? 'void' : 'valid'} | ${ctx} | ${rev.reduce((a, y) => a + y.calls, 0)} | ${f.cache_read} | ${(f.cache_read / ctx * 100).toFixed(0)}% | ${f.cache_write} | ${laterRead} | ${usd(revCost)} | ${usd(r.usage.cost_usd_est)} | ${usd(extra)} | ${(revCost / extra * 100).toFixed(0)}% | ${(r.wall_clock_ms / 1000).toFixed(0)} s |`);
  }
  console.log('\nfeedpoll, ext-pi planner review per run\n');
  console.log(revLines.join('\n'));
  const revOf = (r) => r.runner.loop.segments.filter((y) => y.kind === 'review');
  const meanRev = mean(fext.map((r) => revOf(r).reduce((a, y) => a + total(byCounter(y, y.model)), 0)));
  const meanExtra = mean(fext.map((r) => r.usage.cost_usd_est)) - baseMean;
  console.log(`Means over the three runs: review ${usd(meanRev)}, ${(meanRev / meanExtra * 100).toFixed(0)}% of the ${usd(meanExtra)} extra; review first-call cache read ${Math.round(mean(fext.map((r) => revOf(r)[0].first_call.cache_read)))}, all review calls ${Math.round(mean(fext.map((r) => revOf(r).reduce((a, y) => a + y.cache_read, 0))))}; planning calls per run ${fext.map((r) => r.runner.loop.segments.filter((y) => y.kind === 'plan').reduce((a, y) => a + y.calls, 0)).join(', ')}`);
  const valid = fext.filter((r) => !r.void);
  for (const r of valid) {
    const { parts } = piParts(r);
    console.log(`Valid run r${r.rep} split: planning ${usd(total(parts.plan))}, executor first call ${usd(total(parts.execFirst))} (cache write ${usd(parts.execFirst.cache_write)}), executor rest ${usd(total(parts.execRest))}, review ${usd(total(parts.review))}; extra over the base-pi mean ${usd(r.usage.cost_usd_est - baseMean)}`);
    const vs = r.runner.loop.segments; const vi = vs.findIndex((y) => y.kind === 'execute');
    const vl = vs[vi - 1].last_call, vf = vs[vi].first_call;
    console.log(`Valid run r${r.rep} at the switch: planner last call input ${vl.uncached_input + vl.cache_read + vl.cache_write}, output ${vl.output} (reasoning ${vl.reasoning_output ?? 0}); executor first call cache read ${vf.cache_read}, cache write ${vf.cache_write} (${usd(parts.execFirst.cache_write)}, ${(parts.execFirst.cache_write / r.usage.cost_usd_est * 100).toFixed(0)}% of the run's cost)`);
    console.log(`Valid run r${r.rep}: ${usd(r.usage.cost_usd_est)}, ${(r.wall_clock_ms / 1000).toFixed(0)} s; ${x(r.usage.cost_usd_est / baseMean)} the base-pi mean (${usd(baseMean)}), ${x(r.usage.cost_usd_est / baseMed)} the base-pi median (${usd(baseMed)}, ${(r.wall_clock_ms / baseMedT - 1) * 100 >= 0 ? '+' : ''}${((r.wall_clock_ms / baseMedT - 1) * 100).toFixed(0)}% time against the median ${(baseMedT / 1000).toFixed(0)} s)`);
  }
}

// ---- Cross-harness figures (indicative) ------------------------------------
if (piRecs.length) {
  const cross = ['| Fixture | base-cc median | base-pi median | base-pi / base-cc | skill-t3 executor cache write (mean) | ext-pi executor cache write (mean) |', '|---|---|---|---|---|---|'];
  for (const fixture of ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll']) {
    const cost = (arm) => median(records.filter((r) => r.fixture === fixture && r.arm === arm).map((r) => r.usage.cost_usd_est));
    const t3w = mean(records.filter((r) => r.fixture === fixture && r.arm === 'skill-t3').map((r) => phase(r, 'executor').reduce((a, y) => a + y.cache_write, 0)));
    const piw = mean(records.filter((r) => r.fixture === fixture && r.arm === 'ext-pi').map((r) => r.runner.loop.segments.filter((y) => y.kind === 'execute').reduce((a, y) => a + y.cache_write, 0)));
    cross.push(`| ${fixture} | ${usd(cost('base-cc'))} | ${usd(cost('base-pi'))} | ${(cost('base-pi') / cost('base-cc')).toFixed(2)} | ${Math.round(t3w)} | ${Math.round(piw)} |`);
  }
  console.log('\nAcross harnesses (indicative)\n');
  console.log(cross.join('\n'));
}
