// The suite tabs, one of which has a menu with the task sets of its benchmark, and the line of facts under them.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  /** The suite whose tab a suite is under: its own, or that of the suite it holds some tasks of. */
  OB.tabOf = (data, suite) => (OB.isPosthoc(suite) ? OB.suite(data, suite.posthoc_subset_of) : suite);
  /** The task sets under a suite's tab as options, the whole suite first; none where the suite has only one. */
  OB.taskSets = (data, suite) => {
    const whole = OB.tabOf(data, suite);
    const sets = data.suites.filter((s) => OB.tabOf(data, s) === whole);
    return sets.length > 1
      ? sets.map((s) => ({ value: s.id, label: `${s === whole ? 'All' : s.set_label} ${s.tasks_in_suite}` }))
      : [];
  };
  /** What a reader should know about a suite before its charts, as short facts. */
  OB.suiteFacts = (data, suite, shown = OB.rows(suite).length) => {
    const all = OB.rows(suite).length;
    const t = suite.entries.map((e) => e.trials_per_task);
    const lo = Math.min(...t.map((x) => x.min)),
      hi = Math.max(...t.map((x) => x.max));
    return [
      OB.isPosthoc(suite) ? `part of ${OB.tabOf(data, suite).short}` : null,
      f.plural(suite.tasks_in_suite, 'task'),
      `${shown < all ? `${shown} of ` : ''}${f.plural(all, 'configuration')}`,
      f.plural(suite.counted_runs, 'run'),
      `${lo === hi ? lo : `${lo}–${hi}`} ${hi === 1 ? 'trial' : 'trials'}/task`,
      suite.graded_by ? `graded by ${suite.graded_by}` : null,
    ].filter(Boolean);
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  /**
   * A tab for each benchmark. One with several task sets shows a chevron: the first click opens the whole benchmark, and
   * from then on a native menu lies over the tab, so it opens anywhere, by touch and by key.
   */
  const suiteTabs = (data) => {
    const el = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Benchmark' });
    const edges = OB.fadeEdges(el);
    const list = data.suites
      .filter((s) => !OB.isPosthoc(s))
      .map((suite) => {
        const sets = OB.taskSets(data, suite),
          set = h('span', { class: 'tab-set' });
        const button = h(
          'button',
          { type: 'button', 'data-value': suite.id, on: { click: () => OB.set({ suite: suite.id }) } },
          suite.short,
          sets.length ? [set, OB.icon('down', 14)] : null,
        );
        const menu = sets.length
          ? h(
              'select',
              { 'aria-label': `${suite.short} tasks`, on: { change: () => OB.set({ suite: menu.value }) } },
              sets.map((o) => h('option', { value: o.value, text: o.label })),
            )
          : null;
        const tab = h('span', { class: 'tab' }, button, menu);
        return { suite, tab, button, menu, set, sets };
      });
    el.append(...list.map((t) => t.tab));
    /** Marks the tab of a suite and, where the tabs scroll, brings it to the middle. */
    const show = (suite) => {
      for (const t of list) {
        const on = OB.tabOf(data, suite) === t.suite;
        t.tab.classList.toggle('on', on);
        t.button.setAttribute('aria-pressed', String(on));
        if (t.menu) {
          t.menu.hidden = !on;
          t.menu.value = on ? suite.id : t.suite.id;
          t.set.textContent = on && suite !== t.suite ? t.sets.find((o) => o.value === suite.id).label : '';
        }
        if (on && el.scrollWidth > el.clientWidth) {
          const box = el.getBoundingClientRect(),
            it = t.tab.getBoundingClientRect();
          el.scrollLeft += it.left - box.left - (el.clientWidth - it.width) / 2;
        }
      }
      edges();
    };
    return { el, show };
  };

  let tabs, facts, picked, named, all, count;
  OB.register({
    id: 'suites',
    mount(el, { data }) {
      tabs = suiteTabs(data);
      picked = h('p', { class: 'suite-picked' });
      facts = h('p', { class: 'suite-facts', tabindex: '0', 'aria-live': 'polite' });
      el.append(tabs.el);
      named = h('strong', { class: 'print-only' });
      count = h('span');
      all = h(
        'button',
        {
          type: 'button',
          role: 'switch',
          class: 'switch',
          title: 'Include partial runs and other reasoning levels',
          on: { click: () => OB.set({ all: !OB.state.all }) },
        },
        h('i', { 'aria-hidden': 'true' }),
        count,
      );
      document.querySelector('.suite-line').append(named, facts, picked, all);
    },
    update(state, changed, { data }) {
      const suite = OB.suite(data, state.suite);
      // Tabs are as wide as their font, so the chosen one is brought into view again at a new width.
      if (['mount', 'suite', 'width'].some((k) => changed.has(k))) tabs.show(suite);
      if (!['mount', 'suite', 'all'].some((k) => changed.has(k))) return;
      picked.hidden = !suite.set_note;
      picked.textContent = suite.set_note ?? '';
      const view = OB.view(data, state);
      all.hidden = OB.defaultView(suite) === suite;
      all.setAttribute('aria-checked', String(state.all));
      count.textContent = `Show all ${OB.rows(suite).length}`;
      named.textContent = suite.short;
      facts.replaceChildren(
        f.plural(suite.tasks_in_suite, 'task') + ' · ' + f.plural(suite.counted_runs, 'run'),
        OB.icon('info', 14),
      );
      OB.tip(facts, () => ({
        title: suite.title,
        sub: OB.suiteFacts(data, suite, OB.rows(view).length).join(' · '),
        note: [suite.selection ? `Holds ${suite.selection}.` : null, suite.grading].filter(Boolean).join(' '),
      }));
    },
  });
})(globalThis.OB);
