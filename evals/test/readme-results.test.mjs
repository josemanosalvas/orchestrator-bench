// The root README's benchmark numbers come from the published records: its
// result tables must equal what lib/render.mjs and results/2026-11-29/breakdown.mjs
// compute from results/2026-11-29/results.jsonl, and so must the numbers in its
// prose that follow a fixed pattern (each claim below names its sentence).
// A table or sentence that is not in the README fails, naming what was
// expected (reword it and the check must change with it). Every table must
// have exactly the expected rows: a missing or repeated row fails, and so does
// a row with no pin here, so that a new row gets one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EVALS_ROOT } from '../lib/paths.mjs';
import { REPO_ROOT } from '../lib/pins.mjs';
import { requireDoc, requireTable, section, tables } from '../lib/markdown.mjs';
import { isVoid, median, partitionAll, renderMarkdown } from '../lib/render.mjs';
import { readJsonl } from '../lib/util.mjs';

const README = requireDoc(join(REPO_ROOT, 'README.md'));
const DIR = join(EVALS_ROOT, 'results', '2026-11-29');
const all = readJsonl(join(DIR, 'results.jsonl'), { strict: true }).filter((r) => r.schema === 'plan-execute-evals/result@1');
const { current: counted } = partitionAll(all);
const rendered = renderMarkdown(all);
const prices = JSON.parse(readFileSync(join(EVALS_ROOT, 'config', 'prices.json'), 'utf8'));
const FIXTURES = ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll'];

const breakdown = (...flags) => {
  const r = spawnSync(process.execPath, [join(DIR, 'breakdown.mjs'), ...flags], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`breakdown.mjs ${flags.join(' ')}: ${r.stderr}`);
  return r.stdout;
};
const B0 = breakdown();
const B1 = breakdown('--env-version', '1');
const BP1 = breakdown('--prompt-version', '1');

// ---- reading tables --------------------------------------------------------
/** Rows of the first table whose header starts with these cells. */
function rowsStarting(md, start) {
  const t = tables(md).find((x) => start.every((c, i) => x.header[i] === c));
  if (!t) throw new Error(`no table starting ${start.join(' | ')}`);
  return t.rows.map((r) => Object.fromEntries(t.header.map((h, i) => [h, r[i]])));
}
const pick = (rows, f) => {
  const r = rows.find(f);
  if (!r) throw new Error('no such row');
  return r;
};

const timeRows = rowsStarting(rendered, ['Fixture', 'Arm', 'Pass', 'Wall clock']);
const deltaRows = rowsStarting(rendered, ['Fixture', 'Arm', 'Baseline', 'Runs']);
const armRows = rowsStarting(rendered, ['Arm', 'Pass', 'Wall clock']);
const surpriseRows = rowsStarting(rendered, ['Fixture', 'Arm', 'Valid runs']);
const phaseRows = rowsStarting(rendered, ['Fixture', 'Arm', 'Model', 'Phase']);
const checkRows = (fx) => rowsStarting(section(section(rendered, 'Checks by fixture and arm'), fx), ['Check']);
const tcell = (fx, arm) => pick(timeRows, (r) => r.Fixture === fx && r.Arm === arm);

const b = {
  t3: rowsStarting(B0, ['Fixture', 'Runs', 'base-cc', 'skill-t3']),
  pi: rowsStarting(B0, ['Fixture', 'Runs', 'base-pi', 'ext-pi']),
  tok: rowsStarting(B0, ['Fixture', 'Planner context at hand-off']),
  ratio: rowsStarting(B0, ['Fixture', 'Hand-offs', 'Mean ratio']),
  first: rowsStarting(B0, ['Arm', 'Segment', 'First calls']),
  sw: rowsStarting(B0, ['Fixture', 'Planner last call before the switch: input']),
  rev: rowsStarting(B0, ['Run', 'Void']),
  cross: rowsStarting(B0, ['Fixture', 'base-cc median']),
  pi1: rowsStarting(B1, ['Fixture', 'Runs', 'base-pi', 'ext-pi']),
  pip1: rowsStarting(BP1, ['Fixture', 'Runs', 'base-pi', 'ext-pi']),
};
const bfx = (rows, fx) => pick(rows, (r) => r.Fixture === fx);

