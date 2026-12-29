// The "Pair vs single model" section (analysis/site/parts/compare.js): its rows, its scales and where each pair stands in
// the quadrants, checked against the page's data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const views = data.suites.flatMap((suite) =>
  OB.compareRows(suite).map((g) => ({ suite, g, name: `${suite.id} ${g.id}` })),
);
const panels = data.suites.flatMap((suite) =>
  [suite, OB.defaultView(suite)].flatMap((view, i) =>
    OB.quadrantPanels(view).map((panel) => ({ suite, panel, name: `${panel.id}${i ? '' : ', all'}` })),
  ),
);

test('every pair with a baseline is one row, against its better model, in the task set of the pair, ranked pairs first', () => {
  for (const suite of data.suites) {
    const shown = OB.compareRows(suite).flatMap((g) =>
      [...g.rows, ...g.more].map((r) => {
        assert.equal(r.pair.task_set, g.id);
        assert.equal(r.baseline.task_set, g.id);
        return r.c;
      }),
    );
    assert.equal(shown.length, new Set(suite.comparisons.filter((c) => c.baseline).map((c) => c.pair)).size, suite.id);
    assert.equal(new Set(shown).size, shown.length);
    assert.equal(new Set(shown.map((c) => c.pair)).size, shown.length, `${suite.id}: one row per pair`);
    // A pair that pools batches is compared by the largest of them.
    for (const c of shown.filter((x) => x.pair_batch))
      assert.equal(c.pair_batch.runs, Math.max(...OB.entry(suite, c.pair).batches.map((b) => b.runs)), c.pair);
  }
  for (const { g, name } of views) {
    for (const r of g.more) assert.equal(r.counted, false, name);
  }
});

test('no two rows of a list read the same', () => {
  for (const { g, name } of views) {
    const text = [...g.rows, ...g.more].map((r) =>
      [OB.label(r.pair), r.pairNote, r.pairRuns, OB.label(r.baseline), r.baselineNote].join(' | '),
    );
    assert.equal(new Set(text).size, text.length, `${name}\n${text.join('\n')}`);
  }
});

test('a pair stands in the corner that its numbers name', () => {
  for (const { panel, name } of panels)
    for (const width of [343, 700, 1136]) {
      const { plot, dots, centre } = OB.quadrantLayout(panel, width);
      for (const d of dots) {
        const what = `${name} at ${width}: ${OB.label(d.entry)}`,
          { pair, baseline } = d.c.cost_usd,
          quality =
            panel.height === OB.QUADRANT_HEIGHT.judge ? d.c.judged[0].preference.pair - 0.5 : d.c.resolved_rate.diff;
        assert.equal(Math.sign(Math.round((centre.cy - d.cy) * 1e6)), Math.sign(quality), what);
        // Dots that coincide are moved apart, so only one clear of the centre has to be on its side.
        const x = OB.quadrantLayout({ ...panel, points: [d] }, width);
        assert.equal(Math.sign(x.dots[0].cx - x.centre.cx), Math.sign(pair - baseline), what);
        assert.ok(d.cx - d.r >= plot.left && d.cx + d.r <= plot.right, what);
        assert.ok(d.cy - d.r > plot.top && d.cy + d.r < plot.bottom, what);
      }
    }
});

test('the single model is in the middle, and every quadrant is as large as the others', () => {
  for (const { panel, name } of panels) {
    const { plot, centre } = OB.quadrantLayout(panel, 1000);
    assert.ok(Math.abs(centre.cx - (plot.left + plot.right) / 2) < 1e-6, name);
    assert.ok(Math.abs(centre.cy - (plot.top + plot.bottom) / 2) < 1e-6, name);
  }
});

test('the intervals that always show are whole, and any other is whole up to the frame', () => {
  for (const { panel, name } of panels) {
    const { plot, dots } = OB.quadrantLayout(panel, 1000);
    for (const d of dots) {
      assert.equal(d.bars.length, d.primary ? Number(Boolean(d.xci)) + Number(Boolean(d.yci)) : 0, name);
      for (const [x, y] of d.bars.flat()) {
        // One that is wider than the frame still shows on which side of the centre lines it is.
        if (d.open) assert.ok(x >= plot.left - 1e-6 && x <= plot.right + 1e-6 && y >= plot.top && y <= plot.bottom, name);
      }
    }
  }
});

