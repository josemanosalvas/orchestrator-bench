// The settings comparison (analysis/lib/compare.mjs, analysis/scripts/compare-settings.mjs):
// the rows of docs/reports/2026-12-19-astra-lean-planner/README.md that its runs-claude.csv
// can reproduce, small cases computed by hand, the harness row rules and the errors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import {
  CompareError,
  UsageError,
  compareAttempts,
  compareFiles,
  formatReport,
  parseCsv,
  parseFilter,
  readAttempts,
} from '../lib/compare.mjs';
import { round } from '../lib/stats.mjs';

const REPORT = 'docs/reports/2026-12-19-astra-lean-planner';
const CLAUDE_CSV = join(BENCH_ROOT, REPORT, 'runs-claude.csv');
const SCRIPT = join(BENCH_ROOT, 'analysis/scripts/compare-settings.mjs');
const dir = mkdtempSync(join(tmpdir(), 'compare-'));
let n = 0;
const write = (name, text) => {
  const p = join(dir, `${n++}-${name}`);
  writeFileSync(p, text);
  return p;
};
const csv = (rows, header = 'task,run_id,setting,trial,resolved,estimated_usd') =>
  write('runs.csv', `${header}\n${rows.map((r) => r.join(',')).join('\n')}\n`);
const jsonl = (rows) => write('results.jsonl', rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
/** A harness row as the runner writes it (no provenance). */
const row = (run_id, task, arm, rep, resolved, cost, extra = {}) => ({
  run_id,
  task,
  arm,
  rep,
  resolved,
  void: null,
  started_at: `2026-12-0${rep}T10:00:00Z`,
  ended_at: `2026-12-0${rep}T10:05:00Z`,
  usage: { cost_usd_est: cost, by_model_phase: [{ output: 100, cost_usd_est: cost }] },
  ...extra,
});
const flt = (s) => parseFilter(s);
const compare = (files, a, b, where = []) => compareFiles(files, { a, b, where });
const cmd = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', cwd: BENCH_ROOT });

// --- the report's rows -----------------------------------------------------------

// [A, B, extra filter, tasks, solved A, solved B, usd A, usd B, change %, interval % (null: the report gives none)]
const ROWS = [
  [
    'pair=fable-sonnet,setting=lean,trial=1',
    'pair=fable-sonnet,setting=default',
    [],
    32,
    18,
    19,
    0.404,
    0.649,
    -38,
    [-46, -29],
  ],
  [
    'pair=opus-sonnet,setting=lean,trial=1',
    'pair=opus-sonnet,setting=default',
    [],
    32,
    14,
    14,
    0.285,
    0.624,
    -54,
    [-62, -45],
  ],
  [
    'pair=fable-sonnet,setting=lean-shell-free',
    'pair=fable-sonnet,setting=default',
    [],
    32,
    19,
    19,
    0.428,
    0.649,
    -34,
    [-40, -27],
  ],
  [
    'pair=fable-sonnet,setting=lean-shell-free',
    'pair=fable-sonnet,setting=lean,trial=1',
    [],
    32,
    19,
    18,
    0.428,
    0.404,
    6,
    [-3, 17],
  ],
  [
    'pair=opus-sonnet,setting=default-shell-free',
    'pair=opus-sonnet,setting=default',
    [],
    32,
    16,
    14,
    0.536,
    0.624,
    -14,
    [-24, -3],
  ],
  [
    'pair=opus-sonnet,setting=lean,trial=1',
    'pair=opus-sonnet,setting=default-shell-free',
    [],
    32,
    14,
    16,
    0.285,
    0.536,
    -47,
    [-53, -40],
  ],
  ['pair=opus-sonnet,setting=neon', 'pair=opus-sonnet,setting=default', [], 32, 16, 14, 0.544, 0.624, -13, [-24, -0.4]],
  ['pair=fable-sonnet,setting=neon', 'pair=fable-sonnet,setting=default', [], 32, 18, 19, 0.654, 0.649, 1, [-15, 16]],
  [
    'pair=opus-sonnet,setting=lean,trial=1',
    'pair=opus-sonnet,setting=neon',
    [],
    32,
    14,
    16,
    0.285,
    0.544,
    -48,
    [-57, -37],
  ],
  [
    'pair=fable-sonnet,setting=lean,trial=1',
    'pair=fable-sonnet,setting=neon',
    [],
    32,
    18,
    18,
    0.404,
    0.654,
    -38,
    [-45, -30],
  ],
  [
    'pair=fable-sonnet,setting=lean',
    'pair=fable-sonnet,setting=default',
    ['hard17=1'],
    15,
    4,
    3,
    null,
    null,
    -33,
    null,
  ],
  [
    'pair=opus-sonnet,setting=lean',
    'pair=opus-sonnet,setting=default',
    ['hard17=1'],
    15,
    1.5,
    1,
    null,
    null,
    -45,
    null,
  ],
];
for (const [a, b, where, tasks, sa, sb, ua, ub, change, ci] of ROWS) {
  test(`report row: ${a} against ${b}${where.length ? ` (${where})` : ''}`, () => {
    const r = compare([CLAUDE_CSV], a, b, where);
    assert.equal(r.tasks, tasks);
    assert.equal(round(r.solved.a, 2), sa);
    assert.equal(round(r.solved.b, 2), sb);
    if (ua != null) {
      assert.equal(round(r.usd.a, 3), ua);
      assert.equal(round(r.usd.b, 3), ub);
    }
    assert.equal(round(r.change * 100, 0), change);
    // The report's interval ends are the report's own rounding of its bootstrap; ours may differ by a point.
    if (ci) r.interval.forEach((x, k) => assert.ok(Math.abs(x * 100 - ci[k]) <= 1, `${x * 100} against ${ci[k]}`));
    else assert.ok(r.interval);
  });
}

test('report rows with unequal attempts: both lean trials against one default, two tasks only A ran', () => {
  const r = compare([CLAUDE_CSV], 'pair=fable-sonnet,setting=lean', 'pair=fable-sonnet,setting=default', ['hard17=1']);
  assert.deepEqual(r.attempts, { a: 30, b: 15 });
  assert.deepEqual(r.onlyA, ['instance_graphistry__pygraphistry-1277', 'instance_meltano__meltano-9929']);
  assert.deepEqual(r.onlyB, []);
  const text = formatReport(r);
  assert.match(text, /Tasks only A ran: 2/);
  assert.match(text, /pygraphistry-1277/);
  assert.match(text, /meltano-9929/);
  assert.match(text, /Tasks only B ran: 0/);
});

test('the report rows do not depend on row order and repeat exactly', () => {
  const lines = readFileSync(CLAUDE_CSV, 'utf8').trim().split('\n');
  const shuffled = write('shuffled.csv', [lines[0], ...lines.slice(1).reverse()].join('\n') + '\n');
  const [a, b] = ROWS[0];
  const first = compare([CLAUDE_CSV], a, b);
  assert.deepEqual(compare([shuffled], a, b), first);
  assert.deepEqual(compare([CLAUDE_CSV], a, b), first);
  assert.equal(formatReport(first), formatReport(compare([CLAUDE_CSV], a, b)));
});

// --- hand-computed cases -----------------------------------------------------------

// A: task t1 once (resolved, $1); t2 three times (1 of 3 resolved, $2 each). B: t1 once (failed, $2); t2 once (resolved, $4).
// Per-task means: solved A = 1 + 1/3, B = 0 + 1; USD A = (1 + 2) / 2 = 1.5, B = (2 + 4) / 2 = 3, change = -50%.
// Pooling the attempts would give USD A = (1 + 6) / 4 = 1.75 and a change of -41.7%.
const UNEQUAL = [
  ['t1', 'a1', 'A', 1, 1, 1],
  ['t2', 'a2', 'A', 1, 1, 2],
  ['t2', 'a3', 'A', 2, 0, 2],
  ['t2', 'a4', 'A', 3, 0, 2],
  ['t1', 'b1', 'B', 1, 0, 2],
  ['t2', 'b2', 'B', 1, 1, 4],
  ['t3', 'a5', 'A', 1, 1, 9],
  ['t4', 'b3', 'B', 1, 1, 9],
];

test("tasks weigh the same: each task's attempts are averaged first, so pooling would give another answer", () => {
  const r = compare([csv(UNEQUAL)], 'setting=A', 'setting=B');
  assert.equal(r.tasks, 2);
  assert.ok(Math.abs(r.solved.a - (1 + 1 / 3)) < 1e-12);
  assert.equal(r.solved.b, 1);
  assert.equal(r.usd.a, 1.5);
  assert.equal(r.usd.b, 3);
  assert.equal(r.change, -0.5);
  assert.deepEqual(r.attempts, { a: 4, b: 2 });
  assert.notEqual(round(r.change, 3), round(1.75 / 3 - 1, 3));
});

test('tasks run on one side only are left out of every figure and named', () => {
  const r = compare([csv(UNEQUAL)], 'setting=A', 'setting=B');
  assert.deepEqual(r.onlyA, ['t3']);
  assert.deepEqual(r.onlyB, ['t4']);
  const text = formatReport(r);
  assert.match(text, /Tasks only A ran: 1/);
  assert.match(text, /\n {2}t3\n/);
  assert.match(text, /Tasks only B ran: 1/);
  assert.match(text, /\n {2}t4\n/);
  // The same figures without the one-sided tasks.
  const trimmed = compare([csv(UNEQUAL.slice(0, 6))], 'setting=A', 'setting=B');
  assert.deepEqual({ ...trimmed, onlyA: [], onlyB: [] }, { ...r, onlyA: [], onlyB: [] });
});

test('a task whose attempts on a side were all void is a one-sided task', () => {
  const file = jsonl([
    row('a1', 't1', 'x', 1, true, 1),
    row('a2', 't2', 'x', 1, true, 1, { void: 'limit' }),
    row('b1', 't1', 'y', 1, false, 2),
    row('b2', 't2', 'y', 1, false, 2),
  ]);
  const r = compare([file], 'arm=x', 'arm=y');
  assert.equal(r.tasks, 1);
  assert.deepEqual(r.onlyB, ['t2']);
  assert.deepEqual(r.voided, { a: 1, b: 0 });
  assert.match(formatReport(r), /Void attempts left out: A 1, B 0/);
});

test('one shared task: figures, and the interval is unavailable', () => {
  const r = compare(
    [
      csv([
        ['t1', 'a', 'A', 1, 1, 1],
        ['t1', 'b', 'B', 1, 0, 4],
      ]),
    ],
    'setting=A',
    'setting=B',
  );
  assert.equal(r.change, -0.75);
  assert.equal(r.interval, null);
  assert.equal(r.solvedInterval, null);
  assert.match(formatReport(r), /−75% \(95% interval unavailable: fewer than two shared tasks\)/);
  assert.match(formatReport(r), /A − B: \+100\.0 points \(95% interval unavailable: fewer than two shared tasks\)/);
});

test('a baseline cost of 0 gives no change; a zero baseline in some resamples gives no interval', () => {
  const zero = compare(
    [
      csv([
        ['t1', 'a1', 'A', 1, 1, 1],
        ['t2', 'a2', 'A', 1, 1, 1],
        ['t1', 'b1', 'B', 1, 1, 0],
        ['t2', 'b2', 'B', 1, 1, 0],
      ]),
    ],
    'setting=A',
    'setting=B',
  );
  assert.equal(zero.change, null);
  assert.equal(zero.interval, null);
  assert.match(formatReport(zero), /unavailable \(baseline cost is 0\)/);
  const some = compare(
    [
      csv(
        [1, 2, 3, 4].flatMap((k) => [
          [`t${k}`, `a${k}`, 'A', 1, 1, 1],
          [`t${k}`, `b${k}`, 'B', 1, 1, k === 4 ? 1 : 0],
        ]),
      ),
    ],
    'setting=A',
    'setting=B',
  );
  assert.equal(some.change, 3);
  assert.equal(some.interval, null);
  assert.match(formatReport(some), /\+300% \(95% interval unavailable: some resamples have a baseline cost of 0\)/);
  assert.doesNotMatch(formatReport(some), /NaN|Infinity/);
});

// --- harness rows ------------------------------------------------------------------

test('JSONL without provenance: rule 1 picks the row of each run id and void rows are dropped', () => {
  const tokenless = { usage: { cost_usd_est: 0, by_model_phase: [{ output: 0, cost_usd_est: 0 }] } };
  const file = jsonl([
    // t1 on x: a failed first grade, then a re-grade of the same session that resolves; the last grade counts.
    row('x-t1', 't1', 'x', 1, false, 1, { started_at: '2026-12-01T10:00:00Z', ended_at: '2026-12-01T10:05:00Z' }),
    row('x-t1', 't1', 'x', 1, true, 1, { started_at: '2026-12-01T10:00:00Z', ended_at: '2026-12-01T10:05:00Z' }),
    // t2 on x: an infrastructure failure, then the real attempt (failed, $3), then a rerun that would resolve and does not count.
    row('x-t2', 't2', 'x', 1, false, 0, {
      ...tokenless,
      started_at: '2026-12-01T10:00:00Z',
      ended_at: '2026-12-01T10:00:01Z',
    }),
    row('x-t2', 't2', 'x', 1, false, 3, { started_at: '2026-12-01T11:00:00Z', ended_at: '2026-12-01T11:05:00Z' }),
    row('x-t2', 't2', 'x', 1, true, 5, { started_at: '2026-12-01T12:00:00Z', ended_at: '2026-12-01T12:05:00Z' }),
    // t3 on x: void.
    row('x-t3', 't3', 'x', 1, true, 1, { void: 'ended on a provider limit' }),
    row('y-t1', 't1', 'y', 1, false, 2),
    row('y-t2', 't2', 'y', 1, true, 2),
    row('y-t3', 't3', 'y', 1, false, 2),
  ]);
  const r = compare([file], 'arm=x', 'arm=y');
  assert.equal(r.tasks, 2);
  assert.deepEqual(r.attempts, { a: 2, b: 2 });
  assert.deepEqual(r.voided, { a: 1, b: 0 });
  assert.deepEqual(r.onlyB, ['t3']);
  assert.equal(r.solved.a, 1);
  assert.equal(r.usd.a, 2);
  assert.equal(r.usd.b, 2);
  assert.equal(r.change, 0);
});

test('fixture-shaped rows: fixture for the task, pass for the outcome, a run that read evaluation internals is void', () => {
  const fx = (run_id, fixture, arm, pass, cost, extra = {}) => {
    const { resolved, task, ...rest } = row(run_id, fixture, arm, 1, pass, cost);
    return { ...rest, fixture, pass, ...extra };
  };
  const file = jsonl([
    fx('f1', 'hitwindow', 'base', true, 0.2),
    fx('f2', 'hitwindow', 'ext', false, 0.4),
    fx('f3', 'cache', 'base', true, 0.2),
    fx('f4', 'cache', 'ext', true, 0.3, { checks: { rule_no_eval_internals: { pass: false } } }),
  ]);
  const r = compare([file], 'arm=ext', 'arm=base');
  assert.equal(r.tasks, 1);
  assert.deepEqual(r.voided, { a: 1, b: 0 });
  assert.deepEqual(r.onlyB, ['cache']);
  assert.equal(r.solved.a, 0);
  assert.equal(r.change, 1);
});

test('CSV strings and JSONL numbers match the same filter, and one side can come from another file', () => {
  const fromCsv = csv([
    ['t1', 'c1', 'lean', 1, 1, 1],
    ['t2', 'c2', 'lean', 1, 0, 1],
    ['t2', 'c3', 'lean', 2, 1, 5],
  ]);
  const fromJsonl = jsonl([
    row('j1', 't1', 'base', 1, true, 2),
    row('j2', 't2', 'base', 1, false, 4),
    row('j3', 't2', 'base', 2, true, 9),
  ]);
  const r = compare([fromCsv, fromJsonl], 'setting=lean,trial=1', 'arm=base,rep=1');
  assert.equal(r.tasks, 2);
  assert.deepEqual(r.attempts, { a: 2, b: 2 });
  assert.equal(r.solved.a, 1);
  assert.equal(r.usd.b, 3);
  assert.ok(Math.abs(r.change + 2 / 3) < 1e-12);
  // --where applies to both sides.
  assert.equal(compare([fromCsv, fromJsonl], 'setting=lean', 'arm=base', ['task=t2']).tasks, 1);
});

test('published records read as they are: SWE-rebench has one counted row per run id', () => {
  const file = join(BENCH_ROOT, 'records/swe-rebench/results.jsonl');
  const { attempts } = readAttempts(file);
  assert.equal(attempts.length, new Set(attempts.map((a) => a.run_id)).size);
  const r = compare([file], 'arm=ext-pi-fable-medium-sonnet-high', 'arm=base-pi-fable-medium');
  assert.ok(r.tasks >= 17);
});

// --- errors ------------------------------------------------------------------------

const BASE = [
  ['t1', 'a1', 'A', 1, 1, 1],
  ['t1', 'b1', 'B', 1, 0, 2],
];
const bad = (files, a, b, where, error, message) =>
  assert.throws(
    () => compare(files, a, b, where),
    (e) => e instanceof error && message.test(e.message),
    `${message}`,
  );

test('malformed filters', () => {
  for (const text of ['', 'arm', 'arm=', '=x', 'arm=x,', 'arm=x,arm=y', 'a b=c'])
    assert.throws(() => parseFilter(text), UsageError, text);
  assert.deepEqual(parseFilter('a=1,b=x=y'), [
    { field: 'a', value: '1' },
    { field: 'b', value: 'x=y' },
  ]);
});

test('a field in no row, a side with no rows, an attempt on both sides, no shared task', () => {
  const f = csv(BASE);
  bad([f], 'nosuch=1', 'setting=B', [], CompareError, /no input row has a scalar field "nosuch"/);
  bad([f], 'setting=A', 'setting=B', ['nosuch=1'], CompareError, /"nosuch"/);
  bad([f], 'setting=Z', 'setting=B', [], CompareError, /side A \(setting=Z\) matches no attempt/);
  bad([f], 'setting=A', 'setting=Z', [], CompareError, /side B \(setting=Z\) matches no attempt/);
  bad([f], 'setting=A', 'trial=1', [], CompareError, /match both sides \(a1\)/);
  bad(
    [
      csv([
        ['t1', 'a1', 'A', 1, 1, 1],
        ['t2', 'b1', 'B', 1, 0, 2],
      ]),
    ],
    'setting=A',
    'setting=B',
    [],
    CompareError,
    /no task has a counted attempt on both sides/,
  );
  bad(
    [jsonl([row('a', 't1', 'x', 1, true, 1, { void: 'limit' }), row('b', 't1', 'y', 1, true, 1)])],
    'arm=x',
    'arm=y',
    [],
    CompareError,
    /no task has a counted attempt on both sides.*1 and 0 void/,
  );
});

test('a counted attempt with no readable outcome or no valid cost, naming the run ids', () => {
  bad(
    [csv([...BASE, ['t2', 'a2', 'A', 1, 1, '']])],
    'setting=A',
    'setting=B',
    [],
    CompareError,
    /side A: 1 attempt\(s\) with a missing or invalid cost \(a2\)/,
  );
  bad([csv([...BASE, ['t2', 'b2', 'B', 1, 1, 'abc']])], 'setting=A', 'setting=B', [], CompareError, /side B.*\(b2\)/);
  bad([csv([...BASE, ['t2', 'b2', 'B', 1, 1, '-1']])], 'setting=A', 'setting=B', [], CompareError, /side B.*\(b2\)/);
  bad(
    [csv([...BASE, ['t2', 'a2', 'A', 1, 'maybe', 1]])],
    'setting=A',
    'setting=B',
    [],
    CompareError,
    /side A: 1 attempt\(s\) with no readable outcome \(a2\)/,
  );
  bad(
    [jsonl([row('a', 't1', 'x', 1, true, 1), row('b', 't1', 'y', 1, true, undefined)])],
    'arm=x',
    'arm=y',
    [],
    CompareError,
    /missing or invalid cost \(b\)/,
  );
  bad(
    [jsonl([row('a', 't1', 'x', 1, 'yes', 1), row('b', 't1', 'y', 1, true, 1)])],
    'arm=x',
    'arm=y',
    [],
    CompareError,
    /no readable outcome \(a\)/,
  );
  // A void attempt need not have either.
  assert.doesNotThrow(() =>
    compare(
      [
        jsonl([
          row('a', 't1', 'x', 1, true, 1),
          row('a2', 't2', 'x', 1, 'yes', undefined, { void: 'limit' }),
          row('b', 't1', 'y', 1, true, 1),
        ]),
      ],
      'arm=x',
      'arm=y',
    ),
  );
});

test('the same run_id twice in a CSV or across files, unsupported and malformed files', () => {
  bad(
    [csv([...BASE, ['t2', 'a1', 'A', 1, 1, 1]])],
    'setting=A',
    'setting=B',
    [],
    CompareError,
    /run_id a1 appears twice/,
  );
  const one = jsonl([row('r1', 't1', 'x', 1, true, 1)]);
  const two = jsonl([row('r1', 't1', 'y', 1, true, 1)]);
  bad([one, two], 'arm=x', 'arm=y', [], CompareError, /run_id r1 appears in .* and in /);
  bad([one, csv([['t1', 'r1', 'B', 1, 1, 1]])], 'arm=x', 'setting=B', [], CompareError, /run_id r1 appears in/);
  bad([write('runs.txt', 'x')], 'a=1', 'b=1', [], UsageError, /unsupported file type ".txt"/);
  bad([join(dir, 'missing.csv')], 'a=1', 'b=1', [], CompareError, /cannot read/);
  bad(
    [write('short.csv', 'task,run_id,resolved,estimated_usd\nt1,a,1\n')],
    'a=1',
    'b=1',
    [],
    CompareError,
    /line 2 has 3 fields, the header has 4/,
  );
  bad(
    [write('nocols.csv', 'task,run_id\nt1,a\n')],
    'a=1',
    'b=1',
    [],
    CompareError,
    /no column resolved, estimated_usd/,
  );
  bad([write('bad.jsonl', '{"run_id":"a"}\nnot json\n')], 'a=1', 'b=1', [], CompareError, /line 2 is not JSON/);
  bad([write('norun.jsonl', '{"task":"t1"}\n')], 'a=1', 'b=1', [], CompareError, /line 1 has no run_id/);
  assert.throws(() => compareFiles([], { a: 'a=1', b: 'b=1' }), UsageError);
});

test('CSV: quoted fields, doubled quotes, CRLF, and a stray quote is rejected', () => {
  const { header, rows } = parseCsv('task,run_id,note\r\n"a,b",r1,"say ""hi"""\r\n\r\nt2,r2,\r\n');
  assert.deepEqual(header, ['task', 'run_id', 'note']);
  assert.deepEqual(rows, [
    { task: 'a,b', run_id: 'r1', note: 'say "hi"' },
    { task: 't2', run_id: 'r2', note: '' },
  ]);
  assert.throws(() => parseCsv('a,b\n1,x"y\n'), /quote inside an unquoted field/);
  assert.throws(() => parseCsv('a,b\n1,"x\n'), /never closed/);
  assert.throws(() => parseCsv('a,b\n1,"x"y\n'), /after a closing quote/);
  assert.throws(() => parseCsv('a,a\n1,2\n'), /repeated column/);
});

// --- the command -------------------------------------------------------------------

test('the command prints the first report row', () => {
  const r = cmd(
    '--a',
    'pair=fable-sonnet,setting=lean,trial=1',
    '--b',
    'pair=fable-sonnet,setting=default',
    join(REPORT, 'runs-claude.csv'),
  );
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Tasks compared: 32/);
  assert.match(r.stdout, /Solved +18 +19/);
  assert.match(r.stdout, /USD per attempt +0\.404 +0\.649/);
  assert.match(r.stdout, /−38% \(95% interval −46% to −29%\)/);
  assert.match(r.stdout, /Tasks only A ran: 0\nTasks only B ran: 0/);
});

