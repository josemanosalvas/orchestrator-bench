// The "Pair vs single" section (analysis/site/parts/compare.js): its rows, its
// scales and where each mark stands, checked against the page's data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const ROLES = ['planner', 'executor'];
const axis = (id) => OB.COMPARE_AXES.find((a) => a.id === id);
const views = data.suites.flatMap((suite) =>
  ROLES.flatMap((vs) => OB.compareRows(suite, vs).map((g) => ({ suite, vs, g, name: `${suite.id} ${vs} ${g.id}` }))),
);

test('every comparison with a baseline is one row, in the task set of its pair, ranked pairs first', () => {
  for (const suite of data.suites)
    for (const vs of ROLES) {
      const shown = OB.compareRows(suite, vs).flatMap((g) =>
        [...g.rows, ...g.more].map((r) => {
          assert.equal(r.pair.task_set, g.id);
          assert.equal(r.baseline.task_set, g.id);
          return r.c;
        }),
      );
      assert.equal(
        shown.length,
        suite.comparisons.filter((c) => c.baseline && c.baseline_role === `${vs} alone`).length,
        `${suite.id} ${vs}`,
      );
      assert.equal(new Set(shown).size, shown.length);
    }
  for (const { g, name } of views) {
    for (const r of g.more) assert.equal(r.counted, false, name);
  }
});

test('a suite offers only the baselines it has comparisons with', () => {
  for (const s of data.suites)
    assert.deepEqual(
      plain(OB.compareRoles(s).map((r) => r.value)),
      ROLES.filter((vs) => s.comparisons.some((c) => c.baseline && c.baseline_role === `${vs} alone`)),
      s.id,
    );
  assert.ok(
    data.suites.some((s) => OB.compareRoles(s).length === 1),
    'a suite has one role only',
  );
});

test('no two rows of a list read the same', () => {
  for (const { g, name } of views) {
    const text = [...g.rows, ...g.more].map((r) =>
      [OB.label(r.pair), r.pairNote, r.pairRuns, OB.label(r.baseline), r.baselineNote, r.baselineRuns].join(' | '),
    );
    assert.equal(new Set(text).size, text.length, `${name}\n${text.join('\n')}`);
  }
});

test('every mark lies on its axis: whole in the first view, cut at the edge in a partial row that runs past it', () => {
  for (const { suite, g, name } of views)
    for (const a of OB.compareAxes(suite)) {
      const domain = OB.compareScale(a, g),
        [lo, hi] = domain;
      assert.ok(Math.abs((lo + hi) / 2 - a.mid) < 1e-12 && hi > lo, `${name} ${a.id}`);
      for (const r of [...g.rows, ...g.more]) {
        const m = a.of(r.c);
        if (!m) continue;
        const k = OB.compareMark(m, domain),
          at = [k.x, k.from, k.to].filter((v) => v !== null),
          what = `${name} ${a.id}: ${OB.label(r.pair)}`;
        for (const v of at) assert.ok(Number.isFinite(v) && v >= -1e-9 && v <= 1 + 1e-9, `${what} ${v}`);
        if (k.from !== null)
          assert.ok(k.from <= k.x + 1e-9 && k.x <= k.to + 1e-9, `${what}: the interval holds its estimate`);
        assert.equal(
          Math.sign(Math.round((k.x - 0.5) * 1e9)),
          Math.sign(m.est - a.mid),
          `${what}: the side of the middle`,
        );
        assert.equal(k.off, m.est < lo ? -1 : m.est > hi ? 1 : 0, what);
        if (!r.partial)
          assert.deepEqual(plain([k.off, k.open]), [0, [false, false]], `${what}: a first-view row is never cut`);
      }
    }
});

