// The estimated rate of a configuration that ran part of a task set
// (analysis/lib/estimate.mjs, estimateIn in analysis/lib/ranking.mjs): the
// definition on small cases, where the leaderboard applies it, and how far off
// it is when tasks of fully run configurations are hidden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { RANKED_SCAFFOLDS } from '../lib/configurations.mjs';
import { MIN_TASKS, PRIOR_RUNS, estimateRate, referenceRates } from '../lib/estimate.mjs';
import { buildModel, leaderboardJson } from '../lib/leaderboard.mjs';
import { isResolved, taskOf } from '../lib/selection.mjs';
import { round } from '../lib/stats.mjs';

const TASKS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const row = (shares) => ({
  perTask: Object.entries(shares).map(([task, s]) => ({ task, trials: 10, resolved: 10 * s })),
});
const flat = (share) => new Map(TASKS.map((t) => [t, share]));
const ran = (tasks, resolved, trials = 1) => tasks.map((task) => ({ task, trials, resolved: resolved(task) }));
const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-9, `${message ?? ''}: ${a}, ${b}`);

test('the reference of a task is the mean over the rows that ran it, each row once', () => {
  const ref = referenceRates([row({ a: 1, b: 0.5 }), row({ a: 0, b: 0.5 }), row({ a: 0.5 })], ['a', 'b']);
  near(ref.get('a'), 0.5);
  near(ref.get('b'), 0.5);
  assert.throws(() => referenceRates([row({ a: 1 })], ['a', 'b']), /no reference row ran b/);
});

test('a configuration that ran every task has its measured rate, and one that matches the reference has the reference', () => {
  const all = estimateRate(
    TASKS,
    ran(TASKS, (t) => (t < 'd' ? 1 : 0)),
    flat(0.9),
    't/all',
  );
  near(all.value, 0.3);
  assert.deepEqual([all.tasks_run, all.tasks_filled, all.runs], [10, 0, 10]);
  const same = estimateRate(
    TASKS,
    ran(['a', 'b', 'c', 'd', 'e'], () => 5, 10),
    flat(0.5),
    't/same',
  );
  near(same.value, 0.5);
  near(same.shift, 0);
  assert.throws(() => estimateRate(TASKS, [], flat(0.5), 't/none'), /no task of the task set was run/);
});

test('the tasks not run take the reference moved by the measured difference, held back by the number of runs', () => {
  // Five of ten tasks, all solved once, where the ranked rows solve half: 0.5 above the reference on 5 runs.
  const est = estimateRate(
    TASKS,
    ran(['a', 'b', 'c', 'd', 'e'], () => 1),
    flat(0.5),
    't/shift',
  );
  near(est.measured_shift, 0.5);
  near(est.shift, (0.5 * 5) / (5 + PRIOR_RUNS));
  near(est.value, (5 * 1 + 5 * (0.5 + est.shift)) / 10);
  near(est.reference_on_tasks_run, 0.5);
  near(est.reference_on_all_tasks, 0.5);
  // More runs with the same shares keep more of the difference.
  const more = estimateRate(
    TASKS,
    ran(['a', 'b', 'c', 'd', 'e'], () => 20, 20),
    flat(0.5),
    't/more',
  );
  assert.ok(more.value > est.value);
  near(more.shift, (0.5 * 100) / (100 + PRIOR_RUNS));
});

test('a filled task stays between 0% and 100%, and the interval holds the estimate', () => {
  // The tasks run are hard for the ranked rows and the others easy, or the reverse.
  const split = (ran, rest) => new Map(TASKS.map((t) => [t, t < 'f' ? ran : rest]));
  const high = estimateRate(
    TASKS,
    ran(['a', 'b', 'c', 'd', 'e'], () => 50, 50),
    split(0.2, 0.9),
    't/high',
  );
  near(high.value, 1);
  const low = estimateRate(
    TASKS,
    ran(['a', 'b', 'c', 'd', 'e'], () => 0, 50),
    split(0.8, 0.1),
    't/low',
  );
  near(low.value, 0);
  const mixed = new Map(TASKS.map((t, i) => [t, i % 2 ? 0.8 : 0.3]));
  const est = estimateRate(
    TASKS,
    ran(['a', 'b', 'c', 'd', 'e', 'f'], (t) => (t < 'c' ? 1 : 0)),
    mixed,
    't/ci',
  );
  assert.ok(est.ci95[0] <= est.value && est.value <= est.ci95[1]);
  assert.ok(est.ci95[0] >= 0 && est.ci95[1] <= 1 && est.ci95[0] < est.ci95[1]);
});

const model = buildModel();