test('the scales are no wider than the dots and the intervals that always show need', () => {
  for (const { panel, name } of panels) {
    const { plot, dots, centre } = OB.quadrantLayout(panel, 1000),
      seen = dots.flatMap((d) => [[d.cx, d.cy], ...(d.open ? d.bars.flat() : [])]);
    assert.ok(Math.max(...seen.map(([x]) => Math.abs(x - centre.cx))) > (plot.right - plot.left) / 4, name);
    if (panel.height !== OB.QUADRANT_HEIGHT.judge)
      assert.ok(Math.max(...seen.map(([, y]) => Math.abs(y - centre.cy))) > (plot.bottom - plot.top) / 4, name);
    // The two means and the ends are rounded, so the ratio may miss an end by a hair.
    for (const { x, xci } of panel.points)
      if (xci) assert.ok(xci[0] > 0 && xci[0] <= x * 1.001 && x <= xci[1] * 1.001, name);
  }
});

test('an interval crosses a centre line exactly when the record calls the difference unclear', () => {
  for (const { panel, name } of panels)
    for (const p of panel.points) {
      if (p.xci) assert.equal(p.xci[0] > 1 || p.xci[1] < 1, p.c.cost_usd.excludes_zero, name);
      const clear =
        panel.height === OB.QUADRANT_HEIGHT.judge
          ? p.c.judged[0].preference.excludes_half
          : p.c.resolved_rate.excludes_zero;
      if (p.yci) assert.equal(p.yci[0] > panel.height.mid || p.yci[1] < panel.height.mid, clear, name);
    }
});

test('the first view names every pair on a wide screen, and among many only those in the winning corner; on a phone no pair has a name', () => {
  for (const suite of data.suites)
    for (const panel of OB.quadrantPanels(OB.defaultView(suite)))
      for (const width of [288, 343, 560, 700, 1136]) {
        const { dots, unnamed, centre } = OB.quadrantLayout(panel, width),
          what = `${panel.id} at ${width}`,
          named = dots.filter((d) => d.label),
          // A pair that missed tasks stands without a name beside pairs that ran them all.
          full = dots.filter((d) => d.primary || !dots.some((o) => o.primary)),
          due = full.length > OB.QUADRANT_NAMES ? full.filter((d) => OB.quadrantWins(d, panel)) : full;
        assert.ok(centre.label, what);
        assert.equal(
          unnamed,
          full.some((d) => !d.label),
          what,
        );
        for (const d of named) assert.ok(due.includes(d), `${what}: ${d.key}`);
        // The intervals that always show are those of the pairs due a name, on a phone too.
        for (const d of dots) assert.equal(d.open, due.includes(d), `${what}: ${d.key}`);
        if (width > 1000) assert.equal(named.length, due.length, what);
        if (width < 600) assert.equal(named.length, 0, what);
      }
});

test('the judges set the height only where every configuration solved the same share', () => {
  for (const suite of data.suites)
    for (const panel of OB.quadrantPanels(suite))
      assert.equal(panel.height === OB.QUADRANT_HEIGHT.judge, OB.qualityMetric(suite).value === 'judge', suite.id);
  assert.ok(panels.some(({ panel }) => panel.height === OB.QUADRANT_HEIGHT.judge));
});

test('a comparison without a cost or a quality is left out, and one without intervals has no bars', () => {
  const suite = data.suites[0],
    [c] = suite.comparisons.filter((x) => x.baseline && x.better_model !== false);
  const of = (patch) => OB.quadrantPanels({ ...suite, comparisons: [{ ...c, ...patch }] });
  assert.equal(of({}).length, 1);
  assert.equal(of({ cost_usd: { diff: null } }).length, 0);
  assert.equal(of({ resolved_rate: { diff: null } }).length, 0);
  const [panel] = of({
    resolved_rate: { ...c.resolved_rate, ci95: null },
    cost_usd: { ...c.cost_usd, ci95: null, ratio_ci95: null },
  });
  assert.deepEqual(plain(OB.quadrantLayout(panel, 1000).dots[0].bars), []);
});

