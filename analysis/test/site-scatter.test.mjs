// Quality vs cost (analysis/site/parts/scatter.js): what is plotted, the axes and the placing of labels, for every suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const WIDTHS = [1040, 700, 500, 358];
const panels = data.suites.flatMap((suite) => OB.scatterPanels(suite).map((panel) => ({ suite, panel })));
const layouts = panels.flatMap(({ suite, panel }) =>
  WIDTHS.map((width) => ({
    name: `${panel.id} at ${width}`,
    suite,
    panel,
    width,
    lay: OB.scatterLayout(panel, width, undefined, width < 700 ? 44 : 58),
  })),
);
/** The panels as the page opens, before "Show all" adds the partial rows, at full width. */
const firstView = data.suites
  .flatMap((suite) => OB.scatterPanels(OB.defaultView(suite)))
  .map((panel) => ({ name: `${panel.id} at first`, panel, width: 1040, lay: OB.scatterLayout(panel, 1040) }));
const dist = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('a panel plots every configuration of its task set that has a cost and a quality value', () => {
  for (const { suite, panel } of panels) {
    const group = OB.groups(suite).find((g) => g.id === panel.id);
    assert.equal(panel.metric.value, OB.qualityMetric(suite).value);
    assert.equal(
      panel.points.length,
      group.entries.filter((e) => e.cost_per_task_usd > 0 && panel.metric.of(e) != null).length,
    );
    for (const p of panel.points) {
      assert.deepEqual([p.x, p.y], [p.entry.cost_per_task_usd, panel.metric.of(p.entry)]);
      assert.equal(p.primary, OB.isPrimary(suite, p.entry));
    }
  }
});

test('a panel of judge scores plots one judging unit, and names it where a row was judged in another', () => {
  let named = 0;
  // The Pi rows of a task set share one unit, so one row of a copy takes another.
  const mixed = plain(data.suites.find((s) => s.id === 'long'));
  mixed.entries.find((e) => e.ranked && e.judged_score).judged_score = null;
  const all = [...panels, ...OB.scatterPanels(mixed).map((panel) => ({ suite: mixed, panel }))];
  for (const { suite, panel } of all.filter((p) => p.panel.metric.value === 'judge')) {
    const group = OB.groups(suite).find((g) => g.id === panel.id);
    assert.deepEqual([...new Set(panel.points.map((p) => p.entry.judged_score.unit))], [group.judgedUnit]);
    const other = group.entries.some((e) => e.judged && !e.judged_score);
    assert.equal(panel.unit, other ? OB.unitName(group.judgedUnit) : '', panel.id);
    named += other;
  }
  assert.ok(named);
});

test('a task set with fewer than two points has no panel', () => {
  for (const suite of data.suites) {
    const shown = new Set(OB.scatterPanels(suite).map((p) => p.id));
    for (const g of OB.groups(suite)) if (g.entries.length < 2) assert.ok(!shown.has(g.id), g.id);
  }
  const suite = data.suites.find((s) => OB.scatterPanels(s).length);
  assert.equal(OB.scatterPanels({ ...suite, comparisons: [], entries: suite.entries.slice(0, 1) }).length, 0);
  assert.equal(
    OB.scatterPanels({ ...suite, entries: suite.entries.map((e) => ({ ...e, cost_per_task_usd: null })) }).length,
    0,
  );
});

/** The lines a suite's comparisons ask for: one for a pair and its baseline, however many batches they compare. */
const wanted = (suite, keys) =>
  [
    ...new Set(
      OB.comparisons(suite)
        .filter((c) => keys.has(OB.key(c.pair)) && keys.has(OB.key(c.baseline)))
        .map((c) => `${OB.key(c.baseline)} ${OB.key(c.pair)}`),
    ),
  ].sort();

