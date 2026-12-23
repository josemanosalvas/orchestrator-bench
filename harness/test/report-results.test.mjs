// The fixture study's report (docs/reports/2026-11-29-fixture-study/README.md,
// the results section first published in the extension's README) takes its
// numbers from the published records: its result tables must equal what
// lib/render.mjs and records/fixtures/2026-11-29/breakdown.mjs compute from
// records/fixtures/2026-11-29/results.jsonl, and so must the numbers in its
// prose that follow a fixed pattern (each claim below names its sentence).
// A table or sentence that is not in the report fails, naming what was
// expected (reword it and the check must change with it). Every table must
// have exactly the expected rows: a missing or repeated row fails, and so does
// a row with no pin here, so that a new row gets one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { RECORDS_DIR } from '../lib/paths.mjs';
import { REPO_ROOT } from '../lib/pins.mjs';
import { requireDoc, requireTable, tables } from '../lib/markdown.mjs';
import { isVoid, partitionAll, renderMarkdown } from '../lib/render.mjs';
import { readJsonl } from '../lib/util.mjs';

const REPORT_FILE = 'docs/reports/2026-11-29-fixture-study/README.md';
const README = requireDoc(join(REPO_ROOT, REPORT_FILE));
const DIR = join(RECORDS_DIR, '2026-11-29');
const all = readJsonl(join(DIR, 'results.jsonl'), { strict: true }).filter(
  (r) => r.schema === 'plan-execute-evals/result@1',
);
const { current: counted } = partitionAll(all);
const rendered = renderMarkdown(all);
const FIXTURES = ['hitwindow', 'bytefmt', 'invoicer', 'feedpoll'];

const breakdown = (...flags) => {
  const r = spawnSync(process.execPath, [join(DIR, 'breakdown.mjs'), ...flags], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`breakdown.mjs ${flags.join(' ')}: ${r.stderr}`);
  return r.stdout;
};
const B0 = breakdown();
const B1 = breakdown('--env-version', '1');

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
const phaseRows = rowsStarting(rendered, ['Fixture', 'Arm', 'Model', 'Phase']);
const tcell = (fx, arm) => pick(timeRows, (r) => r.Fixture === fx && r.Arm === arm);

const b = {
  t3: rowsStarting(B0, ['Fixture', 'Runs', 'base-cc', 'skill-t3']),
  pi: rowsStarting(B0, ['Fixture', 'Runs', 'base-pi', 'ext-pi']),
  tok: rowsStarting(B0, ['Fixture', 'Planner context at hand-off']),
  ratio: rowsStarting(B0, ['Fixture', 'Hand-offs', 'Mean ratio']),
  first: rowsStarting(B0, ['Arm', 'Segment', 'First calls']),
  cross: rowsStarting(B0, ['Fixture', 'base-cc median']),
  pi1: rowsStarting(B1, ['Fixture', 'Runs', 'base-pi', 'ext-pi']),
};
const bfx = (rows, fx) => pick(rows, (r) => r.Fixture === fx);

// ---- formats as the report writes them -------------------------------------
const first = (cell) => cell.split(' (')[0];
const secs = (cell) =>
  first(cell)
    .replace(/^([\d.]+)s$/, '$1 s')
    .replace(/^([\d.]+)m$/, '$1 min');
const cost = (cell) => first(cell);
const pctOf = (cell) => /\(([+-]\d+%)\)/.exec(cell)[1];
const zero = (usd) => (/^[+-]?\$0\.0000$/.test(usd) ? '$0' : usd);
const x = (cell) => cell.replace(/x$/, '');
const k1 = (n) => `${(n / 1000).toFixed(1)}k`;
const pct = (a, bb) => String(Math.round((a / bb) * 100));
const usd = (s) => Number(s.replace(/[$+]/g, ''));
const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];
const word = (n) => WORDS[n] ?? String(n);
const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
const same = (xs) => (xs.every((v) => v === xs[0]) ? xs[0] : `differs: ${xs.join('/')}`);

const fixtureOf = (cell) => /`([a-z]+)`/.exec(cell)?.[1] ?? cell;
const cnt = (f) => counted.filter(f);

// ---- tables ------------------------------------------------------------------
/**
 * Compares every row of a report table with the expected row for its key.
 * `expect(key)` returns the expected cells (after the key cell), or undefined for a row with no pin.
 * `keys` are the rows the table must have, each exactly once.
 */