test('the same percentage is equally far on both sides of the centre, and no tick is below -100%', () => {
  assert.deepEqual([0.5, 0.75, 1, 1.346, 2].map(OB.costChange), ['\u221250%', '\u221225%', '0%', '+35%', '+100%']);
  assert.deepEqual(plain(OB.quadrantCosts(1.25)), [0, 0.5, 1, 1.5, 2]);
  for (const { panel, name } of panels)
    for (const width of [288, 343, 560, 700, 1136]) {
      const { x, xTicks, centre } = OB.quadrantLayout(panel, width),
        what = `${name} at ${width}`;
      assert.ok(Math.abs(x(0.5) + x(1.5) - 2 * centre.cx) < 1e-6, what);
      assert.ok(xTicks.includes(1) && xTicks.length >= 3 && xTicks[0] >= 0, what);
      for (const v of xTicks.filter((t) => t < 1)) assert.ok(xTicks.some((t) => Math.abs(t + v - 2) < 1e-9), what);
      xTicks.forEach((v, i) => {
        if (i) assert.ok(x(v) - x(xTicks[i - 1]) >= 40, `${what}: labels apart`);
      });
    }
});

test('only a partial pair far beyond the others stands at the edge, and it says so', () => {
  let n = 0;
  for (const { panel, name } of panels) {
    const { dots, x } = OB.quadrantLayout(panel, 1000),
      { cost } = OB.quadrantScale(panel);
    for (const d of dots) {
      assert.equal(Boolean(d.beyond), Math.abs(d.x - 1) > cost * 1.0001, name);
      if (d.beyond) {
        n++;
        assert.ok(!d.primary, name);
        assert.equal(dots.filter((o) => o.edge?.includes(d.x) && o.beyond === d.beyond).length, 1, `${name}: its value shows once`);
        assert.ok(Math.abs(d.cx - x(1 + d.beyond * cost)) < 12, name);
      }
    }
  }
  assert.ok(n, 'the data has such a pair');
});

test("the tooltip's costs carry as many decimals as their difference", () => {
  const dollars = (...v) => v.map((x) => '$' + x);
  let c = plain(OB.compareCost({ pair: 0.6934, baseline: 0.6568, diff: 0.0366 }));
  assert.deepEqual([c.pair, c.baseline], dollars('0.693', '0.657'));
  assert.equal(c.diff, OB.fmt.signedUsd(0.0366));
  c = plain(OB.compareCost({ pair: 0.8716, baseline: 0.5219, diff: 0.3497 }));
  assert.deepEqual([c.pair, c.baseline], dollars('0.87', '0.52'));
  assert.equal(OB.compareCost({ pair: 1, baseline: null, diff: null }).baseline, OB.fmt.none);
  const n = (text) => Number(text.replace('\u2212', '-').replace(/[$+]/g, ''));
  for (const { g, name } of views)
    for (const {
      c: { cost_usd: k },
    } of [...g.rows, ...g.more]) {
      const t = OB.compareCost(k),
        unit = 10 ** -t.diff.split('.')[1].length;
      assert.ok(
        Math.abs(n(t.pair) - n(t.baseline) - n(t.diff)) < 1.01 * unit,
        `${name}: ${t.pair} ${t.baseline} ${t.diff}`,
      );
    }
});

test('a difference printed beside its two shares never contradicts them', () => {
  // 1 of 220 runs and 3 of 17 tasks: the same half in the record, one a little more and one a little less.
  assert.equal(OB.compareDiff({ pair: 0.65, baseline: 0.6455, diff: 0.0045 }), '+0.5');
  assert.equal(OB.compareDiff({ pair: 0.6455, baseline: 0.65, diff: -0.0045 }), '\u22120.5');
  assert.equal(OB.compareDiff({ pair: 0.8824, baseline: 0.7059, diff: 0.1765 }), '+17.6');
  assert.equal(OB.compareDiff({ pair: 0.9804, baseline: 0.9673, diff: 0.0131 }), '+1.3');
  assert.equal(OB.compareDiff({ diff: 0 }), '0.0');
  assert.equal(OB.compareDiff({ diff: null }), OB.fmt.none);
  const points = (text) => Number(text.replace('\u2212', '-'));
  for (const { g, name } of views)
    for (const { c } of [...g.rows, ...g.more]) {
      const r = c.resolved_rate,
        printed = (v) => parseFloat(OB.fmt.pct(v));
      if (r.pair == null || r.baseline == null) continue;
      // Each of the three numbers is rounded once, so they can part by one tenth and no more.
      assert.ok(
        Math.abs(points(OB.compareDiff(r)) - (printed(r.pair) - printed(r.baseline))) < 0.11,
        `${name}: ${printed(r.pair)} ${printed(r.baseline)} ${OB.compareDiff(r)}`,
      );
    }
});