test('every line joins two plotted points, a single model to a pair, and no comparison is lost', () => {
  for (const suite of data.suites) {
    const shown = OB.scatterPanels(suite),
      keys = new Set(shown.flatMap((p) => p.points.map((x) => x.key)));
    for (const p of shown)
      for (const l of p.links) {
        const from = p.points.find((x) => x.key === l.from),
          to = p.points.find((x) => x.key === l.to);
        assert.ok(from && to, `${p.id}: ${l.from} to ${l.to}`);
        assert.deepEqual([from.pair, to.pair], [false, true]);
      }
    assert.deepEqual(
      shown.flatMap((p) => p.links.map((l) => `${l.from} ${l.to}`)).sort(),
      wanted(suite, keys),
      suite.id,
    );
  }
});

test('a comparison that uses one batch of a pooled single model still has its row and its line', () => {
  let checked = 0;
  for (const suite of data.suites)
    for (const c of suite.comparisons.filter((x) => x.baseline_batch)) {
      const { pair, baseline } = OB.comparisons(suite).find((r) => r.c === c);
      assert.ok(
        pair && baseline.batches.some((b) => b.arm === c.baseline_batch.arm && b.runs === c.baseline_batch.runs),
        c.pair,
      );
      assert.ok(
        OB.scatterPanels(suite).some((p) => p.links.some((l) => l.from === c.baseline && l.to === c.pair)),
        c.pair,
      );
      checked++;
    }
  assert.ok(checked);
});

test('every point lies inside the plot, where its values put it', () => {
  for (const { name, lay } of layouts) {
    for (const d of lay.dots) {
      assert.ok(
        d.cx - d.r >= lay.plot.left &&
          d.cx + d.r <= lay.plot.right &&
          d.cy >= lay.plot.top + d.r &&
          d.cy <= lay.plot.bottom,
        `${name}: ${d.key}`,
      );
      // Ten tied results can occupy just 17px on a phone. Allow only the extra displacement
      // required to give each point its minimum 4.6px spacing, shared equally at both ends.
      const tied = lay.dots
        .filter((o) => o.y === d.y)
        .map((o) => lay.x(o.x))
        .sort((a, b) => a - b);
      const limit = Math.max(
        10,
        ...tied.flatMap((x, i) => tied.slice(i + 1).map((end, j) => (4.6 * (j + 1) - (end - x)) / 2 + 1e-8)),
      );
      assert.ok(Math.abs(d.cx - lay.x(d.x)) <= limit && d.cy === lay.y(d.y), `${name}: ${d.key} moved`);
    }
  }
});

test('no two points hide each other, even with the same values', () => {
  const apart = (lay) =>
    lay.dots.every((a, i) => lay.dots.slice(i + 1).every((b) => Math.hypot(a.cx - b.cx, a.cy - b.cy) > 4.5));
  for (const { name, lay } of layouts) assert.ok(apart(lay), name);
  const { panel } = panels[0],
    [p] = panel.points;
  assert.ok(
    apart(OB.scatterLayout({ ...panel, links: [], points: ['a', 'b', 'c'].map((key) => ({ ...p, key })) }, 1040)),
  );
});

test("axis ticks are inside their scales, and the quality axis covers the data without passing the metric's end", () => {
  for (const { name, panel, lay } of layouts) {
    const [lo, hi] = lay.y.domain,
      ys = panel.points.map((p) => p.y);
    assert.ok(
      lo >= 0 && hi <= panel.metric.max && lo <= Math.min(...ys) && hi >= Math.max(...ys),
      `${name}: ${lo} to ${hi}`,
    );
    assert.ok(lay.yTicks.length >= 3 && lay.yTicks.length <= 8, `${name}: ${lay.yTicks}`);
    for (const t of lay.yTicks) assert.ok(t >= lo - 1e-9 && t <= hi + 1e-9, name);
    assert.ok(lay.xTicks.length >= 2 && lay.xTicks.length <= 8, `${name}: ${lay.xTicks}`);
    for (const [i, t] of lay.xTicks.entries()) {
      assert.ok(lay.x(t) >= lay.plot.left && lay.x(t) <= lay.plot.right, name);
      if (i) assert.ok(lay.x(t) - lay.x(lay.xTicks[i - 1]) > 34, `${name}: ${lay.xTicks} too close`);
    }
  }
  assert.deepEqual(plain(OB.qualityAxis([1, 1, 1], 1).domain), [0.98, 1]);
  assert.deepEqual(plain(OB.qualityAxis([0, 0], 1).domain), [0, 0.02]);
});

