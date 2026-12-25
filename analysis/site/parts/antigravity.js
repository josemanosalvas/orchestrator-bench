// Antigravity: its runs on one small task set, apart from the suites and without ranks.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  /** The table's rows as text: [configuration, thinking, resolved, cost, time]. */
  OB.antigravityRows = ({ entries, tasks }) =>
    entries.map((e) => [
      e.name,
      e.thinking,
      `${e.resolved_runs}/${tasks}`,
      `~${f.usd(e.mean_cost_usd)}`,
      f.time(e.median_wall_clock_s),
    ]);
  if (typeof document === 'undefined') return;
  const { h } = OB;
  OB.register({
    id: 'antigravity',
    mount(el, { data, controls }) {
      const t = data.antigravity;
      controls.append(
        ...t.reports.map((r) =>
          h('a', { class: 'mono-link', href: `${data.repository}/blob/main/${r.path}`, text: r.title }),
        ),
      );
      el.append(
        h('p', { class: 'agy-note', text: t.note }),
        h(
          'table',
          { class: 'agy' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              [
                ['Configuration'],
                ['Resolved', 'Tasks resolved'],
                ['Cost', 'Mean cost per run, estimated'],
                ['Time', 'Median wall clock'],
              ].map(([text, title]) => h('th', { scope: 'col', title, text })),
            ),
          ),
          h(
            'tbody',
            null,
            OB.antigravityRows(t).map(([name, thinking, ...cells]) =>
              h(
                'tr',
                null,
                h(
                  'th',
                  { scope: 'row' },
                  h('span', { class: 'cfg' }, h('span', { class: 'nw' }, OB.mark('google'), name), ' ', thinking),
                ),
                cells.map((text) => h('td', { text })),
              ),
            ),
          ),
        ),
      );
    },
  });
})(globalThis.OB);