test('the default view keeps comparisons only when both configurations are visible', () => {
  for (const suite of data.suites) {
    const view = OB.defaultView(suite);
    const keys = new Set(view.entries.map(OB.key));
    const matches = suite.comparisons.filter((c) => keys.has(c.pair) && (!c.baseline || keys.has(c.baseline)));
    assert.deepEqual([...view.comparisons], matches);
    // The only pairs of the first view that missed tasks are those with an estimated rate, and partial batches of a full row.
    for (const g of OB.compareRows(view))
      for (const r of g.more) assert.ok(OB.isEstimated(r.pair) || r.c.pair_batch, r.c.pair);
  }
});

test('a pair of another program stands in the quadrant only, with its program named', () => {
  let n = 0;
  for (const suite of data.suites) {
    const only = suite.entries.filter((e) => e.compare_only);
    const listed = new Set(
      [...OB.groups(suite).flatMap((g) => g.entries), ...OB.scatterPanels(suite).flatMap((p) => p.points)].map(
        (x) => x.key ?? OB.key(x),
      ),
    );
    for (const e of only) assert.ok(!listed.has(OB.key(e)), `${suite.id} ${e.entry}`);
    for (const p of OB.quadrantPanels(suite).flatMap((x) => x.points))
      if (p.entry.compare_only) {
        n++;
        assert.match(p.note, /Antigravity/);
      }
  }
  assert.equal(n, 3);
});

test('a picked planner names its pairs and dims the others, and no dot moves', () => {
  let picks = 0;
  for (const suite of data.suites.flatMap((x) => [x, OB.defaultView(x)]))
    for (const panel of OB.quadrantPanels(suite)) {
      const planners = OB.quadrantPlanners(panel),
        rest = OB.quadrantLayout(panel, 1136);
      if (panel.points.filter((p) => p.primary).length <= OB.QUADRANT_NAMES) assert.equal(planners.length, 0);
      for (const { name } of planners)
        for (const width of [343, 1136]) {
          picks++;
          const { dots } = OB.quadrantLayout(panel, width, undefined, undefined, name),
            many = dots.filter((d) => !d.dim).length > 12;
          for (const d of dots) {
            const mine = OB.modelName(d.entry.planner.model) === name;
            assert.equal(d.dim, !mine);
            assert.equal(Boolean(d.label), mine && width > 1000 && (d.primary || !many), `${panel.id} at ${width}, ${name}: ${OB.label(d.entry)}`);
          }
          if (width === 1136)
            assert.deepEqual(plain(dots.map((d) => [d.cx, d.cy])), plain(rest.dots.map((d) => [d.cx, d.cy])));
        }
    }
  assert.ok(picks);
});

test('a partial pair is fainter the fewer tasks it shares, and always fainter than a full one', () => {
  for (const { suite, panel, name } of panels)
    for (const p of panel.points) {
      assert.ok(p.share > 0 && p.share <= 1, `${name}: ${OB.label(p.entry)}`);
      // A suite without ranks keeps its rows together, so one void run makes none of them partial.
      if (p.primary && !OB.isUnranked(suite)) assert.equal(p.share, 1, `${name}: ${OB.label(p.entry)}`);
    }
  const fades = [1 / 51, 2 / 17, 12 / 44, 43 / 44].map(OB.quadrantFade);
  assert.deepEqual(plain(fades), plain([...fades].sort((a, b) => a - b)));
  assert.ok(fades[0] > 0.2 && fades.at(-1) < 0.8);
});
