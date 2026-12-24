// Strengths: one pair against its better model on every measure of the large suites, as a radar and as numbers.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  const low = (v) => -Math.log(v),
    high = (v) => v;
  /** The measures: `label` names the good end of the axis, `name` the number. */
  OB.STRENGTHS = [
    {
      id: 'resolved',
      label: 'Resolves',
      name: 'Resolved',
      of: (e) => e.resolved_rate_tasks?.value,
      scale: high,
      format: f.pct,
    },
    {
      id: 'judge',
      label: 'Judges',
      name: 'Judge score',
      of: (e) => e.judged_score?.mean,
      scale: high,
      format: f.score,
    },
    { id: 'time', label: 'Fast', name: 'Median time', of: (e) => e.wall_clock_s?.median, scale: low, format: f.time },
    { id: 'cost', label: 'Cheap', name: 'Cost per task', of: (e) => e.cost_per_task_usd, scale: low, format: f.usd },
  ];
  /** The worst row stands a little off the centre, so that a shape keeps an area. */
  const INNER = 0.12;
  /**
   * The pair with the most measures: { pair, single, suites, axes }, or null where none has more than one suite's. An axis
   * is { suite, id, label, pair, single, values }: positions from the centre (the worst ranked row of the suite) to 1 (the
   * best), cost and time on a log scale, and the two values as printed.
   */
  OB.strengths = (data) => {
    const found = new Map();
    for (const suite of data.suites) {
      if (OB.isPosthoc(suite) || suite.tasks_in_suite < data.thresholds.small_task_count) continue;
      const ranked = suite.entries.filter((e) => e.ranked);
      for (const x of OB.comparisons(suite).filter((r) => r.counted && r.c.better_model)) {
        const key = `${OB.label(x.pair)} | ${OB.label(x.baseline)}`;
        const own = found.get(key) ?? { pair: x.pair, single: x.baseline, suites: [], axes: [] };
        const axes = OB.STRENGTHS.filter((m) => m.of(x.pair) != null && m.of(x.baseline) != null).map((m) => {
          const all = ranked
              .map(m.of)
              .filter((v) => v != null)
              .map(m.scale),
            lo = Math.min(...all),
            hi = Math.max(...all);
          const at = (e) => (hi > lo ? INNER + ((1 - INNER) * (m.scale(m.of(e)) - lo)) / (hi - lo) : 1);
          return {
            suite: suite.short,
            id: m.id,
            label: m.label,
            pair: at(x.pair),
            single: at(x.baseline),
            values: [m.format(m.of(x.pair)), m.format(m.of(x.baseline))],
          };
        });
        // Every other suite turns its axes round, so that the same measures of two suites face each other.
        own.axes.push(...(own.suites.length % 2 ? axes.reverse() : axes));
        own.suites.push(suite.short);
        found.set(key, own);
      }
    }
    const [best] = [...found.values()].filter((x) => x.suites.length > 1).sort((a, b) => b.axes.length - a.axes.length);
    return best ?? null;
  };
  if (typeof document === 'undefined') return;
  const { h, s } = OB;

  const R = 118,
    CX = 180,
    CY = 158;
  const radar = ({ pair, axes }) => {
    const at = (i, r) => {
      const a = (2 * Math.PI * i) / axes.length - Math.PI / 2;
      return [CX + Math.cos(a) * R * r, CY + Math.sin(a) * R * r];
    };
    const shape = (side) =>
      axes
        .map((a, i) =>
          at(i, a[side])
            .map((v) => v.toFixed(1))
            .join(),
        )
        .join(' ');
    return s(
      'svg',
      { class: `rd-svg p-${OB.provider(pair.planner)}`, viewBox: '-16 0 392 318', 'aria-hidden': 'true' },
      [0.25, 0.5, 0.75, 1].map((r) => s('circle', { class: 'rd-ring', cx: CX, cy: CY, r: R * r })),
      axes.map((a, i) => {
        const [x, y] = at(i, 1),
          [tx, ty] = at(i, 1.1);
        const anchor = Math.abs(tx - CX) < 4 ? 'middle' : tx < CX ? 'end' : 'start';
        const dy = ty < CY - R ? -12 : ty > CY + R ? 10 : 0;
        return [
          s('line', { class: 'rd-ring', x1: CX, y1: CY, x2: x, y2: y }),
          s(
            'text',
            { class: 'rd-label', x: tx, y: ty + dy, 'text-anchor': anchor },
            a.label,
            s('tspan', { x: tx, dy: 12 }, a.suite),
          ),
        ];
      }),
      s('polygon', { class: 'rd-single', points: shape('single') }),
      s('polygon', { class: 'rd-pair', points: shape('pair') }),
      axes.map((a, i) => s('circle', { class: 'rd-dot', cx: at(i, a.pair)[0], cy: at(i, a.pair)[1], r: 3.5 })),
    );
  };
  const numbers = ({ pair, single, suites, axes }) => {
    const names = OB.shortNames([pair, single]);
    return h(
      'table',
      { class: 'rd-table' },
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('td'),
          suites.map((t) => h('th', { colspan: 2, scope: 'colgroup', text: t })),
        ),
        h(
          'tr',
          null,
          h('td'),
          suites.flatMap(() => ['Pair', names.get(single).join(' ')].map((t) => h('th', { scope: 'col', text: t }))),
        ),
      ),
      h(
        'tbody',
        null,
        OB.STRENGTHS.map((m) =>
          h(
            'tr',
            null,
            h('th', { scope: 'row', text: m.name }),
            suites.flatMap((t) =>
              (axes.find((a) => a.suite === t && a.id === m.id)?.values ?? [f.none, f.none]).map((v) =>
                h('td', { text: v }),
              ),
            ),
          ),
        ),
      ),
    );
  };
  OB.register({
    id: 'strengths',
    mount(el, { data }) {
      const x = OB.strengths(data);
      if (!x) return;
      el.append(
        h(
          'div',
          { class: 'rd-grid' },
          radar(x),
          h(
            'div',
            { class: `p-${OB.provider(x.pair.planner)}` },
            h('p', { class: 'rd-name' }, h('i', { class: 'rd-line' }), OB.pairLabel(x.pair)),
            h('p', { class: 'rd-name' }, h('i', { class: 'rd-line one' }), OB.pairLabel(x.single)),
            numbers(x),
            h('p', { class: 'note', text: 'Edge: best ranked row of the suite. Centre: worst.' }),
          ),
        ),
      );
    },
  });
})(globalThis.OB);
