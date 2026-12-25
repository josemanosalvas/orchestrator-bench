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
    OB.quadrantPanels(view).map((panel) => ({ panel, name: `${panel.id}${i ? '' : ', all'}` })),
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
    assert.equal(
      shown.length,
      suite.comparisons.filter((c) => c.baseline && c.better_model !== false).length,
      suite.id,
    );
    assert.equal(new Set(shown).size, shown.length);
    assert.equal(
      new Set(shown.map((c) => `${c.pair} ${c.pair_arm}`)).size,
      shown.length,
      `${suite.id}: one row per pair`,
    );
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

test('the intervals of a full-coverage pair are whole, but for a cost below zero', () => {
  let cut = 0;
  for (const { panel, name } of panels) {
    const { plot, dots } = OB.quadrantLayout(panel, 1000);
    for (const d of dots) {
      assert.equal(d.bars.length, d.primary ? Number(Boolean(d.xci)) + Number(Boolean(d.yci)) : 0, name);
      for (const [x, y] of d.bars.flat()) {
        assert.ok(x >= plot.left - 1e-6 && x <= plot.right + 1e-6 && y >= plot.top && y <= plot.bottom, name);
        if (x === plot.left) {
          assert.ok(d.xci[0] <= 0, name);
          cut++;
        }
      }
    }
  }
  assert.ok(cut, 'the data has such an interval');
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

test('the first view names every pair on a wide screen, and among many only those in the winning corner; on a phone several pairs stand without names', () => {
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
        if (width > 1000) assert.equal(named.length, due.length, what);
        if (width < 600 && due.length > 1) assert.equal(named.length, 0, what);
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
    cost_usd: { ...c.cost_usd, ci95: null },
  });
  assert.deepEqual(plain(OB.quadrantLayout(panel, 1000).dots[0].bars), []);
});

test('half and double the cost are equally far from the centre, and ticks are round percentages', () => {
  assert.deepEqual([0.5, 0.75, 1, 1.346, 2].map(OB.costChange), ['\u221250%', '\u221225%', '0%', '+35%', '+100%']);
  assert.deepEqual(plain(OB.quadrantCosts(2)), [0.5, 0.75, 1, 1.5, 2]);
  for (const ratio of [1.25, 1.5, 2, 3, 4, 10, 100]) {
    const ticks = OB.quadrantCosts(ratio);
    assert.ok(ticks.includes(1) && ticks.length >= 3 && ticks[0] >= 0.999 / ratio && ticks.at(-1) <= ratio * 1.001);
  }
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

test('the default view keeps comparisons only when both configurations are visible, or the baseline is a pilot row with a fuller one', () => {
  let unlisted = 0;
  for (const suite of data.suites) {
    const view = OB.defaultView(suite);
    const keys = new Set(view.entries.map(OB.key));
    const pilots = new Set(suite.entries.filter((e) => e.pilot).map(OB.key));
    const matches = suite.comparisons.filter(
      (c) => keys.has(c.pair) && (!c.baseline || keys.has(c.baseline) || pilots.has(c.baseline)),
    );
    assert.deepEqual([...view.comparisons], matches);
    for (const c of matches.filter((c) => c.baseline && !keys.has(c.baseline))) {
      unlisted++;
      const { model, thinking } = OB.entry(view, c.baseline).planner;
      const same = (e) => !e.executor && !e.pilot && e.planner.model === model && e.planner.thinking === thinking;
      assert.ok(view.entries.some(same), c.baseline);
    }
    // The only pairs of the first view that missed tasks are those with an estimated rate, and partial batches of a full row.
    for (const g of OB.compareRows(view))
      for (const r of g.more) assert.ok(OB.isEstimated(r.pair) || r.c.pair_batch, r.c.pair);
  }
  assert.ok(unlisted);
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
  assert.equal(n, 2);
});
