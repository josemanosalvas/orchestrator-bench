// The entry screen (analysis/lib/screen.mjs, analysis/scripts/screen.mjs): the
// rule at its cut lines, the schedule it insists on, and the command.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { CompareError, parseFilter } from '../lib/compare.mjs';
import { SCREEN, formatScreen, screenAttempts, screenVerdict } from '../lib/screen.mjs';

const tasksOf = (rel) => JSON.parse(readFileSync(join(BENCH_ROOT, rel), 'utf8')).tasks;
const SUITE = tasksOf(SCREEN.suiteFile);
const REPEATS = new Set(tasksOf(SCREEN.repeatsFile));
const OTHERS = SUITE.filter((t) => !REPEATS.has(t));
const FILTERS = { a: parseFilter('arm=new'), b: parseFilter('arm=old') };

let n = 0;
const attempt = (arm, task, resolved, cost) => ({
  run_id: `r${n++}`,
  task,
  resolved,
  cost,
  void: false,
  fields: { arm },
});
/** The screen's runs of `new` and one run per task of `old`. `solves(task)` and `cost` describe `new`; `old` solves the repeated tasks at $1. */
const runs = ({ solves = (t) => REPEATS.has(t), cost = 1, trials = (t) => (REPEATS.has(t) ? 2 : 1) } = {}) => [
  ...SUITE.flatMap((t) => Array.from({ length: trials(t) }, () => attempt('new', t, solves(t) ? 1 : 0, cost))),
  ...SUITE.map((t) => attempt('old', t, REPEATS.has(t) ? 1 : 0, 1)),
];
const screen = (o) => screenAttempts(runs(o), FILTERS);

test('the screen repeats 24 of the 44 tasks: 68 runs', () => {
  assert.deepEqual([SUITE.length, REPEATS.size, OTHERS.length], [44, 24, 20]);
  assert.ok([...REPEATS].every((t) => SUITE.includes(t)));
  assert.equal(REPEATS.size * SCREEN.trials + OTHERS.length * SCREEN.otherTrials, 68);
});

test('the rule: beyond 2.5 points decides; inside, only a saving of at least 10% goes on', () => {
  const verdict = (d, c) => screenVerdict(d, c).verdict;
  assert.equal(verdict(0.0251, 0.5), 'go on');
  assert.equal(verdict(-0.0251, -0.5), 'abandon');
  // The cut lines themselves are inside: 1.1 tasks of 44 is exactly 2.5 points.
  assert.equal(verdict(1.1 / 44, 0), 'abandon');
  assert.equal(verdict(-1.1 / 44, -0.1), 'go on');
  assert.equal(verdict(0, -0.1), 'go on');
  assert.equal(verdict(0, -0.099), 'abandon');
  assert.equal(verdict(0, 0), 'abandon');
  assert.match(screenVerdict(0, -0.05).reason, /only 5% cheaper/);
});

test('an equal configuration is abandoned unless cheaper; two more tasks solved go on', () => {
  assert.equal(screen().verdict, 'abandon');
  const cheaper = screen({ cost: 0.8 });
  assert.deepEqual([cheaper.verdict, Math.round(cheaper.change * 100)], ['go on', -20]);
  const [x, y] = OTHERS;
  const better = screen({ solves: (t) => REPEATS.has(t) || t === x || t === y, cost: 2 });
  assert.deepEqual([better.verdict, Math.round(better.solvedChange * 1000)], ['go on', 45]);
  const [p, q] = [...REPEATS];
  assert.equal(screen({ solves: (t) => REPEATS.has(t) && t !== p && t !== q, cost: 0.5 }).verdict, 'abandon');
  assert.match(formatScreen(better), /\nScreen: go on\. A solved 4\.5 points more \(above \+2\.5\)\.\n$/);
});

test('the screen refuses runs that are not its schedule', () => {
  const [p] = [...REPEATS];
  const [x] = OTHERS;
  const fails = (o, re) =>
    assert.throws(
      () => screen(o),
      (e) => e instanceof CompareError && re.test(e.message),
    );
  fails({ trials: (t) => (t === p ? 3 : REPEATS.has(t) ? 2 : 1) }, /\(3, not 2\)/);
  fails({ trials: (t) => (REPEATS.has(t) || t === x ? 2 : 1) }, /\(2, not 1\)/);
  fails({ trials: (t) => (t === x ? 0 : REPEATS.has(t) ? 2 : 1) }, /A has no counted attempt on/);
  assert.throws(
    () => screenAttempts([...runs(), attempt('new', 'instance_other__task-1', 1, 1)], FILTERS),
    /tasks outside/,
  );
});

test('the command prints the verdict and exits 1 on runs that are not a screen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'screen-'));
  const file = (name, rows) => {
    const p = join(dir, name);
    writeFileSync(
      p,
      `task,run_id,arm,resolved,estimated_usd\n${rows.map((r) => [r.task, r.run_id, r.fields.arm, r.resolved, r.cost].join(',')).join('\n')}\n`,
    );
    return p;
  };
  const cmd = (path) =>
    spawnSync(
      process.execPath,
      [join(BENCH_ROOT, 'analysis/scripts/screen.mjs'), '--a', 'arm=new', '--b', 'arm=old', path],
      { encoding: 'utf8' },
    );
  const ok = cmd(file('ok.csv', runs({ cost: 0.5 })));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Screen: go on\. A within 2\.5 points and 50% cheaper \(at least 10% needed\)\.\n$/);
  const bad = cmd(file('bad.csv', runs({ trials: () => 1 })));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^screen: A must have 2 counted attempts/);
});