test('the leaderboard estimates a Pi row that ran at least five tasks of a ranked task set, and no other', () => {
  let estimated = 0;
  for (const s of model.suites)
    for (const g of s.groups) {
      for (const e of g.ranked) assert.equal(e.estimate ?? null, null, e.id);
      for (const e of g.partial) {
        const due =
          !g.posthoc &&
          !e.compareOnly &&
          g.ranked.length > 0 &&
          e.perTask.length >= Math.min(MIN_TASKS, g.tasks.size - 1);
        assert.equal(Boolean(e.estimate), due, `${s.suite.id} ${e.id}`);
        assert.equal(
          e.flags.some((f) => f.code === 'estimated'),
          due,
          e.id,
        );
        if (!due) continue;
        estimated++;
        const est = e.estimate;
        assert.deepEqual([est.tasks_run, est.tasks_run + est.tasks_filled], [e.perTask.length, g.tasks.size]);
        assert.equal(est.runs, e.rows.length);
        assert.equal(
          est.place,
          1 + g.ranked.filter((r) => round(r.stats.resolved_rate_tasks.value) > round(est.value)).length,
        );
        assert.ok(est.ci95[0] <= est.value && est.value <= est.ci95[1], e.id);
        // Few runs give a wider interval than the ranked rows have.
        assert.ok(est.reference_rows > 0 && est.reference_rows <= g.ranked.length);
      }
    }
  assert.ok(estimated > 40);
});

test('ranks are those of the rows that ran every task: an estimate moves none', () => {
  for (const s of model.suites)
    for (const g of s.groups)
      for (const e of g.ranked)
        assert.equal(
          e.rank,
          1 +
            g.ranked.filter((o) => round(o.stats.resolved_rate_tasks.value) > round(e.stats.resolved_rate_tasks.value))
              .length,
          e.id,
        );
});

test('a Pi configuration that ran only on a post-hoc subset is a guest of the suite, estimated without the rows that picked the subset', () => {
  const lb = leaderboardJson(model);
  let guests = 0;
  for (const s of model.suites) {
    if (!s.suite.subsets?.length) assert.deepEqual(s.guests, [], s.suite.id);
    const models = ({ configuration: c }) =>
      [c.scaffold, c.planner, c.executor].map((r) => (r?.model ? `${r.model} ${r.thinking}` : r)).join('|');
    const here = new Set(s.entries.map(models));
    for (const x of s.guests) {
      guests++;
      const subset = model.suites.find((o) => o.suite.id === x.from.suite);
      assert.ok(s.suite.subsets.some((o) => o.id === subset.suite.id) && subset.suite.posthoc);
      assert.ok(!here.has(models(x)), `${x.id}: the suite has a row for the same models`);
      assert.ok(RANKED_SCAFFOLDS.includes(x.configuration.scaffold), x.id);
      assert.equal(
        subset.entries.find((e) => e.id === x.id),
        x.entry,
      );
      assert.equal(x.estimate.tasks_run, x.entry.perTask.length);
      // The arms whose results picked the subset are among the ranked rows, and stay out of the reference.
      const picked = s.groups[0].ranked.filter((e) =>
        e.rows.some((r) => subset.suite.posthoc.selectedBy.includes(r.arm)),
      );
      assert.equal(x.estimate.reference_rows, s.groups[0].ranked.length - picked.length, x.id);
    }
    const out = lb.suites.find((o) => o.id === s.suite.id);
    assert.deepEqual(
      (out.estimated_from_subsets ?? []).map((x) => x.entry),
      s.guests.map((x) => x.id),
    );
    // The suite counts none of a guest's runs.
    assert.equal(out.entries.length, s.entries.length);
  }
  assert.ok(guests > 0);
});

test('with tasks hidden, the estimate of a ranked SWE-rebench row is within a few points of its measured rate', () => {
  const s = model.suites.find((x) => x.suite.id === 'swe-rebench'),
    g = s.groups[0],
    tasks = [...g.tasks].sort();
  const set = (file) => new Set(JSON.parse(readFileSync(join(BENCH_ROOT, file), 'utf8')).tasks);
  // Tasks kept, and the typical error in points that analysis/README.md gives, with some room for new rows.
  for (const [file, within] of [
    ['tasks/sets/swe-rebench-changing24.json', 5],
    ['tasks/sets/swe-rebench-varying14.json', 5.5],
    ['tasks/sets/swe-rebench-hard17.json', 5.5],
  ]) {
    const keep = set(file);
    const errors = g.ranked.map((e) => {
      const first = new Map();
      for (const r of e.rows) if (!first.has(taskOf(r))) first.set(taskOf(r), r);
      const perTask = [...first]
        .filter(([t]) => keep.has(t))
        .map(([task, r]) => ({ task, trials: 1, resolved: isResolved(s.suite, r) ? 1 : 0 }));
      const reference = referenceRates(
        g.ranked.filter((o) => o !== e),
        tasks,
      );
      return estimateRate(tasks, perTask, reference, `test/${file}/${e.key}`).value - e.stats.resolved_rate_tasks.value;
    });
    const typical = 100 * Math.sqrt(errors.reduce((n, x) => n + x * x, 0) / errors.length);
    assert.ok(typical < within, `${file}: ${typical.toFixed(1)} points`);
    // The share on the kept tasks alone is far worse: those tasks are not a fair sample of the 44.
    assert.ok(typical > 1, file);
  }
});