test('no placed label overlaps another label or a dot, or leaves the plot', () => {
  for (const { name, lay } of layouts) {
    const placed = lay.dots.filter((d) => d.label);
    for (const [i, d] of placed.entries()) {
      const b = d.label;
      assert.ok(
        b.x >= lay.plot.left && b.x + b.w <= lay.plot.right && b.y >= lay.plot.top && b.y + b.h <= lay.plot.bottom,
        `${name}: ${d.key} outside`,
      );
      for (const o of placed.slice(i + 1))
        assert.ok(!overlap(b, o.label), `${name}: ${OB.label(d.entry)} over ${OB.label(o.entry)}`);
      for (const o of lay.dots)
        assert.ok(
          !overlap(b, { x: o.cx - o.r, y: o.cy - o.r, w: 2 * o.r, h: 2 * o.r }),
          `${name}: ${OB.label(d.entry)} over a dot`,
        );
    }
  }
});

test('the layout of every suite draws one line for each pair and baseline that are plotted', () => {
  let drawn = 0;
  for (const suite of data.suites)
    for (const width of [1040, 700, 358]) {
      const lays = OB.scatterPanels(suite).map((panel) => OB.scatterLayout(panel, width)),
        keys = new Set(lays.flatMap((l) => l.dots.map((d) => d.key)));
      const expected = wanted(suite, keys);
      assert.deepEqual(
        lays.flatMap((l) => plain(l.lines).map((x) => `${x.from} ${x.to}`)).sort(),
        expected,
        `${suite.id} at ${width}`,
      );
      for (const l of lays.flatMap((x) => x.lines))
        assert.ok(
          l.path.length >= 2 && l.path.flat().every(Number.isFinite),
          `${suite.id} at ${width}: ${l.from} to ${l.to}`,
        );
      drawn += expected.length;
    }
  assert.ok(drawn > 0);
});

test('a line with no route inside the frame still runs, straight', () => {
  const plot = { left: 0, right: 400, top: 0, bottom: 100 },
    dot = (cx, cy, pair) => ({ cx, cy, r: pair ? 7 : 5, pair, primary: true });
  for (const cy of [0, 100]) {
    const a = dot(40, cy, false),
      b = dot(360, cy, true),
      l = OB.scatterRoute(a, b, [a, b], plot);
    assert.deepEqual(
      [l.kind, l.path.map((p) => p.map((v) => Math.round(v) + 0).join()).join(' ')],
      ['arrow', `46,${cy} 351,${cy}`],
    );
  }
});

test('a first-view line joins two first-view rows, and every mark can be tapped on a phone', () => {
  for (const { name, panel, lay, width } of layouts) {
    const primary = new Set(panel.points.filter((p) => p.primary).map((p) => p.key));
    for (const l of lay.lines) {
      const both = primary.has(l.from) && primary.has(l.to);
      if (primary.size <= 16 || !both) assert.equal(l.first, both, `${name}: ${l.from} to ${l.to}`);
      if (both) assert.ok(l.strong, name);
    }
    if (primary.size > 16)
      assert.ok(
        lay.lines.some((l) => l.first),
        name,
      );
    if (width === 358) for (const d of lay.dots) assert.ok(d.area.length >= 3, `${name}: ${d.key} cannot be tapped`);
  }
});

