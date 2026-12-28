// The per-task grid of the results page (analysis/site/parts/tasks.js): the
// order of the tasks, the state of a cell and the count of a row, against the
// records' per_task counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const grids = data.suites.flatMap((suite) =>
  OB.taskGrids(suite, OB.metric(suite, null)).map((grid) => ({
    suite,
    grid,
    group: OB.groups(suite).find((g) => g.id === grid.id),
  })),
);

test("a suite has a grid per task set, with the leaderboard's rows in its order, unless every cell would be the same", () => {
  const same = data.suites.filter((s) => !OB.taskGrids(s, OB.metric(s, null)).length);
  assert.ok(same.length && same.length < data.suites.length);
  for (const s of same)
    assert.equal(
      new Set(s.entries.flatMap((e) => e.per_task.map(([, trials, resolved]) => resolved / trials))).size,
      1,
      s.id,
    );
  for (const suite of data.suites)
    for (const metric of OB.metrics(suite)) {
      if (same.includes(suite)) continue;
      const keys = (list) => plain(list.map((g) => [g.id, g.rows.map((r) => r.key), g.more.map((r) => r.key)]));
      assert.deepEqual(
        keys(OB.taskGrids(suite, metric)),
        keys(OB.leaderboard(suite, metric)),
        `${suite.id} ${metric.value}`,
      );
    }
});

test("the columns are the task set's tasks, easiest first, ties by label", () => {
  for (const { suite, grid, group } of grids) {
    assert.deepEqual(
      plain(grid.order.map((t) => t.index)).sort((a, b) => a - b),
      [...group.taskIndexes].sort((a, b) => a - b),
      grid.id,
    );
    const primary = group.entries.filter((e) => OB.isPrimary(suite, e));
    for (const t of grid.order) {
      assert.equal(t.task.id, suite.tasks[t.index].id);
      const shares = primary.flatMap((e) =>
        e.per_task.filter(([i]) => i === t.index).map(([, trials, resolved]) => resolved / trials),
      );
      assert.ok(shares.length, `${t.task.id} was run by a first-view row`);
      assert.ok(Math.abs(t.share - shares.reduce((a, b) => a + b, 0) / shares.length) < 1e-12, t.task.id);
    }
    grid.order.slice(1).forEach((t, i) => {
      const before = grid.order[i];
      assert.ok(
        before.share > t.share || (before.share === t.share && before.task.label <= t.task.label),
        `${grid.id}: ${before.task.label}, ${t.task.label}`,
      );
    });
  }
});

test("a cell holds the trials and the resolved share of its entry's per_task, and a row their sums", () => {
  for (const { grid } of grids)
    for (const row of [...grid.rows, ...grid.more]) {
      const counts = new Map(row.entry.per_task.map(([i, trials, resolved]) => [i, { trials, resolved }]));
      row.cells.forEach((c, i) => {
        const k = counts.get(grid.order[i].index);
        if (!k) {
          assert.deepEqual(plain(c), { state: 'none', trials: 0, resolved: 0, share: null });
          return;
        }
        assert.deepEqual(
          [c.trials, c.resolved, c.share],
          [k.trials, k.resolved, k.resolved / k.trials],
          `${row.key} ${grid.order[i].task.id}`,
        );
        assert.equal(c.state, k.resolved === 0 ? 'zero' : k.resolved === k.trials ? 'all' : 'some');
      });
      assert.equal(row.cells.filter((c) => c.state !== 'none').length, row.entry.per_task.length, row.key);
      assert.equal(row.trials, row.entry.runs, row.key);
      assert.equal(
        row.resolved,
        row.entry.per_task.reduce((n, [, , r]) => n + r, 0),
        row.key,
      );
    }
});

test('a task that was not run is not a task that was never resolved', () => {
  const entry = {
    per_task: [
      [0, 3, 0],
      [1, 3, 1],
      [2, 2, 2],
    ],
  };
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => OB.taskCell(entry, i).state),
    ['zero', 'some', 'all', 'none'],
  );
  assert.deepEqual([OB.taskCell(entry, 0).share, OB.taskCell(entry, 3).share], [0, null]);
  assert.equal(OB.taskCell({}, 0).state, 'none');
  const states = new Set(
    grids.flatMap(({ grid }) => [...grid.rows, ...grid.more].flatMap((r) => r.cells.map((c) => c.state))),
  );
  assert.deepEqual([...states].sort(), ['all', 'none', 'some', 'zero']);
});

test('a suite without per_task counts has no grid', () => {
  const suite = { ...data.suites[0], entries: data.suites[0].entries.map(({ per_task, ...e }) => e) };
  assert.equal(OB.taskGrids(suite, OB.metric(suite, null)).length, 0);
});

test('a darker cell is a higher share, and a complete one stands apart', () => {
  const ink = [0.2, 0.25, 1 / 3, 0.5, 2 / 3, 0.8].map(OB.cellInk);
  ink.slice(1).forEach((v, i) => assert.ok(v > ink[i]));
  assert.ok(OB.cellInk(1) - ink.at(-1) > 0.2);
});

test('every task of a grid is in view at every width: beside the name, or on a line below it', () => {
  for (const width of [328, 358, 480, 712, 713, 768, 900, 1040])
    for (const { grid } of grids) {
      const n = grid.order.length,
        l = OB.taskLayout(width, n);
      assert.ok(Number.isInteger(l.pitch) && l.pitch >= 6 && l.pitch <= 24 && l.gap < l.pitch, `${width} ${grid.id}`);
      assert.ok(Math.ceil(n / l.lines) * l.pitch + (l.stacked ? 0 : 316 + 158) <= width, `${width} ${grid.id}`);
      // The count stands at the page's edge only where the cells reach it: never a blank band between the two.
      const blank = width - 316 - 158 - n * l.pitch;
      if (!l.stacked && !l.few) assert.ok(blank < n, `${width} ${grid.id}: ${blank}`);
      if (l.few) assert.equal(l.pitch, 24);
    }
  for (const { grid } of grids)
    assert.deepEqual(
      [358, 1040].map((w) => OB.taskLayout(w, grid.order.length).stacked),
      // The 141 new tasks take a line of their own at every width.
      [true, grid.order.length > 100],
      grid.id,
    );
  assert.deepEqual(
    [328, 713, 900, 1040].map((w) => OB.taskLayout(w, 141).lines),
    [3, 2, 1, 1],
  );
  assert.equal(OB.taskLayout(328, 51).lines, 1);
  assert.deepEqual(
    [3, 14, 17, 44, 51].map((n) => OB.taskLayout(1040, n).few),
    [true, true, true, false, false],
  );
});