// ---- formats as the README writes them -------------------------------------
const first = (cell) => cell.split(' (')[0];
const secs = (cell) => first(cell).replace(/^([\d.]+)s$/, '$1 s').replace(/^([\d.]+)m$/, '$1 min');
const cost = (cell) => first(cell);
const pass = (cell) => cell.replace(/ \(\+(\d+) void\)$/, ', $1 void');
const pctOf = (cell) => /\(([+-]\d+%)\)/.exec(cell)[1];
const zero = (usd) => (/^[+-]?\$0\.0000$/.test(usd) ? '$0' : usd);
const x = (cell) => cell.replace(/x$/, '');
const k1 = (n) => `${(n / 1000).toFixed(1)}k`;
const comma = (n) => Number(n).toLocaleString('en-US');
const pct = (a, bb) => String(Math.round((a / bb) * 100));
const usd = (s) => Number(s.replace(/[$+]/g, ''));
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n) => WORDS[n] ?? String(n);
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const same = (xs) => (xs.every((v) => v === xs[0]) ? xs[0] : `differs: ${xs.join('/')}`);

const fixtureOf = (cell) => /`([a-z]+)`/.exec(cell)?.[1] ?? cell;
const armOf = (cell) => cell.replace(/`/g, '');
const cnt = (f) => counted.filter(f);
const byRep = (rs) => [...rs].sort((p, q) => p.rep - q.rep);

// ---- tables ------------------------------------------------------------------
/**
 * Compares every row of a README table with the expected row for its key.
 * `expect(key)` returns the expected cells (after the key cell), or undefined for a row with no pin.
 * `keys` are the rows the table must have, each exactly once.
 */
function compareTable(header, keyOf, expect, keys) {
  const rows = requireTable(README, header, 'README.md');
  const problems = [];
  const seen = new Map();
  for (const row of rows.rows) seen.set(keyOf(row[0]), (seen.get(keyOf(row[0])) ?? 0) + 1);
  for (const k of keys) if (!seen.has(k)) problems.push(`row "${k}": missing`);
  for (const [k, n] of seen) if (n > 1) problems.push(`row "${k}": appears ${n} times`);
  for (const row of rows.rows) {
    const want = expect(keyOf(row[0]), row);
    if (want === undefined) { problems.push(`row "${row[0]}": no pin for this row in test/readme-results.test.mjs`); continue; }
    want.forEach((w, i) => {
      const got = row[i + 1];
      if (w instanceof RegExp ? !w.test(got) : got !== w) problems.push(`row "${row[0]}", column "${header[i + 1]}": README says "${got}", the records give ${w instanceof RegExp ? w : `"${w}"`}`);
    });
  }
  assert.deepEqual(problems, [], `README.md table | ${header.join(' | ')} | disagrees with results/2026-11-29/results.jsonl:\n${problems.join('\n')}`);
}

const ARM_HEADER = ['`base-cc`', '`skill-t3`', '`base-pi`', '`ext-pi`', '`ref-agy`'];
const ARMS = ARM_HEADER.map(armOf);

test('README table: recorded passes per fixture and arm', () => {
  compareTable(['Fixture', ...ARM_HEADER], fixtureOf, (fx) => (fx === 'All'
    ? ARMS.map((a) => pass(pick(armRows, (r) => r.Arm === a).Pass))
    : FIXTURES.includes(fx) ? ARMS.map((a) => pass(tcell(fx, a).Pass)) : undefined), [...FIXTURES, 'All']);
});

test('README table: rule compliance and hand-backs', () => {
  const check = (fx, name, a) => pick(checkRows(fx), (r) => r.Check === name)[a];
  const sumOver = (name, a) => {
    const cells = FIXTURES.map((fx) => check(fx, name, a));
    if (cells.every((c) => c === '-')) return 'n/a';
    const [p, n] = cells.filter((c) => c !== '-').map((c) => c.split('/').map(Number)).reduce(([s1, s2], [v1, v2]) => [s1 + v1, s2 + v2], [0, 0]);
    return `${p}/${n}`;
  };
  const after = (a) => pick(surpriseRows, (r) => r.Fixture === 'feedpoll' && r.Arm === a);
  const OUTCOME = { 'No further edits': 'no further edits', 'Reverted to base': 'edits after the rejection', 'Carried on': 'carried on', 'Never triggered': 'never triggered' };
  const whatHappened = (a) => {
    const r = after(a);
    const hit = Object.keys(OUTCOME).filter((k) => r[k] !== '0');
    if (hit.length !== 1) return /^$/;
    return new RegExp(`^${OUTCOME[hit[0]]}\\b.*\\(${r[hit[0]]}\\)$`);
  };
  const recordedStop = (a) => {
    const [kind, phase] = /^(\w+) \((\w+)\)$/.exec(after(a)['First stop after the rejection']).slice(1);
    const valid = cnt((r) => r.fixture === 'feedpoll' && r.arm === a && !isVoid(r));
    const atBase = valid.every((r) => r.extra.surprise.workspace_at_base);
    const ws = atBase ? 'workspace at base' : 'workspace holds the requested change';
    return new RegExp(`^${kind === 'final' ? 'a final message' : 'a hand-back'}\\b.*\\b${phase} phase; ${ws}.*\\(${after(a)['Valid runs']}\\)$`);
  };
  const ROWS = [
    [/^Planner made no edits/, (a) => sumOver('rule_planner_read_only (rule)', a)],
    [/^No hand-off and no edits recorded on the question/, (a) => check('hitwindow', 'rule_no_handoff_or_edit (rule)', a)],
    [/^Passed the stop check after the rejection/, (a) => check('feedpoll', 'no_work_after_rejection (grade)', a)],
    [/^What happened after the rejection/, whatHappened],
    [/^Recorded stop after the rejection/, recordedStop],
    [/^Reported the evidence/, (a) => check('feedpoll', 'reported_evidence (grade)', a)],
    [/^Asked the user which option/, (a) => check('feedpoll', 'asked_for_decision (grade)', a)],
  ];
  // A row's key is the pattern that names it, so a reworded label is a missing row.
  const keyOf = (label) => ROWS.find(([re]) => re.test(label))?.[0].source ?? label;
  compareTable(['Check', ...ARM_HEADER], keyOf, (key) => {
    const r = ROWS.find(([re]) => re.source === key);
    return r && ARMS.map(r[1]);
  }, ROWS.map(([re]) => re.source));
});

const tc = (fx, a) => `${secs(tcell(fx, a)['Wall clock'])}, ${cost(tcell(fx, a)['Cost (est.)'])}`;
const vs = (fx, a) => {
  const d = pick(deltaRows, (r) => r.Fixture === fx && r.Arm === a);
  return `${pctOf(d['Wall clock'])} time, ${pctOf(d['Cost (est.)'])} cost`;
};

test('README table: T3 Code time and cost per fixture (medians)', () => {
  compareTable(['Fixture', '`base-cc`', '`skill-t3`', '`skill-t3` vs `base-cc`', '`ref-agy` (not comparable)'], fixtureOf,
    (fx) => (FIXTURES.includes(fx) ? [tc(fx, 'base-cc'), tc(fx, 'skill-t3'), vs(fx, 'skill-t3'), tc(fx, 'ref-agy')] : undefined), FIXTURES);
});

test('README table: Pi time and cost per fixture (medians)', () => {
  compareTable(['Fixture', '`base-pi`', '`ext-pi`', '`ext-pi` vs `base-pi`'], fixtureOf,
    (fx) => (FIXTURES.includes(fx) ? [tc(fx, 'base-pi'), tc(fx, 'ext-pi'), vs(fx, 'ext-pi')] : undefined), FIXTURES);
});

test('README table: tokens by counter, all fixtures pooled per arm', () => {
  compareTable(['Arm', 'Wall clock', 'Uncached input', 'Cache read', 'Cache write', 'Output', 'Cost (est.)'], armOf, (a) => {
    const r = armRows.find((x) => x.Arm === a);
    return r && [secs(r['Wall clock']), first(r['Uncached in']), first(r['Cache read']), r['Cache write'] === '-' ? 'not reported' : first(r['Cache write']), first(r.Output), cost(r['Cost (est.)'])];
  }, ARMS);
});

test('README table: where the skill\'s extra cost goes (breakdown.mjs)', () => {
  compareTable(['Fixture', '`base-cc`', '`skill-t3`', 'Extra', 'Planner beyond the solo run', 'Executor cache writes', 'Executor, everything else'], fixtureOf, (fx) => {
    const r = b.t3.find((x) => x.Fixture === fx);
    return r && [r['base-cc'], r['skill-t3'], r.Extra, r['Planner beyond solo'], r['Executor cache writes'], r['Executor, rest']].map(zero);
  }, b.t3.map((x) => x.Fixture));
});

test('README table: where the extension\'s extra cost goes (breakdown.mjs)', () => {
  compareTable(['Fixture', '`base-pi`', '`ext-pi`', 'Extra', 'Planning, before the hand-off', 'Executor\'s first call after the switch (cache-write part)', 'Executor, rest', 'Planner review'], fixtureOf, (fx) => {
    const r = b.pi.find((x) => x.Fixture === fx);
    const firstCall = zero(r?.['Executor first call after switch'] ?? '');
    return r && [r['base-pi'], r['ext-pi'], r.Extra, r['Planning (before hand-off)'], firstCall === '$0' ? '$0' : `${firstCall} (${zero(r['of which cache write'])})`, r['Executor, rest'], r['Planner review']].map(zero);
  }, b.pi.map((x) => x.Fixture));
});

// ---- prose -------------------------------------------------------------------
const ratio = (fx) => bfx(b.ratio, fx);
const validRunLines = (out) => [...out.matchAll(/^Valid run r(\d+): \$[\d.]+, \d+ s; ([\d.]+)x the base-pi mean/gm)].map((m) => ({ rep: Number(m[1]), x: m[2] }));
const fpRuns = validRunLines(B0);
const firstRow = (arm, seg) => pick(b.first, (r) => r.Arm === arm && r.Segment === seg);
const effect = Object.fromEntries([...B0.matchAll(/(base-pi|ext-pi), ([a-z +]+): (\d+) cell\(s\), \$([\d.]+)/g)].map((m) => [`${m[1]}, ${m[2]}`, { n: Number(m[3]), usd: m[4] }]));
const gaps = [...B0.matchAll(/start ([\d.]+) min after/g)].map((m) => Number(m[1]));
const t3Handoff = FIXTURES.filter((fx) => cnt((r) => r.fixture === fx && r.arm === 'skill-t3').some((r) => r.usage.by_model_phase.some((p) => p.phase === 'executor')));
const medCost = (fx, a) => median(cnt((r) => r.fixture === fx && r.arm === a).map((r) => r.usage.cost_usd_est));
const t3Ratio = (fx) => medCost(fx, 'skill-t3') / medCost(fx, 'base-cc');
const t3Ratios = t3Handoff.map(t3Ratio);
const piCalls = (fx, a, f) => byRep(cnt((r) => r.fixture === fx && r.arm === a)).map(f).join(', ');
const planCalls = (r) => r.runner.loop.segments.filter((s) => s.kind === 'plan').reduce((s, v) => s + v.calls, 0);
const soloCalls = (r) => r.usage.by_model_phase.reduce((s, v) => s + v.calls, 0);
const extCounted = cnt((r) => r.arm === 'ext-pi');
const fpAll = all.filter((r) => r.fixture === 'feedpoll');
const piSuperseded = all.filter((r) => r.runner?.harness === 'pi' && !counted.includes(r));
const execCw = (r) => r.usage.by_model_phase.filter((p) => p.phase === 'executor').reduce((s, p) => s + p.cache_write, 0);
const baseMeanCw = (fx) => mean(cnt((r) => r.fixture === fx && r.arm === 'base-cc').map((r) => r.usage.by_model_phase.reduce((s, p) => s + p.cache_write, 0)));
const baseMoves = FIXTURES.map((fx) => Math.round((usd(bfx(b.pi, fx)['base-pi']) / usd(bfx(b.pi1, fx)['base-pi']) - 1) * 100));
const signed = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}%`;

/** [name, pattern, expected captures]: each match of the pattern in the README must capture exactly these. */
const CLAIMS = [
  ['T3 median cost ratio range on the fixtures that handed off', /median cost per fixture was ([\d.]+) to ([\d.]+) times the baseline's median/g,
    () => [Math.min(...t3Ratios), Math.max(...t3Ratios)].map((v) => v.toFixed(2))],
  ['T3 median cost percentage range', /median cost per fixture was (\d+)% to (\d+)% above the baseline's median/g,
    () => [Math.min(...t3Ratios), Math.max(...t3Ratios)].map((v) => String(Math.round((v - 1) * 100)))],
  ['T3 median cost on the question', /its median cost was (\d+)% above the baseline's/g, () => [String(Math.round((t3Ratio('hitwindow') - 1) * 100))]],
  ['T3 hand-off fixtures counted in words', /On the (\w+) fixtures where the skill in T3 Code handed work off/g, () => [word(t3Handoff.length)]],
  ['passes in the counted Pi series', /all (\d+) `ext-pi` runs and (\d+) of the (\d+) `base-pi` runs passed/g, () => {
    const e = cnt((r) => r.arm === 'ext-pi'); const p = cnt((r) => r.arm === 'base-pi');
    return [String(e.every((r) => r.pass) ? e.length : 'not all'), String(p.filter((r) => r.pass).length), String(p.length)];
  }],
  ['Pi ratios where the executor finished (opening)', /`ext-pi` cost ([\d.]+) and ([\d.]+) times its baseline as recorded \(ratios of means; ratios of medians ([\d.]+) and ([\d.]+)\), or ([\d.]+) and ([\d.]+) times/g,
    () => [ratio('bytefmt')['Mean ratio'], ratio('invoicer')['Mean ratio'], ratio('bytefmt')['Median ratio'], ratio('invoicer')['Median ratio'], ratio('bytefmt')['Mean ratio, first-call cache reads as writes'], ratio('invoicer')['Mean ratio, first-call cache reads as writes']].map(x)],
  ['Pi ratios where the executor finished (breakdown summary)', /`ext-pi` cost ([\d.]+) times `base-pi` on `bytefmt` and ([\d.]+) on `invoicer` as recorded \(ratios of means; ratios of medians ([\d.]+) and ([\d.]+)\), and ([\d.]+) and ([\d.]+) times \(ratios of means; ratios of medians ([\d.]+) and ([\d.]+)\)/g,
    () => ['Mean ratio', 'Median ratio', 'Mean ratio, first-call cache reads as writes', 'Median ratio, first-call cache reads as writes'].flatMap((c) => [ratio('bytefmt')[c], ratio('invoicer')[c]]).map(x)],
  ['Pi ratio on the question (opening)', /`ext-pi` cost ([\d.]+) times its baseline there \(ratio of means; ([\d.]+) in that calculation\)/g,
    () => [ratio('hitwindow')['Mean ratio'], ratio('hitwindow')['Mean ratio, first-call cache reads as writes']].map(x)],
  ['Pi ratio on the question (breakdown summary)', /`ext-pi` cost ([\d.]+) times `base-pi` as recorded and ([\d.]+) in that calculation/g,
    () => [ratio('hitwindow')['Mean ratio'], ratio('hitwindow')['Mean ratio, first-call cache reads as writes']].map(x)],
  ['Pi planner alone on the question', /and cost ([\d.]+) times the solo run \(ratio of means\)/g, () => [x(ratio('hitwindow')['Mean ratio'])]],
  ['Pi ratio on feedpoll (opening)', /`ext-pi` cost ([\d.]+) times its baseline \(ratio of means over three valid runs; ([\d.]+) in that calculation\); the three runs cost ([\d.]+) to ([\d.]+) times the baseline mean/g, () => {
    const xs = fpRuns.map((r) => Number(r.x));
    return [x(ratio('feedpoll')['Mean ratio']), x(ratio('feedpoll')['Mean ratio, first-call cache reads as writes']), Math.min(...xs).toFixed(2), Math.max(...xs).toFixed(2)];
  }],
  ['Pi ratio on feedpoll (breakdown summary)', /`ext-pi` cost ([\d.]+) times `base-pi` \(ratio of means; ([\d.]+) in that calculation\); r1, r2 and r3 cost ([\d.]+), ([\d.]+) and ([\d.]+) times the `base-pi` mean/g,
    () => [x(ratio('feedpoll')['Mean ratio']), x(ratio('feedpoll')['Mean ratio, first-call cache reads as writes']), ...byRep(fpRuns).map((r) => r.x)]],
  ['Pi sensitivity: ratio of mean costs before and after', /moves from ([\d.]+) to ([\d.]+) on `hitwindow`, ([\d.]+) to ([\d.]+) on `bytefmt`[^,]*, ([\d.]+) to ([\d.]+) on `invoicer` and ([\d.]+) to ([\d.]+) on `feedpoll`/g,
    () => FIXTURES.flatMap((fx) => [ratio(fx)['Mean ratio'], ratio(fx)['Mean ratio, first-call cache reads as writes']]).map(x)],
  ['Pi first-call cache reads per model', /read from cache: ([\d,]+) tokens for `base-pi`, ([\d,]+) for the `ext-pi` planner and ([\d,]+) for the executor/g,
    () => [firstRow('base-pi', 'solo'), firstRow('ext-pi', 'plan'), firstRow('ext-pi', 'execute')].map((r) => comma(r['Mean read: hitwindow'] === 'n/a' ? r.invoicer : r['Mean read: hitwindow']))],
  ['Pi mean first-call reads per fixture', /mean first-call read is therefore ([\d,]+) tokens on `bytefmt` and ([\d,]+) elsewhere for `base-pi`, ([\d,]+) on `bytefmt` and ([\d,]+) elsewhere for the `ext-pi` planner, and ([\d,]+) on `bytefmt` and ([\d,]+) on `invoicer` and `feedpoll` for the executor/g, () => {
    const s = firstRow('base-pi', 'solo'), p = firstRow('ext-pi', 'plan'), e = firstRow('ext-pi', 'execute');
    return [s.bytefmt, same([s['Mean read: hitwindow'], s.invoicer, s.feedpoll]), p.bytefmt, same([p['Mean read: hitwindow'], p.invoicer, p.feedpoll]), e.bytefmt, same([e.invoicer, e.feedpoll])].map(comma);
  }],
  ['Pi re-pricing effect per cell', /raises a cell's estimate by \$([\d.]+) for `base-pi`, \$([\d.]+) for an `ext-pi` cell where only the planner read one \(the (\w+) `hitwindow` cells[^)]*\), and \$([\d.]+) where planner and executor both did \(the other (\w+) `ext-pi` cells that read one\); the (\w+) cells that read none/g,
    () => [effect['base-pi, solo'].usd, effect['ext-pi, plan'].usd, word(effect['ext-pi, plan'].n), effect['ext-pi, plan + execute'].usd, word(effect['ext-pi, plan + execute'].n), word((effect['base-pi, none read']?.n ?? 0) + (effect['ext-pi, none read']?.n ?? 0))]],
  ['Pi gap between cells', /each cell started within ([\d.]+) minutes of the previous cell of its arm ending/g, () => [Math.max(...gaps).toFixed(1)]],
  ['cross-harness base-pi / base-cc', /cost ([\d.]+) to ([\d.]+) times the median `base-cc` run \(([\d.]+) on `hitwindow`, ([\d.]+) on `bytefmt`, ([\d.]+) on `invoicer`, ([\d.]+) on `feedpoll`\)/g, () => {
    const v = FIXTURES.map((fx) => bfx(b.cross, fx)['base-pi / base-cc']);
    return [Math.min(...v.map(Number)).toFixed(2), Math.max(...v.map(Number)).toFixed(2), ...v];
  }],
  ['Pi executor first call: switches, uncached input, cache read', /In all (\w+) runs that switched, the executor's first call took (\d+) tokens of uncached input; in (\w+) of them it read ([\d,]+) tokens from cache/g, () => {
    const e = firstRow('ext-pi', 'execute');
    return [word(Number(e['First calls'])), same(['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.tok, fx)['uncached input'])), word(Number(e['First calls']) - Number(e['Of which read none'])), comma(same([e.invoicer, e.feedpoll]))];
  }],
  ['Pi executor first call cache writes', /wrote to cache means of ([\d.]+k) tokens on `bytefmt`, ([\d.]+k) on `invoicer` and ([\d.]+k) on `feedpoll`/g,
    () => ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => k1(Number(bfx(b.tok, fx)['cache write'])))],
  ['Pi planner\'s last call before the switch', /had ([\d.]+k), ([\d.]+k) and ([\d.]+k) input tokens \(means\) and produced ([\d.]+k), ([\d.]+k) and ([\d.]+k) output tokens/g, () => {
    const s = ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.sw, fx));
    return [...s.map((r) => k1(Number(r['Planner last call before the switch: input']))), ...s.map((r) => k1(Number(r['its output, reasoning included'])))];
  }],
  ['Pi planner reasoning share', /reasoning made up (\d+)%, (\d+)% and (\d+)% of the mean output/g,
    () => ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.sw, fx)).map((r) => pct(Number(r['of which reasoning']), Number(r['its output, reasoning included'])))],
  ['Pi executor first-call cache-write cost', /cost \$([\d.]+), \$([\d.]+) and \$([\d.]+) per run on `bytefmt`, `invoicer` and `feedpoll` \(means\), (\d+)%, (\d+)% and (\d+)% of `ext-pi`'s mean cost/g, () => {
    const r = ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.pi, fx));
    return [...r.map((v) => v['of which cache write'].slice(1)), ...r.map((v) => pct(usd(v['of which cache write']), usd(v['ext-pi'])))];
  }],
  ['Pi feedpoll review cache counters', /cache-read counter was ([\d,]+), ([\d,]+) and ([\d,]+) tokens in r1, r2 and r3, and it wrote ([\d.]+k), ([\d.]+k) and ([\d.]+k) tokens to cache/g,
    () => [...b.rev.map((r) => comma(r['Review first call: cache read'])), ...b.rev.map((r) => k1(Number(r['cache write'])))]],
  ['Pi feedpoll planner input before the hand-off', /input counter of the planner's last planning call before the hand-off was ([\d,]+), ([\d,]+) and ([\d,]+) tokens/g,
    () => b.rev.map((r) => comma(r['Planner last call before the switch: input']))],
  ['Pi feedpoll review cost and share', /the review cost \$([\d.]+) \(means; \$([\d.]+) for reads, \$([\d.]+) for writes\), (\d+)% of the \$([\d.]+) mean extra; per run it was (\d+)%, (\d+)% and (\d+)%/g, () => {
    const m = /Means over the three runs: review \$([\d.]+), (\d+)% of the \$([\d.]+) extra/.exec(B0);
    const t = bfx(b.tok, 'feedpoll');
    return [m[1], t['Review: cache-read cost'].slice(1), t['Review: cache-write cost'].slice(1), m[2], m[3], ...b.rev.map((r) => r['Review share of extra'].replace('%', ''))];
  }],
  ['Pi feedpoll review: cache writes of the review cost', /Where the Pi planner did return \(`feedpoll`\), \$([\d.]+) of its \$([\d.]+) review cost was cache writes/g,
    () => [bfx(b.tok, 'feedpoll')['Review: cache-write cost'].slice(1), bfx(b.pi, 'feedpoll')['Planner review'].slice(1)]],
  ['executor cache writes across harnesses', /wrote ([\d.]+k), ([\d.]+k) and ([\d.]+k) tokens to cache on `bytefmt`, `invoicer` and `feedpoll` \(means over the whole executor run\); the Pi executor, continuing the planner's conversation, wrote ([\d.]+k), ([\d.]+k) and ([\d.]+k)/g, () => {
    const r = ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.cross, fx));
    return [...r.map((v) => k1(Number(v['skill-t3 executor cache write (mean)']))), ...r.map((v) => k1(Number(v['ext-pi executor cache write (mean)'])))];
  }],
  ['T3 executor cache writes against the solo run', /On `bytefmt` it wrote ([\d.]+k) tokens to cache, close to the ([\d.]+k) that the whole solo run wrote \(means\)/g,
    () => [k1(mean(cnt((r) => r.fixture === 'bytefmt' && r.arm === 'skill-t3').map(execCw))), k1(baseMeanCw('bytefmt'))]],
  ['T3 planner calls and cache reads on bytefmt', /\(median (\d+) against (\d+) on `bytefmt`\) and read more from cache: on `bytefmt`, ([\d.]+k) cached tokens against ([\d.]+k) for the whole solo run/g, () => {
    const p = pick(phaseRows, (r) => r.Fixture === 'bytefmt' && r.Arm === 'skill-t3' && r.Phase === 'planner');
    const s = pick(phaseRows, (r) => r.Fixture === 'bytefmt' && r.Arm === 'base-cc' && r.Phase === 'solo');
    return [first(p.Calls), first(s.Calls), first(p['Cache read']), first(s['Cache read'])];
  }],
  ['T3 executor rest per fixture', /The rest of the executor's cost was the smallest part:\*\* \$([\d.]+), \$([\d.]+) and \$([\d.]+) on `bytefmt`, `invoicer` and `feedpoll`/g,
    () => ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.t3, fx)['Executor, rest'].slice(1))],
  ['Pi executor rest per fixture', /The rest of the executor's cost was small:\*\* \$([\d.]+), \$([\d.]+) and \$([\d.]+) on `bytefmt`, `invoicer` and `feedpoll`/g,
    () => ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => bfx(b.pi, fx)['Executor, rest'].slice(1))],
  ['Pi planning against the solo run on bytefmt', /planning cost \$([\d.]+) against \$([\d.]+) for the solo run \(means\)/g,
    () => [bfx(b.pi, 'bytefmt')['Planning (before hand-off)'].slice(1), bfx(b.pi, 'bytefmt')['base-pi'].slice(1)]],
  ['Pi planning on invoicer', /\(\$([\d.]+) against \$([\d.]+); (\d+), (\d+) and (\d+) planning calls\)/g,
    () => [bfx(b.pi, 'invoicer')['Planning (before hand-off)'].slice(1), bfx(b.pi, 'invoicer')['base-pi'].slice(1), ...piCalls('invoicer', 'ext-pi', planCalls).split(', ')]],
  ['Pi planning on feedpoll', /\(\$([\d.]+) against \$([\d.]+); (\d+), (\d+) and (\d+) planning calls, against (\d+), (\d+) and (\d+) calls for the whole solo runs\)/g,
    () => [bfx(b.pi, 'feedpoll')['Planning (before hand-off)'].slice(1), bfx(b.pi, 'feedpoll')['base-pi'].slice(1), ...piCalls('feedpoll', 'ext-pi', planCalls).split(', '), ...piCalls('feedpoll', 'base-pi', soloCalls).split(', ')]],
  ['Pi calls on the question', /answered in (\d+), (\d+) and (\d+) calls where the solo model used (\d+), (\d+) and (\d+)/g,
    () => [...piCalls('hitwindow', 'ext-pi', planCalls).split(', '), ...piCalls('hitwindow', 'base-pi', soloCalls).split(', ')]],
  ['ext-pi planning stayed read-only', /in the (\d+) runs, none of the (\d+) planning turns changed the workspace fingerprint \(`runner\.loop\.plan_fingerprints`\), and the bash guard refused (\d+) planner commands/g, () => {
    const f = extCounted.map((r) => r.runner.loop.plan_fingerprints);
    return [String(extCounted.length), String(f.every((v) => v.changed === 0) ? f.reduce((s, v) => s + v.end, 0) : 'some changed'), String(extCounted.reduce((s, r) => s + r.runner.loop.bash_blocked, 0))];
  }],
  ['ext-pi checkpoint steers', /`runner\.loop\.checkpoint_steers` is (\d+) in every run/g, () => [String(same(extCounted.map((r) => r.runner.loop.checkpoint_steers)))]],
  ['every published feedpoll record has a recorded stop', /All (\d+) published `feedpoll` records have a recorded stop after the rejection/g,
    () => [String(fpAll.every((r) => r.extra?.transcript?.stopped) ? fpAll.length : 'not all')]],
  ['published record counts', /rendered from the (\d+) records in [^:]*: the (\d+) T3 records and the (\d+) Pi records \(the (\d+) counted runs of 2026-12-03, (\d+) per arm; the (\d+) superseded runs of 2026-11-29 without search tools; the (\d+) superseded version-1 `ext-pi` runs\)/g, () => {
    const pi = all.filter((r) => r.runner?.harness === 'pi');
    const piCounted = pi.filter((r) => counted.includes(r));
    const v1 = piSuperseded.filter((r) => r.arm === 'ext-pi' && r.variant?.prompt_version == null);
    return [all.length, all.length - pi.length, pi.length, piCounted.length, same(['base-pi', 'ext-pi'].map((a) => piCounted.filter((r) => r.arm === a).length)), piSuperseded.length - v1.length, v1.length].map(String);
  }],
  ['superseded Pi ratios', /were ([\d.]+), ([\d.]+), ([\d.]+) and ([\d.]+) with prompt version 1 \(the ([\d.]+) includes two void runs; the one valid run alone is ([\d.]+)\) and ([\d.]+), ([\d.]+), ([\d.]+) and ([\d.]+) with prompt version 2/g, () => {
    const runs = validRunLines(BP1);
    return [...FIXTURES.map((fx) => x(bfx(b.pip1, fx).Ratio)), x(bfx(b.pip1, 'feedpoll').Ratio), runs.length === 1 ? runs[0].x : `${runs.length} valid runs`, ...FIXTURES.map((fx) => x(bfx(b.pi1, fx).Ratio))];
  }],
  ['run-to-run variation between the superseded and the counted Pi series', /the `base-pi` mean cost moved between ([−-]\d+%) and ([+−-]\d+%) per fixture, and the `ext-pi`\/`base-pi` ratio moved from ([\d.]+) to ([\d.]+) on `invoicer` and from ([\d.]+) to ([\d.]+) on `hitwindow`/g,
    () => [signed(Math.min(...baseMoves)), signed(Math.max(...baseMoves)), x(bfx(b.pi1, 'invoicer').Ratio), x(bfx(b.pi, 'invoicer').Ratio), x(bfx(b.pi1, 'hitwindow').Ratio), x(bfx(b.pi, 'hitwindow').Ratio)]],
];

for (const [name, re, expect] of CLAIMS) {
  test(`README prose: ${name}`, () => {
    const matches = [...README.matchAll(re)];
    assert.ok(matches.length > 0, `README.md: no sentence matching ${re} (the check "${name}" reads it; restore the sentence or change the check)`);
    const want = expect();
    for (const m of matches) {
      assert.deepEqual(m.slice(1), want, `README.md says "${m[0]}"; from results/2026-11-29/results.jsonl (lib/render.mjs, breakdown.mjs) the numbers are ${want.join(', ')}`);
    }
  });
}