test('every comparison has a visible line, whatever the distance between its marks', () => {
  for (const { name, panel, lay } of layouts) {
    assert.equal(lay.lines.length, panel.links.length, name);
    for (const l of lay.lines) {
      const [from, to] = [l.from, l.to].map((k) => lay.dots.find((d) => d.key === k)),
        length = l.path.slice(1).reduce((n, p, i) => n + dist(p, l.path[i]), 0);
      assert.ok(length >= (l.kind === 'bridge' ? 3.99 : 6), `${name}: ${l.from} to ${l.to} is ${length}px`);
      // Only a bridge is drawn over the marks; the others stop outside them.
      if (l.kind === 'bridge') continue;
      assert.ok(
        dist(l.path[0], [from.cx, from.cy]) >= from.r && l.path.every((p) => dist(p, [to.cx, to.cy]) >= to.r),
        `${name}: ${l.from} to ${l.to} under its marks`,
      );
    }
  }
  const dot = (cx, pair) => ({ cx, cy: 50, r: pair ? 7 : 5, pair, primary: true });
  const plot = { left: 0, right: 400, top: 0, bottom: 100 },
    kind = (d) => {
      const a = dot(50, false),
        b = dot(50 + d, true);
      return OB.scatterRoute(a, b, [a, b], plot).kind;
    };
  assert.deepEqual([5, 14, 23, 200].map(kind), ['bridge', 'bridge', 'plain', 'arrow']);
});

test('a line does not pass under a third mark', () => {
  for (const { name, width, lay } of [...layouts, ...firstView])
    for (const l of lay.lines) {
      // "Show all" is too crowded for a way round every mark: there only the lines of ranked pairs have to find one, and
      // none on a phone.
      if (l.kind === 'bridge' || !l.strong || (width < 700 && lay.dots.length > 40)) continue;
      // A mark that nearly touches one of the line's ends leaves no way round it.
      const [from, to] = [l.from, l.to].map((key) => lay.dots.find((d) => d.key === key));
      const against = (d) => [from, to].some((e) => dist([d.cx, d.cy], [e.cx, e.cy]) < d.r + e.r + 6);
      const covered = OB.scatterCovered(
        l.path,
        lay.dots.filter((d) => d !== from && d !== to && d.primary && !against(d)),
      );
      assert.deepEqual(plain(covered.map((d) => d.key)), [], `${name}: ${l.from} to ${l.to}`);
    }
});

test('the centre of a mark picks its own row, and pointer areas do not overlap', () => {
  // Called for every mark at every grid point, so it is a plain loop over indices.
  const inside = (point, shape) => {
    const x = point[0],
      y = point[1];
    let odd = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const a = shape[j],
        b = shape[i];
      if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) odd = !odd;
    }
    return odd;
  };
  for (const { name, lay } of layouts)
    for (let x = lay.plot.left; x < lay.plot.right; x += 7)
      for (let y = lay.plot.top; y < lay.plot.bottom; y += 7) {
        const picked = lay.dots.filter((d) => inside([x + 0.123, y + 0.377], d.area));
        if (!picked.length) continue;
        const nearest = Math.min(...lay.dots.map((d) => dist([x + 0.123, y + 0.377], [d.cx, d.cy])));
        assert.ok(
          picked.length === 1 && dist([x + 0.123, y + 0.377], [picked[0].cx, picked[0].cy]) <= nearest + 1e-6,
          `${name}: ${x}, ${y}`,
        );
      }
  for (const { name, lay } of layouts)
    for (const d of lay.dots)
      assert.deepEqual(
        lay.dots.filter((o) => inside([d.cx, d.cy], o.area)).map((o) => o.key),
        [d.key],
        name,
      );
});

test('no line of the first view crosses a label of the first view', () => {
  for (const { name, lay } of layouts)
    for (const l of lay.lines.filter((x) => x.first))
      for (const d of lay.dots.filter((x) => x.primary && x.label)) {
        const b = d.label;
        for (const [i, p] of l.path.entries())
          if (i)
            for (let k = 0; k <= 1; k += 0.01) {
              const q = l.path[i - 1],
                x = q[0] + (p[0] - q[0]) * k,
                y = q[1] + (p[1] - q[1]) * k;
              assert.ok(
                !(x > b.x && x < b.x + b.w && y > b.y + 1 && y < b.y + b.h - 1),
                `${name}: ${l.from} to ${l.to} through ${OB.label(d.entry)}`,
              );
            }
      }
});

