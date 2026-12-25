// Pair vs single model: a quadrant per task set. The better of a pair's two models, working by itself, is the centre; a pair
// stands higher when it solves more and further left when it costs less, so the top left corner is the one to be in.
(function (OB) {
  'use strict';
  const f = OB.fmt;

  /**
   * The difference of { pair, baseline, diff } in points. The records keep four decimals, so 0.0045 may stand for a little
   * more or less than 0.45 points: such a half goes the way the two printed shares differ.
   */
  OB.compareDiff = (r) => {
    const tenths = Number((Math.abs(r.diff ?? 0) * 1000).toPrecision(9)),
      printed = (v) => Number((v * 100).toFixed(1));
    return tenths % 1 === 0.5 && r.pair != null && r.baseline != null
      ? f.points((printed(r.pair) - printed(r.baseline)) / 100)
      : f.points(r.diff);
  };
  /** The tooltip's two costs and their difference, the costs with as many decimals as the difference: a small one must show in them. */
  OB.compareCost = (k) => {
    const diff = f.signedUsd(k.diff),
      digits = diff.split('.')[1]?.length ?? 2;
    const usd = (v) => (v == null ? f.none : `$${v.toFixed(digits)}`);
    return { pair: usd(k.pair), baseline: usd(k.baseline), diff };
  };
  /** A cost as a change from the single model's: 0.5 → "−50%". */
  OB.costChange = (ratio) => {
    const t = Math.round(Math.abs(ratio - 1) * 100);
    return `${t === 0 ? '' : ratio > 1 ? '+' : '−'}${t}%`;
  };

  /**
   * The rows of a suite, one per pair (OB.betterComparisons), by task set: [{ id, title, rows, more }], where `more` holds the
   * pairs that missed tasks. `pairRuns` is "44/264 runs" where the pair is one batch of the runs its row in the other sections pools, else ''.
   */
  const batch = (b) => (b ? `${f.int(b.runs)}/${f.plural(b.entry_runs, 'run')}` : '');
  OB.compareRows = (suite) => {
    const all = OB.betterComparisons(suite);
    return OB.groups(suite, true)
      .map((g) => {
        const notes = OB.notes(g.entries, { compact: true });
        const mine = all
          .filter((r) => r.pair?.task_set === g.id)
          .map((r) => ({
            ...r,
            pairNote: notes.get(OB.key(r.pair)),
            baselineNote: notes.get(OB.key(r.baseline)),
            // One batch of a full-coverage row can itself have run part of the tasks.
            partial: !OB.isPrimary(suite, r.pair) || !OB.fullCoverage({ coverage: r.c.pair_coverage }),
            pairRuns: batch(r.c.pair_batch),
          }));
        const rows = mine.filter((r) => !r.partial),
          more = mine.filter((r) => r.partial);
        return { id: g.id, title: g.title, rows, more };
      })
      .filter((g) => g.rows.length + g.more.length);
  };

  /**
   * What the height of a dot means: { title, more, less, mid, of, text }. `of` reads { est, ci } from a comparison, `more` and
   * `less` name the two halves.
   */
  OB.QUADRANT_HEIGHT = {
    resolved: {
      title: 'Resolved, difference in points',
      more: 'Solves more',
      less: 'Solves less',
      mid: 0,
      of: (c) =>
        c.resolved_rate?.diff == null ? null : { est: c.resolved_rate.diff, ci: c.resolved_rate.ci95 ?? null },
      text: (c) => `${OB.compareDiff(c.resolved_rate)} points`,
      tick: (v) => f.points(v, 0),
    },
    judge: {
      title: 'Judges prefer the pair',
      more: 'Preferred',
      less: 'Not preferred',
      mid: 0.5,
      of: (c) => {
        const p = c.judged?.[0]?.preference;
        return p?.pair == null ? null : { est: p.pair, ci: p.ci95 ?? null };
      },
      text: (c) => `judges prefer it ${f.pct(c.judged[0].preference.pair, 0)}`,
      tick: (v) => f.pct(v, 0),
    },
  };
  /**
   * The quadrants of a suite, one per task set: [{ id, title, height, points }]. The judges set the height where every
   * configuration solved the same share, as in Quality vs cost. A point is a row of OB.compareRows with { entry, note, primary, provider, dot, x, xci, y, yci }:
   * x is the pair's cost over the single model's, xci the interval of the cost difference on the same scale.
   */
  OB.quadrantPanels = (suite) => {
    const height = OB.QUADRANT_HEIGHT[OB.qualityMetric(suite).value === 'judge' ? 'judge' : 'resolved'];
    return OB.compareRows(suite)
      .map((g) => ({
        id: g.id,
        title: g.title,
        height,
        points: [...g.rows, ...g.more]
          .filter((r) => height.of(r.c) && r.c.cost_usd?.diff != null && r.c.cost_usd.baseline > 0)
          .map((r) => {
            const k = r.c.cost_usd,
              y = height.of(r.c),
              { ring, dot } = OB.targetColours(r.pair);
            return {
              ...r,
              entry: r.pair,
              note: [r.pairNote, r.pairRuns].filter(Boolean).join(' · '),
              primary: !r.partial,
              assumed: Boolean(r.pair.price_assumed),
              provider: ring,
              dot,
              x: k.pair / k.baseline,
              xci: k.ci95 && k.ci95.map((v) => 1 + v / k.baseline),
              y: y.est,
              yci: y.ci,
            };
          }),
      }))
      .filter((g) => g.points.length);
  };

  const RATIOS = [1.25, 1.5, 2, 3, 4, 5, 6, 8, 10, 20, 50, 100],
    SPANS = [0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1];
  /**
   * The two scales, each symmetric around the single model so that the four quadrants are equal: { ratio, span }. The cost runs from
   * 1/ratio to ratio, because half and double are equally far away. Every dot fits, and every interval of a full-coverage pair;
   * only an interval that reaches a cost of zero runs off the scale.
   */
  OB.quadrantScale = ({ points, height }) => {
    const whole = points.filter((p) => p.primary),
      xs = [...points.map((p) => p.x), ...whole.flatMap((p) => p.xci ?? [])].filter((v) => v > 0),
      ys = [...points.map((p) => p.y), ...whole.flatMap((p) => p.yci ?? [])];
    const over = Math.max(...xs.map((v) => Math.max(v, 1 / v))),
      far = Math.max(...ys.map((v) => Math.abs(v - height.mid)));
    return {
      ratio: RATIOS.find((v) => v >= over * 0.9999) ?? over,
      span: height.mid ? 0.5 : (SPANS.find((v) => v >= far * 0.9999) ?? 1),
    };
  };
  /** The cost ticks as ratios: round changes in percent, the single model's own cost among them. */
  OB.quadrantCosts = (ratio) =>
    (ratio <= 1.25
      ? [0.8, 0.9, 1, 1.1, 1.2]
      : ratio <= 1.5
        ? [0.7, 0.8, 1, 1.2, 1.4]
        : ratio <= 2
          ? [0.5, 0.75, 1, 1.5, 2]
          : [0.02, 0.1, 0.25, 0.5, 1, 2, 4, 10, 50]
    ).filter((v) => v >= 0.9999 / ratio && v <= ratio * 1.0001);

  // The corners' names have a strip of their own at the top and the bottom.
  const STRIP = 32,
    SIDE = 16,
    CENTRE = 'Better model alone';
  /** The order in which pairs are read: the one that solves most first, partial ones last. */
  const reading = (a, b) => Number(b.primary) - Number(a.primary) || b.y - a.y || a.x - b.x;
  /**
   * A quadrant in pixels: { height, plot, x, y, mid, xTicks, yTicks, dots, unnamed, centre }. A dot carries its label's box
   * in `label`, its pointer area in `area` and its intervals as segments in `bars`. On a phone several names would cover the
   * chart, so there the dots stand alone. Among more than QUADRANT_NAMES pairs only those in the winning corner have a
   * name: cheaper than the single model and solving more. `unnamed`: some pair has no label, so the page says that a
   * tap names it.
   */
  OB.QUADRANT_NAMES = 8;
  /** Whether a pair stands in the winning corner: it costs less than the single model and does better. */
  OB.quadrantWins = (point, panel) => point.x < 1 && point.y > panel.height.mid;
  OB.quadrantLayout = (panel, width, measure = (text) => text.length * 6.9, left = 58) => {
    const height = OB.scatterHeight(width, panel.points),
      plot = { left, right: width - 1, top: 26, bottom: height - 46 },
      { ratio, span } = OB.quadrantScale(panel),
      { mid } = panel.height;
    const x = OB.log([1 / ratio, ratio], [plot.left + SIDE, plot.right - SIDE]),
      y = OB.linear([mid - span, mid + span], [plot.bottom - STRIP, plot.top + STRIP]);
    const dots = panel.points.map((p) => ({ ...p, pair: true, cx: x(p.x), cy: y(p.y), r: p.primary ? 7 : 5.6 }));
    OB.scatterSpread(dots, plot);
    OB.scatterHits(dots).forEach((area, i) => {
      dots[i].area = area;
    });
    const centre = { cx: x(1), cy: y(mid), r: 5 };
    const due = dots.filter((d) => d.primary || !dots.some((o) => o.primary)),
      named = due.length > OB.QUADRANT_NAMES ? due.filter((d) => OB.quadrantWins(d, panel)) : due,
      alone = width < 600 && named.length > 1;
    for (const d of dots) {
      const across = d.primary && d.xci?.map((v) => (v > 0 ? Math.max(plot.left, x(v)) : plot.left)),
        up = d.primary && d.yci?.map(y);
      d.bars = [
        across && [
          [across[0], d.cy],
          [across[1], d.cy],
        ],
        up && [
          [d.cx, up[0]],
          [d.cx, up[1]],
        ],
      ].filter(Boolean);
      d.weight = named.includes(d) && !alone ? 100 : 0;
      d.must = named !== due && d.weight > 0;
      // The single model goes on a line of its own under the pair's name.
      const vs = `vs ${OB.label(d.baseline)}`,
        w = measure(vs, 'effort');
      d.forms = [false, true].map((stacked) => {
        const form = OB.scatterLabel(d, stacked, measure);
        return {
          lines: [...form.lines, [{ text: vs, kind: 'effort', dx: 0 }]],
          widths: [...form.widths, w],
          w: Math.max(form.w, w),
          h: form.h + form.h / form.lines.length,
        };
      });
      if (width < 600) d.forms.reverse();
    }
    const w = measure(CENTRE, 'effort');
    centre.forms = [{ lines: [[{ text: CENTRE, kind: 'effort', dx: 0 }]], widths: [w], w, h: 15 }];
    // The centre is what every dot is read against, so its name has a place in any crowd.
    centre.weight = 1000;
    centre.first = true;
    const line = (path, bar = false) => ({ path, head: path, strong: true, first: bar, bar });
    const lines = [
      line([
        [plot.left, centre.cy],
        [plot.right, centre.cy],
      ]),
      line([
        [centre.cx, plot.top],
        [centre.cx, plot.bottom],
      ]),
      ...dots.flatMap((d) => d.bars.flatMap((bar) => bar.map((end) => line([[d.cx, d.cy], end], true)))),
    ];
    const all = [...dots, centre];
    OB.placeLabels(all, lines, { ...plot, top: plot.top + STRIP - 6, bottom: plot.bottom - STRIP + 6 }).forEach(
      (box, i) => {
        all[i].label = box;
      },
    );
    // A cluster at zero can block every leader. Label the centre line above the cluster instead.
    if (!centre.label) {
      const form = centre.forms[0];
      centre.label = { form, x: centre.cx - w / 2, y: plot.top + STRIP - 6, w, h: form.h, align: 'middle' };
    }
    return {
      height,
      plot,
      x,
      y,
      mid,
      // On a phone a wide range leaves no room for these two.
      xTicks: OB.quadrantCosts(ratio).filter((v) => width >= 500 || ratio < 10 || (v !== 0.25 && v !== 4)),
      yTicks: OB.niceTicks(mid - span, mid + span, 4),
      dots,
      unnamed: due.some((d) => !d.label),
      centre,
    };
  };
  if (typeof document === 'undefined') return;
  const { h, s } = OB;

  const interval = (ci, format) => (ci ? `${format(ci[0])} to ${format(ci[1])}` : null);
  const tip =
    ({ c, entry: pair, baseline, pairNote, baselineNote }) =>
    () => {
      const r = c.resolved_rate,
        k = OB.compareCost(c.cost_usd),
        p = c.judged?.[0]?.preference;
      const cell = (v, ...small) =>
        h(
          'td',
          null,
          v,
          small.filter(Boolean).map((text) => h('small', { text })),
        );
      // The judges often saw fewer tasks than the tests graded, so each measure names its own count.
      const line = (name, tasks, ...cells) =>
        h('tr', null, h('th', { scope: 'row' }, name, h('small', { text: f.plural(tasks, 'task') })), cells);
      // A side can be one batch of the runs that its row in the other sections pools.
      const batches = [
        ['Pair', c.pair_batch],
        ['Single', c.baseline_batch],
      ]
        .filter(([, b]) => b)
        .map(([side, b]) => `${side}: ${f.int(b.runs)} of its ${f.plural(b.entry_runs, 'run')}. `)
        .join('');
      const name = (e, note, before = '') => [
        OB.target(e),
        before,
        [OB.label(e), note, OB.trialNote(e)].filter(Boolean).join(' · '),
      ];
      return h(
        'div',
        { class: 'cp-tip' },
        h(
          'div',
          { class: 'tip-t signed' },
          name(pair, pairNote),
          h('span', { class: 'muted' }, name(baseline, baselineNote, 'vs ')),
        ),
        h(
          'table',
          null,
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('td'),
              ['Pair', 'Single', 'Difference'].map((t) => h('th', { scope: 'col', text: t })),
            ),
          ),
          h(
            'tbody',
            null,
            line(
              'Resolved',
              c.common_tasks,
              cell(f.pct(r.pair)),
              cell(f.pct(r.baseline)),
              cell(OB.compareDiff(r), interval(r.ci95, f.points)),
            ),
            p
              ? line(
                  'Judges prefer',
                  c.judged[0].tasks,
                  cell(f.pct(p.pair, 0), p.ci95 ? f.range(p.ci95) : null),
                  cell(f.pct(1 - p.pair, 0)),
                  cell(null),
                )
              : null,
            line(
              'Cost',
              c.cost_usd.tasks,
              cell(k.pair),
              cell(k.baseline),
              cell(
                k.diff,
                interval(c.cost_usd.ci95, f.signedUsd),
                OB.costChange(c.cost_usd.pair / c.cost_usd.baseline),
              ),
            ),
          ),
        ),
        batches ? h('div', { class: 'tip-n', text: batches.trim() }) : null,
        c.chosen_for
          ? h('div', { class: 'tip-n', text: `We chose ${OB.label(baseline)} to stand for the planner by itself.` })
          : null,
      );
    };

  const n = (v) => Number(v.toFixed(2)),
    at = ([x, y]) => `${n(x)} ${n(y)}`;
  const chart = (panel, suite, width, left) => {
    const lay = OB.quadrantLayout(panel, width, OB.scatterMeasure, left),
      { plot, centre } = lay,
      { more, less, title, text, tick } = panel.height;
    // Full-coverage pairs are drawn last, over the partial ones.
    const dots = [...lay.dots].sort((a, b) => Number(a.primary) - Number(b.primary));
    const attrs = (d, name) => ({
      class: `${name} p-${d.provider}${d.primary ? '' : ' part'}`,
      'data-cfg': OB.key(d.entry),
      'data-cfg-in': OB.key(d.baseline),
    });
    const corner = (right, bottom) =>
      s('text', {
        class: `cp-corner${right || bottom ? '' : ' best'}`,
        x: right ? plot.right - 10 : plot.left + 10,
        y: bottom ? plot.bottom - 10 : plot.top + 18,
        'text-anchor': right ? 'end' : 'start',
        text: `${bottom ? less : more}, costs ${right ? 'more' : 'less'}`,
      });
    const svg = s(
      'svg',
      {
        class: 'sc-svg',
        viewBox: `0 0 ${width} ${lay.height}`,
        width,
        height: lay.height,
        role: 'group',
        'aria-label': [suite.short, panel.title, 'pairs against the better model alone'].filter(Boolean).join(', '),
      },
      s(
        'g',
        { 'aria-hidden': 'true' },
        s('rect', {
          class: 'cp-best',
          x: plot.left,
          y: plot.top,
          width: n(centre.cx - plot.left),
          height: n(centre.cy - plot.top),
        }),
        lay.yTicks.map((v) =>
          s('text', { class: 'axis', x: plot.left - 10, y: n(lay.y(v) + 4), 'text-anchor': 'end', text: tick(v) }),
        ),
        lay.xTicks.map((v) =>
          s('text', {
            class: 'axis',
            x: n(lay.x(v)),
            y: plot.bottom + 18,
            'text-anchor': 'middle',
            text: v === 1 ? '0' : OB.costChange(v),
          }),
        ),
        s('path', { class: 'gridline', d: `M${plot.left} ${plot.top}H${plot.right}V${plot.bottom}H${plot.left}Z` }),
        s('path', {
          class: 'zero',
          d: `M${plot.left} ${n(centre.cy)}H${plot.right}M${n(centre.cx)} ${plot.top}V${plot.bottom}`,
        }),
        s('text', { class: 'sc-title', x: plot.left, y: 12, text: title }),
        s('text', {
          class: 'sc-title',
          x: plot.right,
          y: lay.height - 6,
          'text-anchor': 'end',
          text: 'Cost per task, difference, log scale',
        }),
        [false, true].map((right) => [false, true].map((bottom) => corner(right, bottom))),
        dots
          .filter((d) => d.bars.length)
          .map((d) => s('path', { ...attrs(d, 'cp-bar'), d: d.bars.map((b) => `M${b.map(at).join('L')}`).join('') })),
        s('circle', { class: 'cp-centre', cx: n(centre.cx), cy: n(centre.cy), r: centre.r }),
        centre.label ? OB.scatterText(centre, { class: 'sc-label' }) : null,
      ),
      dots.map((d) =>
        OB.tip(
          s(
            'g',
            {
              ...attrs(d, 'sc-dot'),
              tabindex: -1,
              role: 'img',
              'aria-label': `${[OB.label(d.entry), d.note].filter(Boolean).join(', ')} vs ${OB.label(d.baseline)}: ${text(d.c)}, cost ${OB.costChange(d.x)}`,
            },
            s('path', { class: 'sc-hit', d: `M${d.area.map(at).join('L')}Z` }),
            s('circle', { class: 'sc-focus', cx: n(d.cx), cy: n(d.cy), r: 11 }),
            OB.scatterShape(n(d.cx), n(d.cy), d),
          ),
          tip(d),
        ),
      ),
      s(
        'g',
        { 'aria-hidden': 'true' },
        dots.filter((d) => d.label).map((d) => OB.tip(OB.scatterText(d, attrs(d, 'sc-label')), tip(d))),
      ),
    );
    const marks = [...svg.querySelectorAll('.sc-dot')],
      tour = dots.map((d, i) => ({ d, mark: marks[i] })).sort((a, b) => reading(a.d, b.d));
    OB.scatterArrows(
      svg,
      tour.map((t) => t.mark),
    );
    return { svg, unnamed: lay.unnamed };
  };
  const interval95 = () =>
    h(
      'li',
      null,
      h('i', { class: 'cp-key' }),
      h(
        'span',
        null,
        `${f.pct(OB.data.bootstrap.level, 0)} interval `,
        h('span', { class: 'muted', text: 'across a centre line: no clear difference' }),
      ),
    );

  let root;
  const draw = (state, ctx) => {
    const suite = OB.view(ctx.data, state),
      panels = OB.quadrantPanels(suite);
    if (!panels.length) return root.replaceChildren();
    const total = Math.floor(ctx.width()),
      across = panels.length > 1 && total >= 860 ? panels.length : 1,
      left = total < 700 ? 44 : 58,
      width = Math.floor((total - 40 * (across - 1)) / across);
    const points = panels.flatMap((p) => p.points),
      charts = panels.map((p) => chart(p, suite, width, left));
    root.replaceChildren(
      h(
        'div',
        { class: 'sc-panels', style: { '--n': across } },
        panels.map((p, i) =>
          h('div', null, p.title ? h('h3', { class: 'group', text: p.title }) : null, charts[i].svg),
        ),
      ),
      OB.scatterLegend(points, left, [
        points.some((p) => p.primary && (p.xci || p.yci)) ? interval95() : null,
        charts.some((c) => c.unnamed) ? h('li', { class: 'muted', text: 'Tap a dot for its name and numbers' }) : null,
      ]),
    );
  };
  OB.register({
    id: 'compare',
    mount(el) {
      root = el;
    },
    update(state, changed, ctx) {
      if (['mount', 'suite', 'all', 'width'].some((k) => changed.has(k))) draw(state, ctx);
    },
  });
})(globalThis.OB);