test('an interval past the axis has an open end, and an estimate past it stands at the edge', () => {
  const of = (est, ci) => plain(OB.compareMark({ est, ci, sure: true }, [-1, 1]));
  assert.deepEqual(of(0, [-0.5, 3]), { x: 0.5, from: 0.25, to: 1, open: [false, true], off: 0, filled: true });
  assert.deepEqual(of(0, [-2, 3]), { x: 0.5, from: 0, to: 1, open: [true, true], off: 0, filled: true });
  assert.deepEqual(of(-2, [-3, 0]), { x: 0, from: 0, to: 0.5, open: [true, false], off: -1, filled: true });
  assert.deepEqual(of(2, [1.5, 3]), { x: 1, from: null, to: null, open: [false, false], off: 1, filled: true });
  assert.deepEqual(of(2, null), { x: 1, from: null, to: null, open: [false, false], off: 1, filled: true });
  assert.ok(
    views.some(({ suite, g }) =>
      OB.compareAxes(suite).some((a) =>
        g.more.some((r) => {
          const m = a.of(r.c);
          return m && OB.compareMark(m, OB.compareScale(a, g)).off;
        }),
      ),
    ),
    'the data has such a row',
  );
});

test('a mark is filled exactly when its interval excludes no difference', () => {
  for (const { g, name } of views)
    for (const r of [...g.rows, ...g.more])
      for (const a of OB.COMPARE_AXES) {
        const m = a.of(r.c);
        if (!m) continue;
        const record =
          a.id === 'judged'
            ? r.c.judged[0].preference.excludes_half
            : r.c[a.id === 'cost' ? 'cost_usd' : 'resolved_rate'].excludes_zero;
        const { filled } = OB.compareMark(m, OB.compareDomain(a, [r]));
        assert.equal(filled, record === true, `${name} ${a.id}`);
        if (m.ci) assert.equal(filled, m.ci[0] > a.mid || m.ci[1] < a.mid, `${name} ${a.id} ${m.ci}`);
        else assert.equal(filled, false, `${name} ${a.id}: no interval, no claim`);
      }
});

test('the filled marks of the counted rows add up to data.summary', () => {
  for (const vs of ROLES) {
    const s = data.summary[`${vs}_alone`];
    const counted = views
      .filter((v) => v.vs === vs)
      .flatMap((v) => [...v.g.rows, ...v.g.more])
      .filter((r) => r.counted);
    const count = (id, side) =>
      counted.map((r) => axis(id).of(r.c)).filter((m) => m?.sure && Math.sign(m.est - axis(id).mid) === side).length;
    assert.equal(counted.length, s.comparisons);
    assert.deepEqual([count('resolved', 1), count('resolved', -1)], [s.resolved.higher, s.resolved.lower], vs);
    assert.deepEqual(
      [count('judged', 1), count('judged', -1)],
      [s.judged.pair_preferred, s.judged.single_preferred],
      vs,
    );
    assert.deepEqual(
      [count('cost', 1), count('cost', -1)],
      [s.cost.higher_excluding_zero, s.cost.lower_excluding_zero],
      vs,
    );
  }
});

test('a missing measure or interval draws nothing instead of NaN', () => {
  const bare = {
    resolved_rate: { diff: 0, ci95: null, excludes_zero: null },
    cost_usd: { diff: null, ci95: null },
    judged: [],
  };
  assert.equal(axis('judged').of(bare), null);
  assert.equal(axis('cost').of(bare), null);
  const domain = OB.compareDomain(axis('resolved'), [{ c: bare }]);
  assert.deepEqual(plain(OB.compareMark(axis('resolved').of(bare), domain)), {
    x: 0.5,
    from: null,
    to: null,
    open: [false, false],
    off: 0,
    filled: false,
  });
  assert.deepEqual(plain(OB.compareMark({ est: 0, ci: [0, 0], sure: false }, domain)), {
    x: 0.5,
    from: null,
    to: null,
    open: [false, false],
    off: 0,
    filled: false,
  });
});

