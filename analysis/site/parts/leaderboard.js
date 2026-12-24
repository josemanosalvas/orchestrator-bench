// The leaderboard: one bar per configuration, by the chosen metric.
(function (OB) {
  'use strict';
  /**
   * The rows of a suite by task set: [{ id, title, rows, more }]. `more` holds the rows of partial
   * coverage, which stand after the others. A row is { entry, key, note, value, ci, rank }, where rank is null outside the ranking
   * and { n, tie } inside it: the published rank for the resolved share, the position by value for the other metrics. A value that rests
   * on an assumed price has no rank and takes none from the others.
   */
  OB.leaderboard = (suite, metric) =>
    OB.groups(suite).map((g) => {
      const notes = OB.notes(g.entries);
      const row = (entry) => ({
        entry,
        key: OB.key(entry),
        note: notes.get(OB.key(entry)),
        value: metric.of(entry) ?? null,
        ci: metric.ci?.(entry) ?? null,
        rank: null,
      });
      const { primary, partial } = OB.ordered(suite, g.entries, metric);
      const rows = primary.map(row),
        more = partial.map(row);
      const ranked = rows.filter((r) => r.entry.ranked && r.value != null && !metric.assumed?.(r.entry));
      for (const r of ranked) {
        const n =
          metric.value === 'resolved'
            ? r.entry.rank
            : 1 + ranked.filter((x) => OB.byMetric(metric)(x.entry, r.entry) < 0).length;
        r.rank = { n, tie: false };
      }
      for (const r of ranked) r.rank.tie = ranked.some((x) => x !== r && x.rank.n === r.rank.n);
      return { id: g.id, title: g.title, judgedUnit: g.judgedUnit, rows, more };
    });
  /**
   * The value at the end of the track: the metric's own maximum, or the largest value. A partial row more than twice
   * as long as every full one does not count, or a few runs would flatten the rows that are ranked: its bar is cut.
   */
  OB.barMax = (metric, rows, more = []) => {
    const values = (list) => list.map((r) => r.value ?? 0),
      top = Math.max(0, ...values(rows));
    return metric.max ?? (Math.max(top, ...values(more).filter((v) => !top || v <= 2 * top)) || 1);
  };
  /** What stands for the partial rows without a value: "16 not judged · 4 by other judges", or '' for none. */
  OB.missingNote = (metric, rows) => {
    const entries = rows.filter((r) => r.value == null).map((r) => r.entry),
      other = metric.value === 'judge' ? entries.filter((e) => e.judged).length : 0,
      none = entries.length - other;
    return [
      none ? `${OB.fmt.int(none)} not ${metric.value === 'judge' ? 'judged' : 'reported'}` : '',
      other ? `${OB.fmt.int(other)} by other judges` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  /** Search after ranking so a match keeps both its place and the chart's scale. */
  OB.boardView = (suite, metric, query) => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const match = ({ entry, note }) => {
      if (!words.length) return true;
      const label = [OB.label(entry), OB.harness(entry), entry.mode, note, ...OB.roles(entry).map((r) => r.provider)]
        .join(' ')
        .toLowerCase();
      return words.every((word) => label.includes(word));
    };
    return OB.leaderboard(suite, metric)
      .map((g) => {
        const more = g.more.filter(match);
        return {
          ...g,
          max: OB.barMax(metric, g.rows, g.more),
          rows: g.rows.filter(match),
          more: more.filter((r) => r.value != null),
          missing: OB.missingNote(metric, more),
        };
      })
      .filter((g) => g.rows.length || g.more.length || g.missing);
  };

  // Count only rows the action can reveal. Partial runs may lack the chosen metric.
  OB.boardSearch = (data, state, query) => {
    const suite = OB.suite(data, state.suite);
    const view = OB.view(data, state);
    const metric = OB.metric(view, state.metric);
    const groups = OB.boardView(view, metric, query);
    const rows = (groups) => groups.flatMap((g) => [...g.rows, ...g.more]);
    const visible = rows(groups);
    let reveal = null;
    if (query.trim() && suite !== view) {
      const shown = new Set(view.entries.map(OB.key));
      const hidden = (m) => rows(OB.boardView(suite, m, query)).filter((r) => !shown.has(r.key)).length;
      const count = hidden(metric);
      if (count) reveal = { count, metric: metric.value };
      else if (!visible.length && metric.value !== 'resolved') {
        const resolved = hidden(OB.metric(suite, 'resolved'));
        if (resolved) reveal = { count: resolved, metric: 'resolved' };
      }
    }
    return { suite: view, metric, groups, visible, reveal };
  };

  /** Export exactly the displayed rows, with the underlying values before display rounding. */
  OB.boardCsv = (suite, metric, groups) => {
    const rows = groups.flatMap((g) =>
      [...g.rows, ...g.more].map(({ entry: e, rank, note }) => [
        suite.id,
        g.id,
        metric.value,
        rank?.n,
        OB.label(e),
        note,
        OB.harness(e),
        ...e.coverage.split('/').map(Number),
        e.runs,
        e.resolved_rate_tasks?.value,
        ...(e.resolved_rate_tasks?.ci95 ?? [null, null]),
        e.score,
        e.judged_score?.mean,
        e.judged_score?.unit,
        e.cost_per_task_usd,
        Boolean(e.price_assumed),
        e.tokens?.total,
        e.wall_clock_s?.median,
        e.entry,
      ]),
    );
    const field = (v) => (typeof v === 'string' ? '"' + v.replaceAll('"', '""') + '"' : v);
    return (
      [
        'suite,task_set,rank_by,rank,configuration,note,harness,tasks_run,tasks_total,runs,resolved_rate,ci95_low,ci95_high,tests_passed_rate,judge_score,judge_unit,cost_per_task_usd,price_assumed,tokens,median_seconds,entry',
        ...rows.map((r) => r.map(field).join(',')),
      ].join('\r\n') + '\r\n'
    );
  };
  // Use the same ordering as the table, within one task set and before text search.
  OB.highlights = (rows) => {
    const ranked = rows.map((r) => r.entry).filter((e) => e.ranked);
    return OB.METRICS.filter((m) => ['resolved', 'cost', 'time'].includes(m.value)).map((metric) => {
      const by = OB.byMetric(metric);
      const ordered = ranked.filter((e) => metric.of(e) != null && !metric.assumed?.(e)).sort(by);
      const winners = ordered.filter((e) => by(e, ordered[0]) === 0);
      return { metric, winners, runnerUp: ordered[1] };
    });
  };

  if (typeof document === 'undefined') return;
  const { h } = OB;

  const bar = (row, metric, max) => {
    const at = (v) => `${(100 * Math.min(1, v / max)).toFixed(2)}%`;
    const { value: v, ci } = row,
      parts = metric.parts?.(row.entry);
    return h(
      'span',
      { class: `lb-bar${v == null ? ' none' : v > max ? ' cut' : ''}` },
      v == null
        ? null
        : [
            // A cut bar keeps its scale: what is past the track is clipped, so a planner's part is as long as its cost.
            h(
              'span',
              { class: `lb-fill${parts ? ' split' : ''}`, style: { width: at(v) } },
              parts ? OB.splitBar(parts, { width: OB.splitWidth(v, max) }) : null,
            ),
            ci
              ? h('span', {
                  class: 'lb-ci',
                  style: { left: at(ci[0]), width: `${(100 * (Math.min(1, ci[1] / max) - ci[0] / max)).toFixed(2)}%` },
                })
              : null,
          ],
    );
  };
  const line = (row, metric, max, muted, extra) => {
    const { entry, rank } = row;
    const place = rank ? `${rank.tie ? '=' : ''}${rank.n}` : muted || !entry.ranked ? entry.coverage : OB.fmt.none;
    const cell = (cls, name, text) => h('span', { class: cls }, h('span', { class: 'sr', text: name + ' ' }), text);
    return OB.tip(
      h(
        'li',
        { class: `lb-row p-${OB.provider(entry.planner)}${muted ? ' part' : ''}`, 'data-cfg': row.key, tabindex: '0' },
        h(
          'span',
          { class: 'lb-first' },
          picker.pick(entry),
          cell(`lb-rank${rank ? '' : ' cov'}`, rank ? 'Rank' : 'Coverage', place),
        ),
        OB.pairLabel(entry, row.note),
        bar(row, metric, max),
        cell('lb-v', metric.label, OB.valueText(metric, entry)),
        metric.ci ? cell('lb-i', 'Confidence interval', OB.fmt.range(row.ci)) : null,
        extra.map((m, i) => cell(`lb-extra extra-${i}`, m.label, OB.valueText(m, entry))),
        cell('lb-runs', 'Runs', OB.fmt.int(entry.runs)),
      ),
      () => OB.entryTip(entry, metric.value),
    );
  };

  let root, control, search, status, download, picker;
  const labels = { resolved: 'Top solve rate', cost: 'Lowest cost', time: 'Fastest' };
  const summary = (suite, rows) => {
    const highlights = OB.highlights(rows);
    const { winners, runnerUp: b } = highlights[0];
    const a = winners[0];
    if (!a) return null;
    const ci = b && OB.resolutionGap(suite, a, b);
    const lead = winners.length > 1 ? 'Tied' : !ci ? null : OB.uncertain(ci) ? 'No clear lead' : 'See gap';
    const notes = new Map(rows.map((r) => [r.entry, r.note]));
    const item = ({ metric: m, winners }) => {
      const [winner] = winners;
      const name = winners.map((e) => [OB.label(e), notes.get(e)].filter(Boolean).join(' · ')).join(', ');
      const tie = winners.length > 1;
      return h(
        'div',
        { class: 'lb-best', title: [m.value === 'time' ? 'Median time' : m.label, name].filter(Boolean).join(' · ') },
        h(
          'div',
          { class: 'lb-stat' },
          OB.icon(m.value === 'resolved' ? 'target' : m.value),
          h('span', { text: labels[m.value] }),
          m.value === 'resolved' && lead
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'lb-gap',
                  'aria-haspopup': 'dialog',
                  title: 'Compare the top two by solve rate',
                  'aria-label': lead + '. Compare the top two by solve rate',
                  on: { click: () => picker.open(a, b) },
                },
                lead,
                OB.icon('arrow', 13),
              )
            : null,
          h('strong', { text: winner ? OB.valueText(m, winner) : OB.fmt.none }),
        ),
        !winner
          ? 'No ranked data'
          : tie
            ? OB.fmt.plural(winners.length, 'configuration') + (m.value === 'resolved' ? '' : ' tied')
            : OB.pairLabel(winner, notes.get(winner)),
      );
    };
    return h(
      'div',
      { class: 'lb-highlights', 'aria-label': 'Ranked configurations', role: 'group' },
      highlights.map(item),
    );
  };
  const draw = (state, data) => {
    const { suite, metric, groups, visible, reveal } = OB.boardSearch(data, state, search.value);
    const roles = metric.parts ? OB.splitRoles(visible.map((r) => r.entry)) : [];
    const extra = OB.METRICS.filter((m) => ['resolved', 'cost', 'time'].includes(m.value) && m !== metric).slice(-2);
    const list = (rows, muted, max) =>
      h(
        'ol',
        {
          class: `lb${muted ? ' lb-more' : ''}`,
          'aria-label': `${suite.short}, ${metric.label}${muted ? ', partial coverage' : ''}`,
        },
        rows.map((r) => line(r, metric, max, muted, extra)),
      );
    const head = () =>
      h(
        'div',
        { class: 'lb-head', 'aria-hidden': 'true' },
        h('span', { text: '#' }),
        h('span', { text: 'Configuration' }),
        h(
          'span',
          { class: 'lb-track' },
          metric.value === 'time' ? 'Median time' : metric.label,
          metric.best === 'high' ? ' ↓' : ' ↑',
        ),
        metric.ci
          ? h('span', {
              class: 'lb-i',
              text: `${OB.fmt.pct(data.bootstrap.level, 0)} CI`,
              title: 'Confidence interval',
            })
          : null,
        extra.map((m, i) =>
          h('span', { class: `lb-extra extra-${i}`, text: m.value === 'time' ? 'Median time' : m.label }),
        ),
        h('span', { class: 'lb-runs', text: 'Runs' }),
        roles.length ? OB.splitKey(roles) : null,
      );
    root.classList.toggle('has-ci', Boolean(metric.ci));
    root.replaceChildren(
      ...groups.flatMap((g) =>
        [
          g.title ? h('h3', { class: 'group', text: g.title }) : null,
          search.value.trim() ? null : summary(suite, g.rows),
          g.rows.length || g.more.length ? head() : null,
          g.rows.length ? list(g.rows, false, g.max) : null,
          g.more.length ? h('p', { class: 'lb-part', text: 'Partial coverage · tasks run / total' }) : null,
          g.more.length ? list(g.more, true, g.max) : null,
          g.missing ? h('p', { class: 'lb-missing', text: g.missing }) : null,
        ].filter(Boolean),
      ),
    );
    status.textContent = search.value.trim() && visible.length ? OB.fmt.plural(visible.length, 'row') : '';
    if (reveal) {
      const matches = reveal.count === 1 ? 'match' : 'matches';
      const changeMetric = reveal.metric !== metric.value;
      status.append(
        h(
          'button',
          {
            type: 'button',
            class: 'lb-reveal',
            on: {
              click: () => {
                OB.set({ all: true, metric: changeMetric ? reveal.metric : state.metric });
                search.focus({ preventScroll: true });
              },
            },
          },
          `Show ${OB.fmt.int(reveal.count)} hidden ${matches}${changeMetric ? ' by solve rate' : ''}`,
          OB.icon('arrow', 14),
        ),
      );
    } else if (!groups.length) status.textContent = 'No matches.';
    download.disabled = !visible.length;
    download.onclick = () => {
      const blob = new Blob([OB.boardCsv(suite, metric, groups)], { type: 'text/csv;charset=utf-8' });
      const href = URL.createObjectURL(blob);
      h('a', { href, download: `${suite.id}-${metric.value}.csv` }).click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    };
  };
  OB.register({
    id: 'leaderboard',
    mount(el, { controls, data }) {
      // Keep the section and search controls mounted even when no rows match.
      root = h('div', { class: 'lb-groups' });
      control = OB.segmented({ label: 'Metric', options: [], value: null, onChange: (metric) => OB.set({ metric }) });
      search = h('input', {
        type: 'search',
        placeholder: 'Search',
        'aria-label': 'Filter leaderboard by model, provider or mode',
        on: { input: () => draw(OB.state, data) },
      });
      status = h('p', { class: 'lb-status', role: 'status' });
      download = h(
        'button',
        {
          type: 'button',
          class: 'lb-save',
          title: 'Download visible rows as CSV',
          'aria-label': 'Download visible rows as CSV',
        },
        OB.icon('download'),
      );
      controls.before(h('label', { class: 'lb-find' }, OB.icon('search'), search));
      picker = OB.comparisonPicker();
      controls.append(control.el, picker.button, download);
      el.append(status, root);
    },
    update(state, changed, { data }) {
      if (['mount', 'suite', 'comparison'].some((k) => changed.has(k)))
        picker.sync(OB.suite(data, state.suite), state.comparison);
      if (!['mount', 'suite', 'metric', 'all'].some((k) => changed.has(k))) return;
      if (changed.has('suite')) search.value = '';
      const suite = OB.view(data, state);
      if (changed.has('mount') || changed.has('suite') || changed.has('all'))
        control.setOptions(OB.metrics(suite).map((m) => ({ value: m.value, label: m.short ?? m.label })));
      control.set(OB.metric(suite, state.metric).value);
      draw(state, data);
    },
  });
})(globalThis.OB);