test('the keyboard visits the full-coverage rows best first, then the partial ones', () => {
  for (const { panel } of panels) {
    const at = new Map(panel.points.map((p) => [p.key, p])),
      full = plain(OB.scatterTour(panel)),
      first = panel.points.filter((p) => p.primary);
    assert.equal(full.length, panel.points.length);
    assert.ok(full.slice(0, first.length).every((k) => at.get(k).primary));
    assert.equal(at.get(full[0]).y, Math.max(...(first.length ? first : panel.points).map((p) => p.y)));
  }
});

test('a label is nearest to its own dot or has a leader, which crosses no other mark or label', () => {
  const gap = (b, d) =>
    Math.hypot(Math.max(b.x - d.cx, 0, d.cx - b.x - b.w), Math.max(b.y - d.cy, 0, d.cy - b.y - b.h));
  for (const { name, lay } of layouts)
    for (const d of lay.dots.filter((x) => x.label)) {
      const own = gap(d.label, d),
        others = lay.dots.filter((o) => o !== d),
        who = `${name}: ${OB.label(d.entry)}`;
      if (!d.label.leader) {
        for (const o of others) assert.ok(gap(d.label, o) > own, `${who} reads as ${OB.label(o.entry)}`);
        continue;
      }
      const [a, b] = d.label.leader;
      assert.ok(dist(a, b) >= 5, `${who} has a leader of ${dist(a, b)}px`);
      for (let k = 0; k <= 1; k += 0.05) {
        const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
        for (const o of others) {
          assert.ok(dist(p, [o.cx, o.cy]) > o.r, `${who} has a leader over ${OB.label(o.entry)}`);
          if (o.label) assert.ok(gap(o.label, { cx: p[0], cy: p[1] }) > 0, `${who} has a leader over a label`);
        }
      }
    }
});

test('every plotted provider has a labelled point', () => {
  for (const { name, width, panel, lay } of layouts)
    if (width >= 700)
      for (const id of OB.scatterProviders(panel.points))
        assert.ok(
          lay.dots.some((d) => (d.provider === id || d.dot === id) && d.label),
          `${name}: ${id}`,
        );
});

test('at full width every row of the first view is labelled', () => {
  for (const { name, lay } of firstView) for (const d of lay.dots) assert.ok(d.label, `${name}: ${OB.label(d.entry)}`);
});

test('the best row has its label at every phone width, with the partial rows and without them', () => {
  for (const suite of data.suites)
    for (const view of [suite, OB.defaultView(suite)])
      for (const panel of OB.scatterPanels(view))
        for (const width of [328, 343, 358, 380, 398]) {
          const lay = OB.scatterLayout(panel, width, undefined, 44),
            best = OB.scatterTour(panel)[0];
          assert.ok(lay.dots.find((d) => d.key === best).label, `${panel.id} at ${width}`);
        }
});

test('the chart uses the same configuration selection as the leaderboard', () => {
  for (const suite of data.suites) {
    const view = OB.defaultView(suite);
    const metric = OB.qualityMetric(view);
    for (const panel of OB.scatterPanels(view)) {
      const visible = view.entries.filter(
        (e) => e.task_set === panel.id && e.cost_per_task_usd > 0 && metric.of(e) != null,
      );
      assert.deepEqual(new Set(panel.points.map((x) => x.key)), new Set(visible.map(OB.key)), panel.id);
    }
  }
});

test('at full width no leader of a full-coverage row crosses a line between two of them as the page opens', () => {
  const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])),
    cross = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
  // The exception is a dot that another such line passes right over: its name has no way out that crosses none.
  const over = (d, l) =>
    l.from !== d.key && l.to !== d.key && l.path.some((p) => Math.hypot(p[0] - d.cx, p[1] - d.cy) < d.r + 6);
  for (const panel of OB.scatterPanels(OB.defaultView(data.suites[0]))) {
    const lay = OB.scatterLayout(panel, 1040),
      first = lay.lines.filter((x) => x.first);
    for (const d of lay.dots.filter((x) => x.primary && x.label?.leader && !first.some((l) => over(x, l))))
      for (const l of first)
        for (const [i, p] of l.path.entries())
          if (i) assert.ok(!cross(...d.label.leader, l.path[i - 1], p), OB.label(d.entry));
  }
});

