// Per task: a heat grid with one row per configuration and one column per task, easiest first,
// so that a row fills from the left as the bars above it do.
(function (OB) {
  'use strict';
  /**
   * What a configuration did on one task: { state, trials, resolved, share }. `state` is 'none' (not run, share null),
   * 'zero' (run and never resolved), 'some' or 'all'.
   */
  OB.taskCell = (entry, taskIndex) => {
    const [, trials = 0, resolved = 0] = entry.per_task?.find(([i]) => i === taskIndex) ?? [];
    if (!trials) return { state: 'none', trials: 0, resolved: 0, share: null };
    return {
      state: resolved === 0 ? 'zero' : resolved === trials ? 'all' : 'some',
      trials,
      resolved,
      share: resolved / trials,
    };
  };
  /** The tasks of a set as [{ index, task, share }], highest mean resolved share over the full-coverage rows first, ties by label. A partial row never moves a column. */
  OB.taskOrder = (suite, group) => {
    const rows = group.entries.filter((e) => OB.isPrimary(suite, e));
    return group.taskIndexes
      .map((index) => {
        const shares = rows.map((e) => OB.taskCell(e, index).share).filter((v) => v !== null);
        return {
          index,
          task: suite.tasks[index],
          share: shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : null,
        };
      })
      .sort(
        (a, b) =>
          (b.share ?? -1) - (a.share ?? -1) || (a.task.label < b.task.label ? -1 : a.task.label > b.task.label ? 1 : 0),
      );
  };
  /** A row's cells in the given task order, with its trials and how many of them resolved. */
  OB.taskRow = (entry, order) => {
    const cells = order.map((t) => OB.taskCell(entry, t.index)),
      sum = (k) => cells.reduce((n, c) => n + c[k], 0);
    return { cells, trials: sum('trials'), resolved: sum('resolved') };
  };
  /** The grids of a suite, one per task set: the leaderboard's rows in its order, each with its cells. None where every cell of the suite is the same. */
  OB.taskGrids = (suite, metric) => {
    const sets = new Map(OB.groups(suite).map((g) => [g.id, g]));
    const grids = OB.leaderboard(suite, metric).map((g) => {
      const order = OB.taskOrder(suite, sets.get(g.id)),
        row = (r) => ({ ...r, ...OB.taskRow(r.entry, order) });
      return { id: g.id, title: g.title, order, rows: g.rows.map(row), more: g.more.map(row) };
    });
    const states = new Set(grids.flatMap((g) => [...g.rows, ...g.more]).flatMap((r) => r.cells.map((c) => c.state)));
    return states.size > 1 || states.has('some') ? grids : [];
  };
  /** The opacity of a cell. A task resolved in every trial stands clear of one that failed once. */
  OB.cellInk = (share) => (share === 1 ? 1 : 0.18 + 0.6 * share);
  const NAME = 316,
    SMALLEST = 7,
    THINNEST = 6,
    LARGEST = 24;
  /**
   * The layout of a grid of `n` tasks in `width` px: { stacked, few, lines, pitch, gap }. Cells are whole pixels, capped. Where
   * they do not fit beside the names they take a line of their own, or several `lines` of one length, so every task is always in view. Where
   * the cap leaves the grid short of the page's edge (`few` tasks), the count follows the last cell instead of standing at that edge.
   */
  OB.taskLayout = (width, n) => {
    const beside = Math.floor((width - NAME - 158) / n),
      stacked = width <= 712 || beside < SMALLEST; // 158: the rank, the count and the gaps.
    let lines = 1;
    while (stacked && Math.floor(width / Math.ceil(n / lines)) < THINNEST) lines++;
    const pitch = Math.min(LARGEST, stacked ? Math.floor(width / Math.ceil(n / lines)) : beside);
    return { stacked, few: !stacked && beside > LARGEST, lines, pitch, gap: pitch > 14 ? 3 : pitch > 7 ? 2 : 1 };
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  const count = (c) => `${OB.fmt.int(c.resolved)}/${OB.fmt.int(c.trials)}`;
  const cell = (c, { task }) =>
    OB.tip(
      h('span', {
        class: `tk-cell ${c.state}`,
        role: 'gridcell',
        tabindex: '-1',
        'aria-label': `${task.label}: ${c.state === 'none' ? 'not run' : count(c)}`,
        style: c.share ? { '--a': OB.cellInk(c.share).toFixed(2) } : null,
      }),
      () => ({
        title: task.label,
        rows: [
          ['Resolved', c.state === 'none' ? 'not run' : count(c)],
          task.owner ? ['Owner', task.owner] : null,
        ].filter(Boolean),
      }),
    );
  const line = (r, grid, muted) => {
    const { entry, rank } = r;
    const about = () => OB.entryTip(entry, 'resolved');
    const place = rank ? `${rank.tie ? '=' : ''}${rank.n}` : entry.ranked ? OB.fmt.none : entry.coverage;
    return OB.tip(
      h(
        'div',
        { class: `tk-row p-${OB.provider(entry.planner)}${muted ? ' part' : ''}`, role: 'row', 'data-cfg': r.key },
        h('span', { class: `tk-rank${rank ? '' : ' cov'}`, role: 'gridcell', text: place }),
        OB.tip(h('span', { class: 'tk-name', role: 'rowheader', tabindex: '-1' }, OB.pairLabel(entry, r.note)), about),
        h(
          'span',
          { class: 'tk-cells', role: 'presentation' },
          r.cells.map((c, i) => cell(c, grid.order[i])),
        ),
        h(
          'span',
          { class: 'tk-n', role: 'gridcell', 'aria-label': `${count(r)} resolved` },
          OB.fmt.int(r.resolved),
          h('span', { class: 'muted', text: `/${OB.fmt.int(r.trials)}` }),
        ),
      ),
      about,
    );
  };

  /** Lights the column of the cell the tooltip is about by moving one band, so nothing is redrawn. */
  const lightColumn = (root, target) => {
    const cell = target?.closest('.tk-cell');
    for (const band of root.querySelectorAll('.tk-band')) {
      band.hidden = !cell || !band.parentNode.contains(cell);
      if (!band.hidden)
        band.style.left = `${cell.getBoundingClientRect().left - band.parentNode.getBoundingClientRect().left}px`;
    }
  };
  /** One tab stop per grid; the arrow keys move over its names and cells. */
  const arrows = (el) => {
    const rows = [...el.querySelectorAll('.tk-row')].map((r) => [...r.querySelectorAll('.tk-name, .tk-cell')]);
    let at = rows[0][0];
    at.tabIndex = 0;
    el.addEventListener('focusin', (e) => {
      if (e.target.matches('.tk-name, .tk-cell')) {
        at.tabIndex = -1;
        at = e.target;
        at.tabIndex = 0;
      }
    });
    el.addEventListener('keydown', (e) => {
      const y = rows.findIndex((r) => r.includes(e.target));
      if (y < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      const x = rows[y].indexOf(e.target),
        end = rows[y].length - 1;
      const to = {
        ArrowRight: [y, Math.min(end, x + 1)],
        ArrowLeft: [y, Math.max(0, x - 1)],
        ArrowDown: [Math.min(rows.length - 1, y + 1), x],
        ArrowUp: [Math.max(0, y - 1), x],
        Home: [y, 0],
        End: [y, end],
      }[e.key];
      if (!to) return;
      e.preventDefault();
      rows[to[0]][to[1]].focus();
    });
  };

  const figure = (suite, grid, width) => {
    const { stacked, few, lines, pitch, gap } = OB.taskLayout(width, grid.order.length);
    // Three digits on both sides, as in 156/157, need a wider first column.
    const wide = [...grid.rows, ...grid.more].some((r) => !r.rank && r.entry.coverage.length > 5);
    const band = h('div', { class: 'tk-band', 'aria-hidden': 'true', hidden: true });
    const el = h(
      'div',
      {
        class: `tk${stacked ? ' stacked' : ''}${few ? ' few' : ''}${lines > 1 ? ' lines' : ''}${wide ? ' wide' : ''}`,
        role: 'grid',
        'aria-label': `${grid.title || suite.short}, resolved trials per task, easiest first`,
        style: {
          '--p': `${pitch}px`,
          '--g': `${gap}px`,
          '--n': grid.order.length,
          '--l': lines,
          '--row': Math.ceil(grid.order.length / lines),
        },
      },
      h(
        'div',
        { class: 'tk-in', role: 'presentation' },
        band,
        grid.rows.map((r) => line(r, grid, false)),
        grid.more.length
          ? h(
              'div',
              { class: 'tk-more', role: 'rowgroup' },
              grid.more.map((r) => line(r, grid, true)),
            )
          : null,
      ),
    );
    arrows(el);
    return el;
  };
  const swatch = (state, share) =>
    h('span', { class: `tk-cell ${state}`, style: share ? { '--a': OB.cellInk(share) } : null });
  const key = (missing) =>
    h(
      'div',
      { class: 'tk-key' },
      h(
        'span',
        null,
        OB.fmt.pct(0),
        h(
          'span',
          { class: 'tk-ramp', 'aria-hidden': 'true' },
          swatch('zero'),
          [1 / 3, 2 / 3].map((v) => swatch('some', v)),
          swatch('all', 1),
        ),
        `${OB.fmt.pct(1)} of trials resolved`,
      ),
      missing
        ? h('span', null, h('span', { class: 'tk-ramp', 'aria-hidden': 'true' }, swatch('none')), 'not run')
        : null,
    );

  let root, legend;
  const draw = (state, ctx) => {
    const suite = OB.view(ctx.data, state);
    const grids = OB.taskGrids(suite, OB.metric(suite, state.metric));
    const width = ctx.width();
    const shown = grids.flatMap((g) => [...g.rows, ...g.more]);
    root.replaceChildren(
      ...grids.flatMap((g) =>
        [g.title ? h('h3', { class: 'group', text: g.title }) : null, figure(suite, g, width)].filter(Boolean),
      ),
    );
    legend.replaceChildren(...(grids.length ? [key(shown.some((r) => r.cells.some((c) => c.state === 'none')))] : []));
  };
  OB.register({
    id: 'tasks',
    mount(el, { controls }) {
      root = el;
      legend = h('span');
      controls.append(legend);
      OB.onTip((target) => lightColumn(el, target));
    },
    update(state, changed, ctx) {
      if (changed.has('fonts')) return;
      if (['mount', 'suite', 'metric', 'all', 'width'].some((k) => changed.has(k))) draw(state, ctx);
    },
  });
})(globalThis.OB);