test('a partial pair stands after the full ones and leaves every scale alone', () => {
  for (const { suite, g, name } of views) {
    for (const r of [...g.rows, ...g.more]) assert.equal(r.partial, !OB.isPrimary(suite, r.pair), name);
    assert.ok(g.rows.every((r) => !r.partial) && g.more.every((r) => r.partial), name);
    for (const a of OB.compareAxes(suite))
      if (g.rows.some((r) => a.of(r.c))) {
        const [, end] = OB.compareScale(a, g),
          [, own] = OB.compareDomain(a, g.rows);
        assert.ok(end === own || end === OB.roundUp(own * 1.01), `${name} ${a.id}: at most one step longer`);
        if (end !== own)
          assert.ok(
            g.more.some((r) => {
              const m = a.of(r.c),
                k = m && OB.compareMark(m, [-own, own]);
              return k && !k.off && k.open.some(Boolean) && Math.abs(k.x - 0.5) > 0.45;
            }),
            `${name} ${a.id}: only for a dot on its own arrow`,
          );
      }
  }
  // Only where the first view has nothing to set a scale with do the partial rows set it.
  const row = (diff) => ({ c: { resolved_rate: { diff, ci95: null } } });
  assert.deepEqual(plain(OB.compareScale(axis('resolved'), { rows: [], more: [row(0.3)] })), [-0.3, 0.3]);
  assert.deepEqual(plain(OB.compareScale(axis('resolved'), { rows: [row(0.1)], more: [row(0.3)] })), [-0.1, 0.1]);
});

test('no dot stands on the arrow that ends its interval', () => {
  const row = (diff, ci95) => ({ c: { cost_usd: { diff, ci95 } } }),
    scale = (more) => plain(OB.compareScale(axis('cost'), { rows: [row(0.1, [0, 0.2])], more: [more] }));
  assert.deepEqual(scale(row(0.199, [0.1, 0.4])), [-0.25, 0.25]);
  assert.deepEqual(scale(row(-0.199, [-0.4, -0.1])), [-0.25, 0.25]);
  assert.deepEqual(
    [row(0.199, [0.1, 0.2]), row(0.15, [0.1, 0.4]), row(0.3, [0.1, 0.4]), row(0.199, null)].map(scale),
    Array(4).fill([-0.2, 0.2]),
    'a closed interval, room for both, an estimate past the axis, no interval',
  );
  assert.deepEqual(
    plain(
      OB.compareScale(axis('cost'), {
        rows: [row(0.1, [0, 0.2])],
        more: [row(0.199, [0.1, 0.4]), row(0.24, [0.1, 0.4])],
      }),
    ),
    [-0.2, 0.2],
    'a longer axis would only put another dot on its arrow',
  );
  // Crowded partial rows can leave a dot on its arrow at both ends the axis may take: then it takes the one with fewer.
  for (const { suite, g, name } of views)
    for (const a of OB.compareAxes(suite)) {
      const stuck = (domain) =>
        [...g.rows, ...g.more].filter((r) => {
          const m = a.of(r.c),
            k = m && OB.compareMark(m, domain);
          return k && !k.off && k.open.some(Boolean) && !(k.x > 0.05 && k.x < 0.95);
        });
      const on = stuck(OB.compareScale(a, g)),
        [, own] = OB.compareDomain(a, g.rows);
      assert.ok(
        on.every((r) => r.partial),
        `${name} ${a.id}`,
      );
      if (on.length)
        for (const end of [own, OB.roundUp(own * 1.01)])
          assert.ok(
            stuck([-end, end]).length >= on.length,
            `${name} ${a.id}: ${on.map((r) => OB.label(r.pair))}, fewer with ${end}`,
          );
    }
});

test('every dot has one size, and the caps of a short interval stand clear of it', () => {
  const css = readFileSync(new URL('../site/parts/compare.css', import.meta.url), 'utf8');
  const sizes = [...css.matchAll(/\.cp-dot\{[^}]*?\bwidth:([\d.]+)px/g)].map((m) => Number(m[1]));
  assert.equal(sizes.length, 1, 'a second rule would make some comparisons look weightier');
  const [, near, far] =
    /left:min\(var\(--from\),var\(--x\) - ([\d.]+)px\);right:min\(100% - var\(--to\),100% - var\(--x\) - ([\d.]+)px\)/.exec(
      css,
    );
  assert.ok(Number(near) > sizes[0] / 2 && near === far);
  assert.ok(Number(/\.cp-ci\{[^}]*?\bheight:(\d+)px/.exec(css)[1]) > sizes[0], 'caps are taller than the dot');
});

test('a row says how many tasks it rests on when that is not the whole task set', () => {
  for (const { suite, g, name } of views)
    for (const r of [...g.rows, ...g.more]) {
      const size = suite.task_sets.find((t) => t.id === g.id).tasks;
      assert.equal(r.coverage, r.c.common_tasks === size ? '' : `${r.c.common_tasks}/${size}`, name);
    }
  assert.ok(
    views.some(({ g }) => [...g.rows, ...g.more].some((r) => r.coverage)),
    'some row rests on few tasks',
  );
});