test('a point with an assumed price says so', () => {
  // No Pi row has an assumed price, so one row of a copy gets one.
  const suite = plain(data.suites[0]);
  suite.entries[0].price_assumed = true;
  const points = [...panels.map((p) => p.panel), ...OB.scatterPanels(suite)].flatMap((panel) => panel.points);
  for (const p of points) assert.equal(p.assumed, p.entry.price_assumed === true, p.key);
  assert.ok(points.some((p) => p.assumed));
});

test('a label shows every model with its logo, its effort and its note, on one line or stacked', () => {
  const measure = (text) => text.length * 7;
  for (const { panel } of panels)
    for (const p of panel.points)
      for (const stacked of [false, true]) {
        const label = OB.scatterLabel(p, stacked, measure),
          runs = label.lines.flat(),
          roles = OB.roles(p.entry);
        assert.deepEqual(plain(runs.filter((r) => r.mark).map((r) => r.mark)), plain(roles.map((r) => r.provider)));
        assert.deepEqual(
          plain(runs.filter((r) => ['name', 'quiet'].includes(r.kind)).map((r) => [r.text, r.provider])),
          plain(roles.map((r) => [r.model, r.provider])),
        );
        const text = runs.map((r) => r.text ?? '').join(' ');
        for (const r of roles) assert.ok(text.includes(r.model) && text.includes(r.effort), text);
        assert.ok(text.includes(p.note));
        assert.equal(label.lines.length, stacked ? roles.length + (p.note ? 1 : 0) : 1);
        for (const line of label.lines)
          for (const [i, r] of line.entries())
            if (i) assert.ok(r.dx > line[i - 1].dx + (line[i - 1].text ? measure(line[i - 1].text) - 1e-9 : 0));
      }
});

test("the legend names only the providers whose colours are plotted, an executor's too", () => {
  for (const { panel } of panels)
    assert.deepEqual(
      new Set(plain(OB.scatterProviders(panel.points))),
      new Set(
        panel.points.flatMap((p) =>
          OB.roles(p.entry)
            .filter((r) => r.part !== 'scout')
            .map((r) => r.provider),
        ),
      ),
    );
  const { panel } = panels.find((p) => OB.scatterExample(p.panel.points)),
    pair = OB.scatterExample(panel.points);
  assert.deepEqual(new Set(plain(OB.scatterProviders([pair]))), new Set([pair.provider, pair.dot]));
  assert.ok(
    OB.scatterLayout(
      { ...panel, links: [], points: [pair, { ...pair, key: 'other', y: pair.y / 2 }] },
      1040,
    ).dots.every((d) => d.label),
  );
});

test("a point has its planner's colour outside and its executor's inside, and the legend shows a pair with two colours", () => {
  for (const { panel } of panels) {
    for (const p of panel.points)
      assert.deepEqual(
        [p.provider, p.dot],
        [OB.provider(p.entry.planner), OB.provider(p.pair ? p.entry.executor : p.entry.planner)],
      );
    const mixed = panel.points.filter((p) => p.provider !== p.dot),
      shown = OB.scatterExample(panel.points);
    assert.equal(Boolean(shown), mixed.length > 0);
    if (shown) assert.ok(mixed.includes(shown) && (shown.primary || !mixed.some((p) => p.primary)));
  }
});

test('line clearance includes bends and the wider arrowhead but excludes marks just outside them', () => {
  const path = [
    [0, 0],
    [20, 0],
    [20, 30],
  ];
  const near = [
    [10, -3.9],
    [23, 0],
    [20, 36.9],
  ];
  const far = [
    [10, -4],
    [24, 2],
    [20, 37],
    [12, 12],
    [-20, -20],
  ];
  const dots = [...near, ...far].map(([cx, cy]) => ({ cx, cy, r: 2 }));
  assert.deepEqual(plain(OB.scatterCovered(path, dots)), dots.slice(0, near.length));
});
