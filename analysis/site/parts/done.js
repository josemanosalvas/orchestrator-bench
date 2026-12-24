// Cost to get a task done: a configuration's own cost plus that of the strongest single model redoing its failures.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  /**
   * The bars by task set: [{ id, title, fixer, rows, after }], cheapest first, for the task sets that have a model to redo
   * failures. A row is { entry, own, redo, total }; `after` is the lowest and highest share resolved in the end.
   */
  OB.done = (suite) =>
    suite.task_sets
      .filter((g) => g.redo_by)
      .map((g) => {
        const rows = suite.entries
          .filter((e) => e.task_set === g.id && e.redo)
          .map((entry) => {
            const own = entry.cost_per_task_usd,
              redo = entry.redo.cost_usd;
            return { entry, own, redo, total: own + redo };
          })
          .sort((a, b) => a.total - b.total);
        const after = rows.map((r) => r.entry.redo.resolved_after);
        return {
          id: g.id,
          title: g.title ?? '',
          fixer: OB.entry(suite, g.redo_by),
          rows,
          after: [Math.min(...after), Math.max(...after)],
        };
      })
      .filter((g) => g.fixer && g.rows.length > 1);
  /** Map of entry → its models' names, with the reasoning levels only where two rows would read the same. */
  OB.shortNames = (entries) => {
    const bare = (e) => OB.roles(e).map((r) => r.model);
    const tally = new Map();
    for (const e of entries) tally.set(bare(e).join(), (tally.get(bare(e).join()) ?? 0) + 1);
    return new Map(
      entries.map((e) => [
        e,
        tally.get(bare(e).join()) > 1 ? OB.roles(e).map((r) => `${r.model} ${r.effort}`.trim()) : bare(e),
      ]),
    );
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  const bar = ({ entry, own, redo, total }, max, names) =>
    OB.tip(
      h(
        'li',
        { class: `dn-row p-${OB.provider(entry.planner)}`, 'data-cfg': OB.key(entry), tabindex: '0' },
        h(
          'span',
          { class: 'dn-bar', style: { '--own': (own / max).toFixed(4), '--redo': (redo / max).toFixed(4) } },
          h('b', { class: 'dn-v', text: f.usd(total) }),
          h('i', { class: 'dn-redo' }),
          h('i', { class: 'dn-own' }),
        ),
        h(
          'span',
          { class: 'dn-name' },
          h(
            'span',
            { class: 'dn-marks' },
            [...new Set(OB.roles(entry).map((r) => r.provider))].map((p) => OB.mark(p, { size: 15 })),
          ),
          names.map((n, i) => h('span', { class: 'nw' }, i ? [OB.arrow(), ' '] : null, n, ' ')),
          h('small', { text: `resolves ${f.pct(entry.resolved_rate_tasks.value, 0)}` }),
        ),
      ),
      () => ({
        title: OB.label(entry),
        sign: OB.target(entry),
        rows: [
          ['Its own runs', f.usd(own)],
          ['Redoing its failures', f.usd(redo)],
          ['Resolved', f.pct(entry.resolved_rate_tasks.value)],
          ['Resolved in the end', f.pct(entry.redo.resolved_after)],
          ['Cost per resolved task', f.usd(own / entry.resolved_rate_tasks.value)],
          ['Tokens', f.tokens(entry.tokens?.total)],
        ].filter(([, v]) => v !== f.none),
        note: OB.priceNote(entry),
      }),
    );

  let root;
  const draw = (state, data) => {
    const groups = OB.done(OB.view(data, state));
    root.replaceChildren(
      ...groups.flatMap((g) => {
        const max = Math.max(...g.rows.map((r) => r.total)),
          names = OB.shortNames(g.rows.map((r) => r.entry)),
          ends = [...new Set(g.after.map((v) => f.pct(v, 0)))].join(' to ');
        return [
          g.title ? h('h3', { class: 'group', text: g.title }) : null,
          h('p', {
            class: 'dn-note',
            text: `Estimate. When a run fails, ${names.get(g.fixer)?.join(' → ') ?? OB.label(g.fixer)} redoes the task, and ${ends} of tasks end up resolved. Lower is better.`,
          }),
          h(
            'ol',
            { class: 'dn', style: { '--n': g.rows.length }, 'aria-label': 'Cost to get a task done' },
            g.rows.map((r) => bar(r, max, names.get(r.entry))),
          ),
        ].filter(Boolean);
      }),
    );
  };
  OB.register({
    id: 'done',
    mount(el, { controls }) {
      root = el;
      controls.append(
        h(
          'span',
          { class: 'dn-key' },
          h('span', null, h('i', { class: 'dn-own' }), 'its own runs'),
          h('span', null, h('i', { class: 'dn-redo' }), 'redoing its failures'),
        ),
      );
    },
    update(state, changed, { data }) {
      if (['mount', 'suite', 'all'].some((k) => changed.has(k))) draw(state, data);
    },
  });
})(globalThis.OB);