test('the command prints the main comparison of issue #26: Opus 5.6 against Opus 5.5, five planned trials each', () => {
  const r = cmd('--a', 'arm=base-pi-opus56-high', '--b', 'arm=base-pi-r2', 'records/swe-rebench/results.jsonl');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Attempts counted +220 +220/);
  assert.match(r.stdout, /Change in tasks solved, A − B: \+3\.6 points \(95% interval −4\.1 to \+12\.3\)/);
  assert.match(r.stdout, /Change in cost, A \/ B − 1: \+4% \(95% interval −6% to \+17%\)/);
});

test('the command prints one-sided tasks and still exits 0', () => {
  const r = cmd(
    '--a',
    'pair=opus-sonnet,setting=lean',
    '--b',
    'pair=opus-sonnet,setting=default',
    '--where',
    'hard17=1',
    join(REPORT, 'runs-claude.csv'),
  );
  assert.equal(r.status, 0, r.stderr);
  assert.match(
    r.stdout,
    /Tasks only A ran: 2 \(left out of every figure\)\n {2}instance_graphistry__pygraphistry-1277\n {2}instance_meltano__meltano-9929\n/,
  );
  assert.match(r.stdout, /Solved +1\.5 +1\n/);
});

test('the command reads a harness file next to a CSV', () => {
  const r = cmd(
    '--a',
    'pair=fable-sonnet,setting=lean,trial=2',
    '--b',
    'arm=ext-pi-fable-medium-sonnet-high',
    join(REPORT, 'runs-claude.csv'),
    'records/swe-rebench/results.jsonl',
  );
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Tasks compared: 17/);
  assert.match(r.stdout, /Solved +4 +3\.5/);
  assert.match(r.stdout, /USD per attempt +0\.354 +0\.609/);
  assert.match(r.stdout, /−42% \(95% interval −49% to −34%\)/);
});