test("a side that is one batch of a pooled row says how many of its runs were used, and the difference is the batch's own", () => {
  let batches = 0;
  for (const { g, name } of views)
    for (const r of [...g.rows, ...g.more])
      for (const [side, text, entry] of [
        ['pair', r.pairRuns, r.pair],
        ['baseline', r.baselineRuns, r.baseline],
      ]) {
        const b = r.c[`${side}_batch`];
        assert.equal(text, b ? `${b.runs}/${entry.runs} runs` : '', name);
        // Without the note, the printed rate is the one its row in the leaderboard shows.
        if (!b && r.c.common_tasks === entry.tasks)
          assert.ok(
            Math.abs(r.c.resolved_rate[side] - entry.resolved_rate_tasks.value) < 1.01e-4,
            `${name} ${entry.entry}`,
          );
        batches += Boolean(b);
      }
  assert.equal(
    batches,
    data.suites
      .flatMap((s) => s.comparisons)
      .filter((c) => c.baseline)
      .reduce((n, c) => n + Boolean(c.pair_batch) + Boolean(c.baseline_batch), 0),
  );
  assert.ok(batches);
});

test('each measure states its own task count', () => {
  const c = { common_tasks: 51, judged: [{ tasks: 35 }], cost_usd: { tasks: 50 } };
  assert.deepEqual(
    ['resolved', 'judged', 'cost'].map((id) => axis(id).tasks(c)),
    [51, 35, 50],
  );
  for (const { g, name } of views)
    for (const r of [...g.rows, ...g.more])
      for (const a of OB.COMPARE_AXES)
        if (a.of(r.c)) assert.ok(a.tasks(r.c) >= 1 && a.tasks(r.c) <= r.c.common_tasks, `${name} ${a.id}`);
  assert.ok(
    views.some(({ g }) => g.rows.some((r) => r.c.judged.length && axis('judged').tasks(r.c) < r.c.common_tasks)),
    'the judges saw fewer tasks somewhere',
  );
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
      assert.equal(axis('resolved').text(c), OB.compareDiff(r));
      // Each of the three numbers is rounded once, so they can part by one tenth and no more.
      assert.ok(
        Math.abs(points(OB.compareDiff(r)) - (printed(r.pair) - printed(r.baseline))) < 0.11,
        `${name}: ${printed(r.pair)} ${printed(r.baseline)} ${OB.compareDiff(r)}`,
      );
    }
});

test('an axis ends on a round number just past its longest interval', () => {
  for (const [v, end] of [
    [0.0915, 0.1],
    [0.1879, 0.2],
    [0.4286, 0.5],
    [1.55, 2],
    [9.63, 10],
    [0.3, 0.3],
    [0, 1],
  ])
    assert.equal(OB.roundUp(v), end);
  // A share cannot differ by more than all of it.
  assert.deepEqual(
    plain(OB.compareDomain(axis('resolved'), [{ c: { resolved_rate: { diff: 1, ci95: [0.9, 1.2] } } }])),
    [-1, 1],
  );
});

test("the judges' axis is left out only where no comparison of the suite was judged", () => {
  for (const s of data.suites)
    assert.equal(
      OB.compareAxes(s).some((a) => a.id === 'judged'),
      s.comparisons.some((c) => c.baseline && c.judged.length),
      s.id,
    );
});

test('the coverage switch stands in this section only where some of its pairs are full and some partial', () => {
  const divides = (s, vs) => OB.compareDivides(OB.compareRows(s, vs));
  for (const s of data.suites)
    for (const vs of ROLES) {
      const rows = OB.comparisons(s, vs).map((r) => Boolean(OB.isPrimary(s, r.pair)));
      assert.equal(divides(s, vs), new Set(rows).size === 2, `${s.id} ${vs}`);
    }
  assert.ok(
    data.suites.some((s) => OB.canFilter(s) && ROLES.some((vs) => OB.compareRows(s, vs).length && !divides(s, vs))),
    'a suite with partial rows can have full pairs only',
  );
});