function compareTable(header, keyOf, expect, keys) {
  const rows = requireTable(README, header, REPORT_FILE);
  const problems = [];
  const seen = new Map();
  for (const row of rows.rows) seen.set(keyOf(row[0]), (seen.get(keyOf(row[0])) ?? 0) + 1);
  for (const k of keys) if (!seen.has(k)) problems.push(`row "${k}": missing`);
  for (const [k, n] of seen) if (n > 1) problems.push(`row "${k}": appears ${n} times`);
  for (const row of rows.rows) {
    const want = expect(keyOf(row[0]), row);
    if (want === undefined) {
      problems.push(`row "${row[0]}": no pin for this row in test/readme-results.test.mjs`);
      continue;
    }
    want.forEach((w, i) => {
      const got = row[i + 1];
      if (w instanceof RegExp ? !w.test(got) : got !== w)
        problems.push(
          `row "${row[0]}", column "${header[i + 1]}": report says "${got}", the records give ${w instanceof RegExp ? w : `"${w}"`}`,
        );
    });
  }
  assert.deepEqual(
    problems,
    [],
    `${REPORT_FILE} table | ${header.join(' | ')} | disagrees with records/fixtures/2026-11-29/results.jsonl:\n${problems.join('\n')}`,
  );
}

const tc = (fx, a) => `${secs(tcell(fx, a)['Wall clock'])}, ${cost(tcell(fx, a)['Cost (est.)'])}`;
const vs = (fx, a) => {
  const d = pick(deltaRows, (r) => r.Fixture === fx && r.Arm === a);
  return `${pctOf(d['Wall clock'])} time, ${pctOf(d['Cost (est.)'])} cost`;
};

test('report table: T3 Code time and cost per fixture (medians)', () => {
  compareTable(
    ['Fixture', '`base-cc`', '`skill-t3`', '`skill-t3` vs `base-cc`', '`ref-agy` (not comparable)'],
    fixtureOf,
    (fx) =>
      FIXTURES.includes(fx)
        ? [tc(fx, 'base-cc'), tc(fx, 'skill-t3'), vs(fx, 'skill-t3'), tc(fx, 'ref-agy')]
        : undefined,
    FIXTURES,
  );
});

test('report table: Pi time and cost per fixture (medians)', () => {
  compareTable(
    ['Fixture', '`base-pi`', '`ext-pi`', '`ext-pi` vs `base-pi`'],
    fixtureOf,
    (fx) => (FIXTURES.includes(fx) ? [tc(fx, 'base-pi'), tc(fx, 'ext-pi'), vs(fx, 'ext-pi')] : undefined),
    FIXTURES,
  );
});

test("report table: where the skill's extra cost goes (breakdown.mjs)", () => {
  compareTable(
    [
      'Fixture',
      '`base-cc`',
      '`skill-t3`',
      'Extra',
      'Planner beyond the solo run',
      'Executor cache writes',
      'Executor, everything else',
    ],
    fixtureOf,
    (fx) => {
      const r = b.t3.find((x) => x.Fixture === fx);
      return (
        r &&
        [
          r['base-cc'],
          r['skill-t3'],
          r.Extra,
          r['Planner beyond solo'],
          r['Executor cache writes'],
          r['Executor, rest'],
        ].map(zero)
      );
    },
    b.t3.map((x) => x.Fixture),
  );
});

test("report table: where the extension's extra cost goes (breakdown.mjs)", () => {
  compareTable(
    [
      'Fixture',
      '`base-pi`',
      '`ext-pi`',
      'Extra',
      'Planning, before the hand-off',
      "Executor's first call after the switch (cache-write part)",
      'Executor, rest',
      'Planner review',
    ],
    fixtureOf,
    (fx) => {
      const r = b.pi.find((x) => x.Fixture === fx);
      const firstCall = zero(r?.['Executor first call after switch'] ?? '');
      return (
        r &&
        [
          r['base-pi'],
          r['ext-pi'],
          r.Extra,
          r['Planning (before hand-off)'],
          firstCall === '$0' ? '$0' : `${firstCall} (${zero(r['of which cache write'])})`,
          r['Executor, rest'],
          r['Planner review'],
        ].map(zero)
      );
    },
    b.pi.map((x) => x.Fixture),
  );
});

