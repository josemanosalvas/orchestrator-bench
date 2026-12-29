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
        const notes = OB.notes(g.entries);
        const mine = all
          .filter((r) => r.pair?.task_set === g.id)
          .map((r) => ({
            ...r,
            pairNote: notes.get(OB.key(r.pair)),
            baselineNote: notes.get(OB.key(r.baseline)),
            // One batch of a full-coverage row can itself have run part of the tasks.
            partial:
              !OB.isPrimary(suite, r.pair) ||
              (!OB.isUnranked(suite) && !OB.fullCoverage({ coverage: r.c.pair_coverage })),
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
   * configuration solved the same share, as in Quality vs cost. A point is a row of OB.compareRows with { entry, note, primary, share, provider, dot, x, xci, y, yci }:
   * x is the pair's cost over the single model's, xci the interval of that ratio.
   */
  /** How strongly a partial pair's dot shows, from its share of the tasks: evidence grows with the square root of their number. */
  OB.quadrantFade = (share) => 0.2 + 0.55 * Math.sqrt(share);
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
              share: r.c.common_tasks / Number(r.c.pair_coverage.split('/')[1]),
              assumed: Boolean(r.pair.price_assumed),
              provider: ring,
              dot,
              x: k.pair / k.baseline,
              xci: k.ratio_ci95,
              y: y.est,
              yci: y.ci,
            };
          }),
      }))
      .filter((g) => g.points.length);
  };

  const COSTS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 20, 50],
    SPANS = [0.05, 0.08, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1];
  /**
   * The two scales, each symmetric around the single model so that the four quadrants are equal: { cost, span }. The cost runs from
   * 1 - cost to 1 + cost, so the same percentage is equally far on both sides. Every dot fits, and every interval that always
   * shows (OB.quadrantOpen). One that comes with hover or a picked planner can run off the frame; the centre lines, which it is
   * read against, are always inside. A partial pair more than half as far out again as the others need stands at the edge.
   */
  OB.quadrantScale = (panel) => {
    const { points, height } = panel,
      whole = OB.quadrantOpen(panel).filter((p) => p.primary),
      ys = [...points.map((p) => p.y), ...whole.flatMap((p) => p.yci ?? [])];
    const off = (v) => Math.abs(v - 1),
      full = points.filter((p) => p.primary),
      round = (v) => COSTS.find((c) => c >= v * 0.9999) ?? v;
    const base = round(Math.max(...[...(full.length ? full : points).map((p) => p.x), ...whole.flatMap((p) => p.xci ?? [])].map(off))),
      far = Math.max(...ys.map((v) => Math.abs(v - height.mid)));
    return {
      cost: round(Math.max(base, ...points.map((p) => off(p.x)).filter((v) => v <= 1.5 * base))),
      span: height.mid ? 0.5 : (SPANS.find((v) => v >= far * 0.9999) ?? 1),
    };
  };
  /** The cost ticks as ratios: the same round percentages on both sides, where they exist: nothing costs less than -100%. `half` is the width of a side in pixels. */
  OB.quadrantCosts = (cost, half = 500) => {
    const steps = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20],
      preferred = steps.find((v) => (v / cost) * half >= Math.max(47, half / 4)) ?? cost,
      // When the first negative tick would fall below −100%, keep two positive ticks.
      step = preferred > 1 ? Math.min(preferred, cost / 2) : preferred,
      side = Array.from({ length: Math.floor(cost / step + 1e-9) }, (_, i) => Number(((i + 1) * step).toPrecision(6)));
    return [...side.filter((v) => v <= 1).map((v) => 1 - v).reverse(), 1, ...side.map((v) => 1 + v)];
  };

  // The corners' names have a strip of their own at the top and the bottom.
  const STRIP = 32,
    SIDE = 16,
    CENTRE = 'Better model alone';
  /** The order in which pairs are read: the one that solves most first, partial ones last. */
  const reading = (a, b) => Number(b.primary) - Number(a.primary) || b.y - a.y || a.x - b.x;
  /**
   * A quadrant in pixels: { height, plot, x, y, mid, xTicks, yTicks, dots, unnamed, centre }. A dot carries its label's box
   * in `label`, its pointer area in `area` and its intervals as segments in `bars`. On a phone names would cover the
   * chart, so there the dots stand alone. Among more than QUADRANT_NAMES pairs only those in the winning corner have a
   * name: cheaper than the single model and solving more. `unnamed`: some pair has no label, so the page says that a
   * tap names it. With a `planner` (OB.quadrantPlanners) its pairs are the ones named, by their executors alone where
   * the planner's level is always the same, and the others are `dim`. Of more than 12 only the full-coverage ones are named.
   * The intervals of an `open` pair, one that is due a name, always show, on a phone too. The others' come with hover or tap.
   */
  OB.QUADRANT_NAMES = 8;
  /** Whether a pair stands in the winning corner: it costs less than the single model and does better. */
  OB.quadrantWins = (point, panel) => point.x < 1 && point.y > panel.height.mid;
  /** The pairs that are due a name and always show their intervals: all of them, or the winning ones among many. */
  OB.quadrantOpen = (panel) => {
    const { points } = panel,
      due = points.filter((d) => d.primary || !points.some((o) => o.primary));
    return due.length > OB.QUADRANT_NAMES ? due.filter((d) => OB.quadrantWins(d, panel)) : due;
  };
  const plannerOf = (point) => OB.modelName(point.entry.planner.model);
  /** The planners to pick from, those of most pairs first: [{ name, provider }]. None where every pair has a name anyway. */
  OB.quadrantPlanners = ({ points }) => {
    if (points.filter((p) => p.primary).length <= OB.QUADRANT_NAMES) return [];
    const by = [...Map.groupBy(points, plannerOf)];
    if (by.length < 2) return [];
    return by.sort((a, b) => b[1].length - a[1].length).map(([name, [p]]) => ({ name, provider: p.provider }));
  };
  OB.quadrantLayout = (panel, width, measure = (text) => text.length * 6.9, left = 58, planner = null) => {
    const height = OB.scatterHeight(width, panel.points),
      plot = { left, right: width - 1, top: 26, bottom: height - 46 },
      { cost, span } = OB.quadrantScale(panel),
      { mid } = panel.height;
    const x = OB.linear([1 - cost, 1 + cost], [plot.left + SIDE, plot.right - SIDE]),
      y = OB.linear([mid - span, mid + span], [plot.bottom - STRIP, plot.top + STRIP]);
    const always = new Set(OB.quadrantOpen(panel));
    const dots = panel.points.map((p) => ({ ...p, always: always.has(p), pair: true, r: p.primary ? 7 : 5.6 }));
    for (const d of dots) {
      // Past the scale: at the edge of the frame, with an arrow.
      d.beyond = Math.abs(d.x - 1) > cost * 1.0001 ? Math.sign(d.x - 1) : 0;
      d.cx = d.beyond ? x(1 + d.beyond * cost) : x(d.x);
      d.cy = y(d.y);
    }

    OB.scatterSpread(dots, plot);
    // Pairs that stand at the edge side by side share one arrow and their values, on the innermost dot.
    for (const side of [-1, 1])
      for (const d of dots.filter((o) => o.beyond === side).sort((a, b) => side * (a.cx - b.cx))) {
        const first = dots.find((o) => o.edge && o.beyond === side && Math.abs(o.cy - d.cy) < 14);
        if (first) first.edge.push(d.x);
        else d.edge = [d.x];
      }
    OB.scatterHits(dots).forEach((area, i) => {
      dots[i].area = area;
    });
    const centre = { cx: x(1), cy: y(mid), r: 5 };
    const due = dots.filter((d) => d.primary || !dots.some((o) => o.primary)),
      mine = planner && dots.filter((d) => plannerOf(d) === planner),
      named = (mine?.length > 12 ? mine.filter((d) => d.primary) : mine) ?? dots.filter((d) => d.always),
      short = mine && new Set(named.map((d) => d.entry.planner.thinking)).size === 1,
      alone = width < 600;
    for (const d of dots) {
      const across = d.primary && d.xci?.map(x),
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
      d.must = named.length !== due.length && d.weight > 0;
      d.dim = Boolean(mine) && !mine.includes(d);
      d.open = named.includes(d);
      if (short && named.includes(d)) {
        // The planner is picked, so the executor says which pair it is.
        const executor = { mode: 'single', planner: d.entry.executor };
        d.forms = [OB.scatterLabel({ ...d, entry: executor, note: d.pairNote }, false, measure)];
        continue;
      }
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
    }
    const w = measure(CENTRE, 'effort');
    centre.forms = [{ lines: [[{ text: CENTRE, kind: 'effort', dx: 0 }]], widths: [w], w, h: 15 }];
    // The centre is what every dot is read against. Its name stands on its line, or elsewhere if a dot is there.
    centre.weight = 1000;
    centre.first = true;
    const above = { form: centre.forms[0], x: centre.cx - w / 2, y: plot.top + STRIP - 6, w, h: 15, align: 'middle' };
    if (dots.every((d) => Math.abs(d.cx - centre.cx) > w / 2 + d.r || d.cy - d.r > above.y + above.h))
      centre.label = { ...above, cost: 0 };
    // Among the many lines of a picked planner a name near its dot may stand on one: far away it would read as another's.
    const line = (path, bar = false) => ({ path, head: path, strong: true, first: bar && !mine, bar });
    const lines = [
      line([
        [plot.left, centre.cy],
        [plot.right, centre.cy],
      ]),
      line([
        [centre.cx, plot.top],
        [centre.cx, plot.bottom],
      ]),
      ...dots
        .filter((d) => d.open)
        .flatMap((d) => d.bars.flatMap((bar) => bar.map((end) => line([[d.cx, d.cy], end], true)))),
    ];
    const all = [...dots, centre];
    OB.placeLabels(all, lines, { ...plot, top: plot.top + STRIP - 6, bottom: plot.bottom - STRIP + 6 }).forEach(
      (box, i) => {
        all[i].label = box;
      },
    );
    // A cluster at zero can block every leader.
    centre.label ??= above;
    return {
      height,
      plot,
      x,
      y,
      mid,
      xTicks: OB.quadrantCosts(cost, plot.right - SIDE - centre.cx),
      yTicks: OB.niceTicks(mid - span, mid + span, span === 0.5 ? 4 : 5),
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
      const name = (e, note, before = '') => [OB.target(e), before, [OB.label(e), note].filter(Boolean).join(' · ')];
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
                OB.costChange(c.cost_usd.pair / c.cost_usd.baseline),
                interval(c.cost_usd.ratio_ci95, OB.costChange),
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
  /** An interval, strongest at its dot and paler towards its ends. */
  const fading = ([a, b], d, id) => {
    const k = Math.hypot(d.cx - a[0], d.cy - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1),
      stop = (offset, opacity) => s('stop', { offset: n(offset), 'stop-opacity': opacity });
    return [
      s(
        'linearGradient',
        { id, gradientUnits: 'userSpaceOnUse', x1: n(a[0]), y1: n(a[1]), x2: n(b[0]), y2: n(b[1]) },
        stop(0, 0.4),
        stop(Math.min(1, k), 0.9),
        stop(1, 0.4),
      ),
      s('path', { d: `M${at(a)}L${at(b)}`, stroke: `url(#${id})` }),
    ];
  };
  const chart = (panel, suite, width, left, planner) => {
    const lay = OB.quadrantLayout(panel, width, OB.scatterMeasure, left, planner),
      { plot, centre } = lay,
      { more, less, title, text, tick } = panel.height,
      id = `cp-${panel.id.replace(/\W/g, '-')}`;
    // Full-coverage pairs are drawn last, over the partial ones.
    const dots = [...lay.dots].sort((a, b) => Number(a.primary) - Number(b.primary));
    const attrs = (d, name) => ({
      class: `${name} p-${d.provider}${d.primary ? '' : ' part'}${d.dim ? ' dim' : ''}${planner && !d.dim ? ' picked' : ''}`,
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
            text: OB.costChange(v),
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
          text: 'Cost per task, difference',
        }),
        s(
          'clipPath',
          { id: `${id}-frame` },
          s('rect', { x: plot.left, y: plot.top, width: plot.right - plot.left, height: plot.bottom - plot.top }),
        ),
        s(
          'g',
          { 'clip-path': `url(#${id}-frame)` },
          dots
            .filter((d) => d.bars.length)
            .map((d, i) =>
              s(
                'g',
                attrs(d, `cp-bar${d.open ? '' : ' more'}`),
                d.bars.map((b, j) => fading(b, d, `${id}-${i}-${j}`)),
              ),
            ),
        ),
        [false, true].map((right) => [false, true].map((bottom) => corner(right, bottom))),
        s('circle', { class: 'cp-centre', cx: n(centre.cx), cy: n(centre.cy), r: centre.r }),
        centre.label ? OB.scatterText(centre, { class: 'sc-label' }) : null,
      ),
      dots.map((d) =>
        OB.tip(
          s(
            'g',
            {
              ...attrs(d, 'sc-dot'),
              style: d.primary ? null : { '--o': n(OB.quadrantFade(d.share)) },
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
        dots
          .filter((d) => d.edge)
          .map((d) =>
            s('text', {
              ...attrs(d, 'cp-beyond'),
              x: n(d.cx - d.beyond * 12),
              // Clear of the horizontal centre line.
              y: n(Math.abs(d.cy - centre.cy) < 10 ? centre.cy - 8 : d.cy + 4),
              'text-anchor': d.beyond > 0 ? 'end' : 'start',
              text: [
                width < 600 ? '' : [...d.edge].sort((a, b) => a - b).map(OB.costChange).join(', '),
                d.beyond > 0 ? '→' : '←',
              ]
                .join(' ')
                .trim(),
            }),
          ),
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

  let root,
    picked = null;
  /** One button per planner. A press names its pairs in the chart, a second one clears it. */
  const picker = (planners, left, redraw) => {
    const row = h(
      'div',
      { class: 'cp-pick', role: 'group', 'aria-label': 'Planner', style: { 'margin-left': `${left - 2}px` } },
      h('span', { class: 'muted', text: 'Planner' }),
      planners.map(({ name, provider }) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': String(picked === name),
            on: {
              click: () => {
                const { scrollLeft } = row;
                picked = picked === name ? null : name;
                redraw();
                const next = root.querySelector('.cp-pick');
                if (!next) return;
                next.scrollLeft = scrollLeft;
                [...next.querySelectorAll('button')]
                  .find((b) => b.textContent === name)
                  ?.focus({ preventScroll: true });
              },
            },
          },
          OB.mark(provider, { size: 12 }),
          name,
        ),
      ),
    );
    OB.fadeEdges(row);
    return row;
  };
  const draw = (state, ctx) => {
    const suite = OB.view(ctx.data, state),
      panels = OB.quadrantPanels(suite);
    if (!panels.length) return root.replaceChildren();
    const total = Math.floor(ctx.width()),
      across = panels.length > 1 && total >= 860 ? panels.length : 1,
      left = total < 700 ? 44 : 58,
      width = Math.floor((total - 40 * (across - 1)) / across);
    const points = panels.flatMap((p) => p.points),
      planners = panels.length === 1 ? OB.quadrantPlanners(panels[0]) : [];
    if (!planners.some((p) => p.name === picked)) picked = null;
    const charts = panels.map((p) => chart(p, suite, width, left, picked));
    root.replaceChildren(
      ...(planners.length ? [picker(planners, total < 700 ? 0 : left, () => draw(OB.state, ctx))] : []),
      h(
        'div',
        { class: 'sc-panels', style: { '--n': across } },
        panels.map((p, i) =>
          h('div', null, p.title ? h('h3', { class: 'group', text: p.title }) : null, charts[i].svg),
        ),
      ),
      OB.scatterLegend(
        points,
        left,
        [
        points.some((p) => p.primary && (p.xci || p.yci)) ? interval95() : null,
        charts.some((c) => c.unnamed) ? h('li', { class: 'muted', text: 'Tap a dot for its name and numbers' }) : null,
        ],
        h('span', null, 'Partial coverage ', h('span', { class: 'muted', text: 'fainter with fewer tasks' })),
      ),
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