test('the command fails with a message and a non-zero exit', () => {
  const file = join(REPORT, 'runs-claude.csv');
  const cases = [
    [['--b', 'setting=lean', file], 64, /--a is required/],
    [['--a', 'setting=lean', file], 64, /--b is required/],
    [['--a', 'setting=lean', '--b', 'setting=default'], 64, /no input file/],
    [['--a', 'setting', '--b', 'setting=default', file], 64, /malformed filter/],
    [['--a', 'setting=lean', '--a', 'setting=default', '--b', 'x=1', file], 64, /--a given 2 times/],
    [['--a', 'setting=lean', '--b', 'setting=default', '--frobnicate', 'x', file], 64, /unknown option --frobnicate/],
    [['--a', 'setting=lean', '--b', 'setting=default', 'README.md'], 64, /unsupported file type/],
    [['--a', 'setting=nosuch', '--b', 'setting=default', file], 1, /side A \(setting=nosuch\) matches no attempt/],
    [['--a', 'nosuch=1', '--b', 'setting=default', file], 1, /no input row has a scalar field "nosuch"/],
    [['--a', 'pair=fable-sonnet', '--b', 'pair=fable-sonnet,setting=lean', file], 1, /match both sides/],
  ];
  for (const [args, status, message] of cases) {
    const r = cmd(...args);
    assert.equal(r.status, status, `${args.join(' ')}: ${r.stderr}`);
    assert.match(r.stderr, message);
    assert.equal(r.stdout, '');
  }
});

test('the example in analysis/README.md runs as written and gives the first report row', () => {
  const text = readFileSync(join(BENCH_ROOT, 'analysis/README.md'), 'utf8');
  const line = text.split('\n').find((l) => l.startsWith('node analysis/scripts/compare-settings.mjs'));
  assert.ok(line, 'no example command in analysis/README.md');
  const r = spawnSync(process.execPath, line.split(/\s+/).slice(1), { encoding: 'utf8', cwd: BENCH_ROOT });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Solved +18 +19/);
  assert.match(r.stdout, /−38% \(95% interval −46% to −29%\)/);
});

test('compareAttempts is exported for callers that hold attempts already', () => {
  const attempts = readAttempts(CLAUDE_CSV).attempts;
  const r = compareAttempts(attempts, {
    a: flt('pair=fable-sonnet,setting=lean,trial=1'),
    b: flt('pair=fable-sonnet,setting=default'),
  });
  assert.equal(r.tasks, 32);
});