// ---- prose -------------------------------------------------------------------
const ratio = (fx) => bfx(b.ratio, fx);
const firstRow = (arm, seg) => pick(b.first, (r) => r.Arm === arm && r.Segment === seg);
const extCounted = cnt((r) => r.arm === 'ext-pi');
const piSuperseded = all.filter((r) => r.runner?.harness === 'pi' && !counted.includes(r));
const piV1 = piSuperseded.filter((r) => r.arm === 'ext-pi' && r.variant?.prompt_version == null);
const execCw = (r) =>
  r.usage.by_model_phase.filter((p) => p.phase === 'executor').reduce((s, p) => s + p.cache_write, 0);
const baseMeanCw = (fx) =>
  mean(
    cnt((r) => r.fixture === fx && r.arm === 'base-cc').map((r) =>
      r.usage.by_model_phase.reduce((s, p) => s + p.cache_write, 0),
    ),
  );
const baseMoves = FIXTURES.map((fx) =>
  Math.round((usd(bfx(b.pi, fx)['base-pi']) / usd(bfx(b.pi1, fx)['base-pi']) - 1) * 100),
);
const signed = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}%`;

/** [name, pattern, expected captures]: each match of the pattern in the report must capture exactly these. */
const CLAIMS = [
  [
    'counted and superseded records',
    /(\d+) runs and excluded (\d+) superseded runs/g,
    () => [counted.length, all.length - counted.length].map(String),
  ],
  [
    'superseded skill-t3 runs',
    /(\d+) early `skill-t3` runs/g,
    () => [String(all.filter((r) => r.arm === 'skill-t3' && !counted.includes(r)).length)],
  ],
  [
    'superseded version-1 ext-pi runs',
    /(\d+) `ext-pi` runs with planner prompt version 1/g,
    () => [String(piV1.length)],
  ],
  [
    'superseded Pi runs without search tools',
    /(\d+) Pi runs from 2026-11-29: (\d+) `base-pi` and (\d+) `ext-pi`/g,
    () => {
      const rs = piSuperseded.filter((r) => !piV1.includes(r));
      return [rs.length, rs.filter((r) => r.arm === 'base-pi').length, rs.filter((r) => r.arm === 'ext-pi').length].map(
        String,
      );
    },
  ],
  [
    'passes over valid counted runs',
    /Of the (\d+) valid runs, (\d+) passed/g,
    () => {
      const valid = counted.filter((r) => !isVoid(r));
      return [valid.length, valid.filter((r) => r.pass).length].map(String);
    },
  ],
  [
    'void counted runs',
    /(\w+) counted runs are void/g,
    () => {
      const w = word(counted.filter(isVoid).length);
      return [w[0].toUpperCase() + w.slice(1)];
    },
  ],
  [
    'ext-pi planning stayed read-only',
    /In the (\d+) `ext-pi` runs, none of the (\d+) planning turns changed the workspace fingerprint, and the bash guard refused (\d+) planner commands/g,
    () => {
      const f = extCounted.map((r) => r.runner.loop.plan_fingerprints);
      return [
        String(extCounted.length),
        String(f.every((v) => v.changed === 0) ? f.reduce((s, v) => s + v.end, 0) : 'some changed'),
        String(extCounted.reduce((s, r) => s + r.runner.loop.bash_blocked, 0)),
      ];
    },
  ],
  [
    'run-to-run variation between the superseded and the counted Pi series',
    /the `base-pi` mean cost moved between ([−-]\d+%) and ([+−-]\d+%) per fixture, and the `ext-pi`\/`base-pi` ratio moved from ([\d.]+) to ([\d.]+) on `invoicer` and from ([\d.]+) to ([\d.]+) on `hitwindow`/g,
    () => [
      signed(Math.min(...baseMoves)),
      signed(Math.max(...baseMoves)),
      x(bfx(b.pi1, 'invoicer').Ratio),
      x(bfx(b.pi, 'invoicer').Ratio),
      x(bfx(b.pi1, 'hitwindow').Ratio),
      x(bfx(b.pi, 'hitwindow').Ratio),
    ],
  ],
  [
    'cross-harness base-pi / base-cc',
    /cost ([\d.]+) to ([\d.]+) times the median `base-cc` run/g,
    () => {
      const v = FIXTURES.map((fx) => Number(bfx(b.cross, fx)['base-pi / base-cc']));
      return [Math.min(...v).toFixed(2), Math.max(...v).toFixed(2)];
    },
  ],
  [
    'T3 planner calls and cache reads on bytefmt',
    /On `bytefmt` the planner made a median of (\d+) model calls against the solo model's (\d+), and read ([\d.]+k) tokens from cache against ([\d.]+k)/g,
    () => {
      const p = pick(phaseRows, (r) => r.Fixture === 'bytefmt' && r.Arm === 'skill-t3' && r.Phase === 'planner');
      const s = pick(phaseRows, (r) => r.Fixture === 'bytefmt' && r.Arm === 'base-cc' && r.Phase === 'solo');
      return [first(p.Calls), first(s.Calls), first(p['Cache read']), first(s['Cache read'])];
    },
  ],
  [
    'T3 executor cache writes against the solo run',
    /On `bytefmt` it wrote a mean of ([\d.]+k) tokens to cache, close to the ([\d.]+k) that the whole solo run wrote/g,
    () => [
      k1(mean(cnt((r) => r.fixture === 'bytefmt' && r.arm === 'skill-t3').map(execCw))),
      k1(baseMeanCw('bytefmt')),
    ],
  ],
  [
    'Pi executor first call cache writes',
    /wrote an average of ([\d.]+k) tokens to cache on `bytefmt`, ([\d.]+k) on `invoicer` and ([\d.]+k) on `feedpoll`/g,
    () => ['bytefmt', 'invoicer', 'feedpoll'].map((fx) => k1(Number(bfx(b.tok, fx)['cache write']))),
  ],
  [
    'Pi executor first-call cache-write share',
    /Those writes accounted for (\d+)%, (\d+)% and (\d+)% of mean `ext-pi` cost/g,
    () =>
      ['bytefmt', 'invoicer', 'feedpoll']
        .map((fx) => bfx(b.pi, fx))
        .map((v) => pct(usd(v['of which cache write']), usd(v['ext-pi']))),
  ],
  [
    'Pi feedpoll review calls',
    /Each `feedpoll` review took (\w+) call/g,
    () => [word(Number(same(bfx(b.tok, 'feedpoll')['Review calls'].split(', '))))],
  ],
  [
    'Pi feedpoll review cost and share',
    /averaged \$([\d.]+), or (\d+)% of the extra cost\. Cache writes accounted for \$([\d.]+)\./g,
    () => {
      const m = /Means over the three runs: review \$([\d.]+), (\d+)% of the \$([\d.]+) extra/.exec(B0);
      return [m[1], m[2], bfx(b.tok, 'feedpoll')['Review: cache-write cost'].slice(1)];
    },
  ],
  [
    'Pi first-call cache reads',
    /read ([\d.]+k) to ([\d.]+k) tokens from a cache entry written before the cell started/g,
    () => {
      const reads = [
        firstRow('base-pi', 'solo')['Mean read: hitwindow'],
        firstRow('ext-pi', 'plan')['Mean read: hitwindow'],
        firstRow('ext-pi', 'execute').invoicer,
      ].map(Number);
      return [k1(Math.min(...reads)), k1(Math.max(...reads))];
    },
  ],
  [
    'Pi sensitivity: ratio of mean costs before and after',
    /ratios of mean cost from ([\d.]+), ([\d.]+), ([\d.]+) and ([\d.]+) to ([\d.]+), ([\d.]+), ([\d.]+) and (\d+\.\d+)/g,
    () =>
      [
        ...FIXTURES.map((fx) => ratio(fx)['Mean ratio']),
        ...FIXTURES.map((fx) => ratio(fx)['Mean ratio, first-call cache reads as writes']),
      ].map(x),
  ],
];

for (const [name, re, expect] of CLAIMS) {
  test(`report prose: ${name}`, () => {
    const matches = [...README.matchAll(re)];
    assert.ok(
      matches.length > 0,
      `${REPORT_FILE}: no sentence matching ${re} (the check "${name}" reads it; restore the sentence or change the check)`,
    );
    const want = expect();
    for (const m of matches) {
      assert.deepEqual(
        m.slice(1),
        want,
        `${REPORT_FILE} says "${m[0]}"; from records/fixtures/2026-11-29/results.jsonl (lib/render.mjs, breakdown.mjs) the numbers are ${want.join(', ')}`,
      );
    }
  });
}
