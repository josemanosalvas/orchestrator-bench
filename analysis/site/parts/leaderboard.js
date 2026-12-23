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
  const line = (row, metric, max, muted) => {
    const { entry, rank } = row;
    const place = rank ? `${rank.tie ? '=' : ''}${rank.n}` : muted || !entry.ranked ? entry.coverage : OB.fmt.none;
    return OB.tip(
      h(
        'li',
        { class: `lb-row p-${OB.provider(entry.planner)}${muted ? ' part' : ''}`, 'data-cfg': row.key, tabindex: '0' },
        h('span', { class: `lb-rank${rank ? '' : ' cov'}`, text: place }),
        OB.pairLabel(entry, row.note),
        bar(row, metric, max),
        h('span', { class: 'lb-v', text: OB.valueText(metric, entry) }),
        metric.ci ? h('span', { class: 'lb-i', text: OB.fmt.range(row.ci) }) : null,
      ),
      () => OB.entryTip(entry, metric.value),
    );
  };

  let root, control, coverage, legend, named;
  const draw = (state, data) => {
    const suite = OB.suite(data, state.suite),
      metric = OB.metric(suite, state.metric);
    const groups = OB.leaderboard(suite, metric).map((g) => (OB.onlyFull(suite, state) ? { ...g, more: [] } : g));
    const list = (rows, muted, max) =>
      h(
        'ol',
        {
          class: `lb${muted ? ' lb-more' : ''}${metric.ci ? ' has-ci' : ''}`,
          'aria-label': `${suite.short}, ${metric.label}`,
        },
        rows.map((r) => line(r, metric, max, muted)),
      );
    root.replaceChildren(
      ...groups.flatMap((g) => {
        const max = OB.barMax(metric, g.rows, g.more);
        const more = g.more.filter((r) => r.value != null),
          missing = OB.missingNote(metric, g.more);
        return [
          g.title ? h('h3', { class: 'group', text: g.title }) : null,
          list(g.rows, false, max),
          more.length ? list(more, true, max) : null,
          missing ? h('p', { class: `lb-missing note${more.length ? '' : ' first'}`, text: missing }) : null,
        ].filter(Boolean);
      }),
    );
    const roles = metric.parts ? OB.splitRoles(groups.flatMap((g) => [...g.rows, ...g.more]).map((r) => r.entry)) : [];
    legend.replaceChildren(...(roles.length ? [OB.splitKey(roles)] : []));
    named.textContent = metric.label;
    coverage.update(OB.canFilter(suite));
    control.setOptions(OB.metrics(suite).map((m) => ({ value: m.value, label: m.short ?? m.label })));
    control.set(metric.value);
  };
  OB.register({
    id: 'leaderboard',
    mount(el, { controls }) {
      root = el;
      control = OB.segmented({ label: 'Metric', options: [], value: null, onChange: (metric) => OB.set({ metric }) });
      legend = h('span', { class: 'lb-key' });
      named = h('span', { class: 'print-only mono-link' });
      coverage = OB.coverageSwitch();
      controls.append(legend, coverage.el, named, control.el);
    },
    update(state, changed, { data }) {
      if (['mount', 'suite', 'metric', 'full'].some((k) => changed.has(k))) draw(state, data);
    },
  });
})(globalThis.OB);
