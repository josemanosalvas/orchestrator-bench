// All results: every configuration of the suite in one sortable table.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  const metric = (id) => OB.METRICS.find((m) => m.value === id).of;
  /** The columns: { key, label, of(entry), first }, where `first` is the direction a first click sorts in. No `of`: not sortable. */
  OB.COLUMNS = [
    { key: 'rank', label: '#', of: (e, rank) => rank?.n, first: 'asc' },
    { key: 'name', label: 'Configuration', of: (e) => OB.label(e), first: 'asc' },
    { key: 'resolved', label: 'Resolved', of: metric('resolved'), first: 'desc' },
    {
      key: 'score',
      label: 'Tests',
      title: 'Share of tests passed, mean of the runs',
      of: metric('score'),
      first: 'desc',
    },
    {
      key: 'judge',
      label: 'Judge',
      title: 'Mean judge score, in one panel or round',
      of: metric('judge'),
      first: 'desc',
    },
    { key: 'cost', label: 'Cost', title: 'Mean cost per task', of: metric('cost'), first: 'asc' },
    { key: 'median', label: 'Median', title: 'Median cost per run', of: (e) => e.median_cost_usd, first: 'asc' },
    {
      key: 'split',
      label: 'Split',
      title: 'Planner’s share of the cost',
      of: (e) => OB.costShares(e)?.[0].share,
      first: 'desc',
    },
    {
      key: 'input',
      label: 'Input',
      title: 'Input tokens per task, not read from the cache',
      of: (e) =>
        e.tokens?.uncached_input == null || e.tokens.cache_write == null
          ? null
          : e.tokens.uncached_input + e.tokens.cache_write,
      first: 'asc',
    },
    {
      key: 'cached',
      label: 'Cached',
      title: 'Input tokens per task, read from the cache',
      of: (e) => e.tokens?.cache_read,
      first: 'asc',
    },
    { key: 'output', label: 'Output', title: 'Output tokens per task', of: (e) => e.tokens?.output, first: 'asc' },
    { key: 'time', label: 'Time', title: 'Median wall clock', of: metric('time'), first: 'asc' },
    { key: 'runs', label: 'Runs', title: 'Runs, and trials per task', of: (e) => e.runs, first: 'desc' },
    { key: 'coverage', label: 'Tasks', of: (e) => e.tasks, first: 'desc' },
    { key: 'flags', label: 'Flags', of: (e) => e.flags.length, first: 'asc' },
  ];
  /** The columns a suite fills: scores and judges only where some row has one. */
  OB.columns = (suite) =>
    OB.COLUMNS.filter((c) => !['score', 'judge'].includes(c.key) || suite.entries.some((e) => c.of(e) != null));

  /** The cost of a configuration with two models by role (see OB.splitParts), first the model that starts. Null for a single model. */
  OB.costShares = (entry) => {
    const parts = OB.splitParts(entry, 'cost');
    return parts?.length > 1 ? parts : null;
  };
  /** The column a suite's table is ordered by until the reader sorts it: the metric its leaderboard opens on. */
  OB.defaultSort = (suite) => {
    const key = OB.defaultMetric(suite);
    return { key, dir: OB.COLUMNS.find((c) => c.key === key).first };
  };
  /**
   * The table's rows by task set: [{ title, ranks, blocks: [entries] }], first the ranked (or, in a post-hoc subset, the
   * complete) rows, then the partial ones. Without a sort they are the leaderboard's, in its order. `ranks` maps an entry's
   * key to its place there. Sorting stays inside a block, so partial coverage never rises above a rank.
   */
  OB.resultRows = (suite, sort = null) =>
    OB.leaderboard(suite, OB.metric(suite, null)).map((g) => {
      const ranks = new Map([...g.rows, ...g.more].map((r) => [r.key, r.rank]));
      const col = sort && OB.COLUMNS.find((c) => c.key === sort.key),
        dir = sort?.dir === 'desc' ? -1 : 1,
        of = (e) => col.of(e, ranks.get(OB.key(e)));
      const order = (a, b) => {
        const x = of(a),
          y = of(b);
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        return dir * (typeof x === 'string' ? (x < y ? -1 : x > y ? 1 : 0) : x - y);
      };
      const blocks = [g.rows, g.more].map((rows) => rows.map((r) => r.entry)).filter((b) => b.length);
      return {
        title: g.title,
        ranks,
        entries: blocks.flat(),
        blocks: blocks.map((b) => (col ? [...b].sort(order) : b)),
      };
    });
  if (typeof document === 'undefined') return;
  const { h } = OB;

  const split = (entry) => {
    const parts = OB.costShares(entry);
    return parts && h('span', { class: 'split' }, OB.splitBar(parts));
  };
  const trials = ({ min, max }) => `×${min === max ? min : `${min}–${max}`}`;
  const cells = {
    rank: (e, note, rank) => (rank ? `${rank.tie ? '=' : ''}${rank.n}` : f.none),
    name: (e, note) => OB.pairLabel(e, note),
    resolved: (e) => [f.pct(e.resolved_rate_tasks.value), h('small', { text: f.range(e.resolved_rate_tasks.ci95) })],
    score: (e) => f.pct(e.score),
    judge: (e) => f.score(e.judged_score?.mean),
    cost: (e) =>
      OB.valueText(
        OB.METRICS.find((m) => m.value === 'cost'),
        e,
      ),
    median: (e) => `${e.price_assumed ? '~' : ''}${f.usd(e.median_cost_usd)}`,
    split,
    input: (e) => f.tokens(OB.COLUMNS.find((c) => c.key === 'input').of(e)),
    cached: (e) => f.tokens(e.tokens?.cache_read),
    output: (e) => f.tokens(e.tokens?.output),
    time: (e) => f.time(e.wall_clock_s?.median),
    runs: (e) => [f.int(e.runs), h('small', { text: trials(e.trials_per_task) })],
    coverage: (e) => e.coverage,
  };

  /**
   * Empties the column that the names cover in part: "$0.69" without its first digits would be another number. The
   * header row tells where the columns are, and its padding is the room before a column's longest number.
   */
  const cover = () => {
    const [, name, ...rest] = scroll.querySelectorAll('thead th');
    const stays = getComputedStyle(name).position === 'sticky',
      edge = name.getBoundingClientRect().right;
    const cut = stays
      ? rest.find((th) => {
          const r = th.getBoundingClientRect();
          return r.left + parseFloat(getComputedStyle(th).paddingLeft) < edge - 0.5 && r.right > edge;
        })
      : null;
    const key = cut?.className.match(/c-\w+/)[0] ?? '';
    if (key === covered) return;
    covered = key;
    for (const el of scroll.querySelectorAll('.covered')) el.classList.remove('covered');
    if (key) for (const el of scroll.querySelectorAll(`.${key}`)) el.classList.add('covered');
  };
  let scroll,
    fade,
    all,
    sort = null,
    covered = '';
  const opened = new Set();
  const draw = (state, data) => {
    const suite = OB.view(data, state),
      cols = OB.columns(suite),
      active = sort ?? OB.defaultSort(suite);
    const onSort = (c) => () => {
      const second = c.first === 'asc' ? 'desc' : 'asc';
      sort =
        active.key !== c.key
          ? { key: c.key, dir: c.first }
          : active.dir === c.first
            ? { key: c.key, dir: second }
            : null;
      draw(OB.state, data);
      scroll.querySelector(`[data-sort="${c.key}"]`).focus({ preventScroll: true });
    };
    const head = h(
      'tr',
      null,
      cols.map((c) =>
        h(
          'th',
          {
            scope: 'col',
            class: `c-${c.key}`,
            'aria-sort': active.key === c.key ? (active.dir === 'asc' ? 'ascending' : 'descending') : null,
          },
          h(
            'button',
            { type: 'button', 'data-sort': c.key, title: c.title, on: { click: onSort(c) } },
            c.label,
            OB.icon('sort', 10),
          ),
        ),
      ),
    );
    const flags = (e) => {
      const key = OB.key(e);
      return h(
        'button',
        {
          type: 'button',
          class: 'flag-btn',
          'aria-expanded': String(opened.has(key)),
          'aria-label': `${f.plural(e.flags.length, 'flag')}: ${OB.label(e)}`,
          'data-flags': key,
          on: {
            click: () => {
              if (!opened.delete(key)) opened.add(key);
              draw(OB.state, data);
              scroll.querySelector(`[data-flags="${CSS.escape(key)}"]`).focus({ preventScroll: true });
            },
          },
        },
        e.flags.length,
        OB.icon('down', 10),
      );
    };
    const row = (e, note, rank, partial) => [
      OB.tip(
        h(
          'tr',
          { class: `p-${OB.provider(e.planner)}${partial ? ' part' : ''}`, 'data-cfg': OB.key(e) },
          cols.map((c) =>
            h(
              c.key === 'name' ? 'th' : 'td',
              { class: `c-${c.key}`, scope: c.key === 'name' ? 'row' : null },
              c.key === 'flags' ? (e.flags.length ? flags(e) : null) : cells[c.key](e, note, rank),
            ),
          ),
        ),
        () => OB.entryTip(e, 'row'),
      ),
      opened.has(OB.key(e))
        ? h(
            'tr',
            { class: 'flag-row' },
            h(
              'td',
              { colspan: cols.length },
              h(
                'ul',
                null,
                e.flags.map((x) => h('li', { text: x.text })),
              ),
            ),
          )
        : null,
    ];
    // The scroller stays, and with it the place the reader scrolled to.
    scroll.replaceChildren(
      h(
        'table',
        { class: 'res' },
        h('thead', null, head),
        OB.resultRows(suite, sort).flatMap((g) => {
          const notes = OB.notes(g.entries);
          return g.blocks.map((b, i) =>
            h(
              'tbody',
              null,
              g.title && !i
                ? h('tr', { class: 'set' }, h('th', { colspan: cols.length, scope: 'colgroup', text: g.title }))
                : null,
              b.map((e) => row(e, notes.get(OB.key(e)), g.ranks.get(OB.key(e)), !OB.isPrimary(suite, e))),
            ),
          );
        }),
      ),
    );
    fade();
    covered = '';
    cover();
    all.update(OB.suite(data, state.suite));
  };
  OB.register({
    id: 'results',
    mount(el, { controls }) {
      all = OB.allSwitch();
      controls.append(all.el);
      scroll = h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-labelledby': 'results-h' });
      fade = OB.fadeEdges(scroll);
      scroll.addEventListener('scroll', cover, { passive: true });
      el.append(scroll);
    },
    update(state, changed, { data }) {
      if (changed.has('suite')) {
        sort = null;
        opened.clear();
        scroll.scrollLeft = 0;
      }
      if (['mount', 'suite', 'all'].some((k) => changed.has(k))) draw(state, data);
      else if (changed.has('width')) {
        fade();
        cover();
      }
    },
  });
})(globalThis.OB);
