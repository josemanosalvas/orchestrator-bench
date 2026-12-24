// Pair vs single: one row per comparison, three measures on aligned axes. On every axis the left end is the single
// model and the right end the pair, so a mark's side is the answer.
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
  /**
   * The three measures. `of` reads { est, ci, sure } from a comparison, or null where it was not measured. `tasks` is how many tasks it rests on, `text` its
   * number as printed and `room` the width of the longest one in px.
   */
  OB.COMPARE_AXES = [
    {
      id: 'resolved',
      label: 'Resolves more',
      unit: 'pts',
      about: 'tasks resolved, difference in points',
      cap: 1,
      mid: 0,
      room: 36,
      tasks: (c) => c.common_tasks,
      text: (c) => OB.compareDiff(c.resolved_rate),
      tick: (v) => f.points(v, 0),
      of: (c) =>
        c.resolved_rate?.diff == null
          ? null
          : {
              est: c.resolved_rate.diff,
              ci: c.resolved_rate.ci95 ?? null,
              sure: c.resolved_rate.excludes_zero === true,
            },
    },
    {
      id: 'judged',
      label: 'Judges prefer',
      about: 'judges prefer the pair',
      domain: [0, 1],
      mid: 0.5,
      room: 29,
      tasks: (c) => c.judged[0].tasks,
      text: (c) => f.pct(c.judged[0].preference.pair, 0),
      tick: (v) => f.pct(v, 0),
      of: (c) => {
        const p = c.judged?.[0]?.preference;
        return p?.pair == null ? null : { est: p.pair, ci: p.ci95 ?? null, sure: p.excludes_half === true };
      },
    },
    {
      id: 'cost',
      label: 'Costs more',
      about: 'cost per task, difference',
      cap: Infinity,
      mid: 0,
      room: 51,
      tasks: (c) => c.cost_usd.tasks,
      text: (c) => f.signedUsd(c.cost_usd.diff),
      tick: f.signedUsd,
      of: (c) =>
        c.cost_usd?.diff == null
          ? null
          : { est: c.cost_usd.diff, ci: c.cost_usd.ci95 ?? null, sure: c.cost_usd.excludes_zero === true },
    },
  ];

  const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10];
  /** The smallest round number that is at least v. */
  OB.roundUp = (v) => {
    if (!(v > 0)) return 1;
    const mag = 10 ** Math.floor(Math.log10(v));
    return Number((STEPS.find((k) => k * mag >= v * 0.9999) * mag).toPrecision(6));
  };
  /** An axis's domain for some rows: symmetric around no difference, wide enough for every interval. */
  OB.compareDomain = (axis, rows) => {
    if (axis.domain) return axis.domain;
    const reach = rows
      .map((r) => axis.of(r.c))
      .filter(Boolean)
      .flatMap((m) => [m.est, ...(m.ci ?? [])])
      .map(Math.abs);
    const end = Math.min(axis.cap, OB.roundUp(Math.max(0, ...reach)));
    return [-end, end];
  };
  /**
   * A task set's domain for an axis: set by the full-coverage pairs, so a pair that ran a few tasks does not rescale the
   * others. Only where such a pair's dot would stand on the arrow that ends its own interval is the axis one step longer,
   * and only if fewer dots stand so then.
   */
  OB.compareScale = (axis, group) => {
    const [lo, hi] = OB.compareDomain(axis, group.rows.some((r) => axis.of(r.c)) ? group.rows : group.more);
    if (axis.domain || hi === axis.cap) return [lo, hi];
    const marks = group.more.map((r) => axis.of(r.c)),
      covered = (end) =>
        marks.filter(
          (m) =>
            m?.ci &&
            Math.abs(m.est) <= end &&
            ((m.est > 0.9 * end && m.ci[1] > end) || (m.est < -0.9 * end && m.ci[0] < -end)),
        ).length;
    const next = Math.min(axis.cap, OB.roundUp(hi * 1.01)),
      end = covered(next) < covered(hi) ? next : hi;
    return [-end, end];
  };
  /**
   * A mark as shares of the axis's length: { x, from, to, open, off, filled }. from and to are null without an
   * interval to draw. `open` tells which ends run past the axis, [left, right]; `off` is -1 or 1 where the estimate itself does.
   */
  OB.compareMark = (m, domain) => {
    const at = OB.linear(domain, [0, 1]),
      [lo, hi] = domain,
      [a, b] = m.ci ?? [m.est, m.est];
    const off = m.est < lo ? -1 : m.est > hi ? 1 : 0;
    const drawn = b > a && b > lo && a < hi,
      from = drawn ? at(Math.max(a, lo)) : null,
      to = drawn ? at(Math.min(b, hi)) : null;
    return {
      x: off ? (off + 1) / 2 : at(m.est),
      from,
      to,
      open: [drawn && a < lo, drawn && b > hi],
      off,
      filled: m.sure,
    };
  };

  // A number stands closer to its own axis than to the next one.
  const NEAR = 8,
    APART = 28;
  /** The grid tracks of the axes, each a plot and its number: equal plots, numbers as wide as they need. */
  OB.compareTracks = (axes) =>
    axes.map((a, i) => ({ plot: 'minmax(0,1fr)', number: NEAR + a.room + (i < axes.length - 1 ? APART : 0) }));

  /**
   * The rows of a suite against one baseline role, by task set: [{ id, title, rows, more }], where
   * `more` holds the pairs that missed tasks. A row's
   * `coverage` is "7/51" where the two sides share only some of the tasks, else ''. `pairRuns` and `baselineRuns` are
   * "44/264 runs" where that side is one batch of the runs its row in the other sections pools, else ''.
   */
  const batch = (b) => (b ? `${f.int(b.runs)}/${f.plural(b.entry_runs, 'run')}` : '');
  OB.compareRows = (suite, vs) => {
    const all = OB.comparisons(suite, vs);
    return OB.groups(suite)
      .map((g) => {
        const notes = OB.notes(g.entries);
        const mine = all
          .filter((r) => r.pair?.task_set === g.id)
          .map((r) => ({
            ...r,
            pairNote: notes.get(OB.key(r.pair)),
            baselineNote: notes.get(OB.key(r.baseline)),
            partial: !OB.isPrimary(suite, r.pair),
            coverage: r.c.common_tasks < g.tasks ? `${r.c.common_tasks}/${g.tasks}` : '',
            pairRuns: batch(r.c.pair_batch),
            baselineRuns: batch(r.c.baseline_batch),
          }));
        const rows = mine.filter((r) => !r.partial),
          more = mine.filter((r) => r.partial);
        return { id: g.id, title: g.title, rows, more };
      })
      .filter((g) => g.rows.length + g.more.length);
  };
  /** Whether "Full coverage only" would hide some of these rows and leave some. */
  OB.compareDivides = (groups) => groups.some((g) => g.rows.length) && groups.some((g) => g.more.length);
  /** The baseline roles that a suite has comparisons for. */
  OB.compareRoles = (suite) => OB.ROLES.filter((r) => OB.comparisons(suite, r.value).length);
  /** The axes a suite needs: the judges' only where some comparison of the suite was judged, whatever the role. */
  OB.compareAxes = (suite) => OB.COMPARE_AXES.filter((a) => OB.comparisons(suite).some((r) => a.of(r.c)));
  if (typeof document === 'undefined') return;
  const { h, s } = OB;

  const share = (v) => `${(100 * v).toFixed(2)}%`;
  const interval = (ci, format) => (ci ? `${format(ci[0])} to ${format(ci[1])}` : null);
  const tip =
    ({ c, pair, baseline, pairNote, baselineNote }, clipped) =>
    () => {
      const r = c.resolved_rate,
        k = c.cost_usd && OB.compareCost(c.cost_usd),
        p = c.judged?.[0]?.preference;
      const cell = (v, ci) => h('td', null, v, ci ? h('small', { text: ci }) : null);
      // The judges often saw fewer tasks than the tests graded, so each measure names its own count.
      const line = (id, name, ...cells) =>
        h(
          'tr',
          null,
          h(
            'th',
            { scope: 'row' },
            name,
            h('small', { text: f.plural(OB.COMPARE_AXES.find((a) => a.id === id).tasks(c), 'task') }),
          ),
          cells,
        );
      // A side can be one batch of the runs that its row in the other sections pools.
      const batches = [
        ['Pair', c.pair_batch],
        ['Single', c.baseline_batch],
      ]
        .filter(([, b]) => b)
        .map(([side, b]) => `${side}: ${f.int(b.runs)} of its ${f.plural(b.entry_runs, 'run')}. `)
        .join('');
      const name = (e, note, before = '') => [OB.target(e), before, OB.label(e), note ? ` · ${note}` : ''];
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
            r
              ? line(
                  'resolved',
                  'Resolved',
                  cell(f.pct(r.pair)),
                  cell(f.pct(r.baseline)),
                  cell(OB.compareDiff(r), interval(r.ci95, f.points)),
                )
              : null,
            p
              ? line(
                  'judged',
                  'Preferred',
                  cell(f.pct(p.pair, 0), p.ci95 ? f.range(p.ci95) : null),
                  cell(f.pct(1 - p.pair, 0)),
                  cell(null),
                )
              : null,
            k
              ? line(
                  'cost',
                  'Cost',
                  cell(k.pair),
                  cell(k.baseline),
                  cell(k.diff, interval(c.cost_usd.ci95, f.signedUsd)),
                )
              : null,
          ),
        ),
        h('div', {
          class: 'tip-n',
          text: `${batches}Filled only when the ${OB.fmt.pct(OB.data.bootstrap.level, 0)} interval excludes a tie.${clipped ? ' Arrow: past the axis.' : ''}`,
        }),
      );
    };

  // An open end is a chevron. An estimate past the axis is a triangle at its edge, filled or hollow like a dot.
  const end = (side, beside) =>
    s(
      'svg',
      { class: `cp-end ${side}${beside ? ' beside' : ''}`, viewBox: '0 0 5 9', width: 5, height: 9 },
      s('path', { d: 'M.75 .75L4.25 4.5L.75 8.25' }),
    );
  const past = (side) =>
    s('svg', { class: `cp-off ${side}`, viewBox: '0 0 8 10', width: 8, height: 10 }, s('path', { d: 'M1 1L7 5L1 9Z' }));
  const cell = (axis, row, k) => {
    if (!k) return h('span', { class: 'cp-cell none' }, h('span', { class: 'cp-axis' }), h('span', { class: 'cp-v' }));
    const cls = ['cp-cell', k.filled && 'sure', k.from == null && 'bare'].filter(Boolean).join(' ');
    return h(
      'span',
      { class: cls },
      h(
        'span',
        { class: 'cp-axis' },
        h(
          'span',
          { class: 'cp-in' },
          k.off ? past(k.off < 0 ? 'l' : 'r') : h('span', { class: 'cp-dot', style: { left: share(k.x) } }),
          k.from == null
            ? null
            : h('span', {
                class: `cp-ci${k.open[0] || k.off < 0 ? ' ol' : ''}${k.open[1] || k.off > 0 ? ' or' : ''}`,
                style: { '--from': share(k.from), '--to': share(k.to), '--x': share(k.x) },
              }),
          k.open[0] && k.off >= 0 ? end('l', k.x < 0.05) : null,
          k.open[1] && k.off <= 0 ? end('r', k.x > 0.95) : null,
        ),
      ),
      h('span', { class: 'cp-v' }, h('span', { class: 'sr', text: `${axis.about}: ` }), axis.text(row.c)),
    );
  };
  const line = (row, axes, domains) => {
    const marks = axes.map((a, i) => {
      const m = a.of(row.c);
      return m && OB.compareMark(m, domains[i]);
    });
    return OB.tip(
      h(
        'li',
        {
          class: `cp-row p-${OB.provider(row.pair.planner)}${row.partial ? ' part' : ''}`,
          'data-cfg': OB.key(row.pair),
          'data-cfg-in': OB.key(row.baseline),
          tabindex: '0',
        },
        h(
          'span',
          { class: 'cp-name' },
          OB.pairLabel(row.pair, [row.pairNote, row.pairRuns].filter(Boolean).join(' · ')),
          h(
            'span',
            { class: 'cp-vs' },
            h('span', { text: 'vs' }),
            OB.pairLabel(row.baseline, row.baselineNote),
            row.coverage
              ? h('span', { class: 'note cp-cov' }, row.coverage, h('span', { class: 'sr', text: ' tasks' }))
              : null,
            row.baselineRuns ? h('span', { class: 'note cp-cov nw', text: row.baselineRuns }) : null,
          ),
        ),
        axes.map((a, i) => cell(a, row, marks[i])),
      ),
      tip(
        row,
        marks.some((k) => k && (k.off || k.open.some(Boolean))),
      ),
    );
  };

  const head = (axes, title) =>
    h(
      'div',
      { class: 'cp-head' },
      title,
      axes.map((a, i) =>
        h(
          'div',
          { class: 'cp-h', 'aria-hidden': 'true', style: { '--i': i, '--num': `${a.room}px` } },
          h('div', { class: 'cp-title' }, a.label, a.unit ? h('span', { class: 'note', text: ` ${a.unit}` }) : null),
          h('div', { class: 'cp-ends' }, h('span', { text: 'single' }), h('span', { text: 'pair' })),
        ),
      ),
    );
  const scale = (axes, domains) =>
    h(
      'div',
      { class: 'cp-scale', 'aria-hidden': 'true' },
      axes.map((a, i) =>
        h(
          'div',
          { class: 'cp-ticks', style: { '--i': i } },
          [domains[i][0], a.mid, domains[i][1]].map((v) => h('span', { text: v === 0 && !a.domain ? '0' : a.tick(v) })),
        ),
      ),
    );

  let root, control, coverage;
  const draw = (state, data) => {
    const suite = OB.suite(data, state.suite);
    const roles = OB.compareRoles(suite),
      role = roles.find((r) => r.value === state.vs) ?? roles[0];
    control.setOptions(roles.map(({ value, label }) => ({ value, label })));
    control.set(role?.value);
    control.el.hidden = roles.length < 2;
    const all = role ? OB.compareRows(suite, role.value) : [],
      divides = OB.compareDivides(all);
    coverage.update(divides);
    if (!role) return root.replaceChildren();
    const groups = all
        .map((g) => (divides && state.full ? { ...g, more: [] } : g))
        .filter((g) => g.rows.length + g.more.length),
      axes = OB.compareAxes(suite);
    const panels = groups.map((g, i) => {
      const title = g.title ? h('h3', { class: 'group', text: g.title }) : null;
      const domains = axes.map((a) => OB.compareScale(a, g)),
        name = [suite.short, g.title].filter(Boolean).join(', ');
      return h(
        'div',
        { class: 'cp-set' },
        i === 0 ? head(axes, title) : title,
        h(
          'ol',
          { class: 'cp', 'aria-label': `${name}: pair vs ${role.role}` },
          g.rows.map((r) => line(r, axes, domains)),
          g.more.length
            ? h(
                'li',
                { class: `cp-more${g.rows.length ? '' : ' first'}` },
                h(
                  'ol',
                  null,
                  g.more.map((r) => line(r, axes, domains)),
                ),
              )
            : null,
        ),
        scale(axes, domains),
      );
    });
    root.replaceChildren(
      h(
        'div',
        {
          class: 'cp-all',
          style: {
            '--n': axes.length,
            '--axes': OB.compareTracks(axes)
              .map((k) => `${k.plot} ${k.number}px`)
              .join(' '),
          },
        },
        panels,
      ),
    );
  };
  OB.register({
    id: 'compare',
    mount(el, { controls }) {
      root = el;
      control = OB.segmented({
        label: 'Compare the pair with',
        options: [],
        value: null,
        onChange: (vs) => OB.set({ vs }),
      });
      coverage = OB.coverageSwitch();
      controls.append(coverage.el, control.el);
    },
    update(state, changed, { data }) {
      if (['mount', 'suite', 'vs', 'full'].some((k) => changed.has(k))) draw(state, data);
    },
  });
})(globalThis.OB);
