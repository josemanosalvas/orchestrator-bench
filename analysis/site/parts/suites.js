// The suite selector, the switch between the task sets of one suite, and the line of facts under it.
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
  OB.suiteFacts = (data, suite, shown = suite.entries.length) => {
    const t = suite.entries.map((e) => e.trials_per_task);
    const lo = Math.min(...t.map((x) => x.min)),
      hi = Math.max(...t.map((x) => x.max));
    return [
      OB.isPosthoc(suite) ? `part of ${OB.tabOf(data, suite).short}` : null,
      f.plural(suite.tasks_in_suite, 'task'),
      `${shown < suite.entries.length ? `${shown} of ` : ''}${f.plural(suite.entries.length, 'configuration')}`,
      f.plural(suite.counted_runs, 'run'),
      `${lo === hi ? lo : `${lo}–${hi}`} ${hi === 1 ? 'trial' : 'trials'}/task`,
      suite.graded_by ? `graded by ${suite.graded_by}` : null,
    ].filter(Boolean);
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  let tabs, sets, facts, picked, named, all, count;
  OB.register({
    id: 'suites',
    mount(el, { data }) {
      tabs = OB.segmented({
        label: 'Suite',
        variant: 'tabs',
        value: OB.tabOf(data, OB.suite(data, OB.state.suite)).id,
        onChange: (suite) => OB.set({ suite }),
        options: data.suites.filter((s) => !OB.isPosthoc(s)).map((s) => ({ value: s.id, label: s.short })),
      });
      sets = OB.segmented({ label: 'Tasks', value: null, onChange: (suite) => OB.set({ suite }), options: [] });
      picked = h('p', { class: 'suite-picked', text: 'Tasks picked after seeing earlier results, so no ranks.' });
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
      document.querySelector('.suite-line').append(named, sets.el, facts, picked, all);
    },
    update(state, changed, { data }) {
      const suite = OB.suite(data, state.suite);
      // Tabs are as wide as their font, so the chosen one is brought into view again at a new width.
      if (['mount', 'suite', 'width'].some((k) => changed.has(k))) tabs.set(OB.tabOf(data, suite).id);
      if (!['mount', 'suite', 'all'].some((k) => changed.has(k))) return;
      if (['mount', 'suite'].some((k) => changed.has(k))) {
        const options = OB.taskSets(data, suite);
        sets.el.hidden = !options.length;
        // The buttons stay while the suite does, so the focus stays on the one just used.
        if (options.map((o) => o.value).join() !== [...sets.el.children].map((b) => b.dataset.value).join())
          sets.setOptions(options);
        sets.set(suite.id);
        picked.hidden = !OB.isPosthoc(suite);
      }
      const view = OB.view(data, state);
      all.hidden = OB.defaultView(suite) === suite;
      all.setAttribute('aria-checked', String(state.all));
      count.textContent = `Show all ${suite.entries.length}`;
      named.textContent = suite.short;
      facts.replaceChildren(
        f.plural(suite.tasks_in_suite, 'task') + ' · ' + f.plural(suite.counted_runs, 'run'),
        OB.icon('info', 14),
      );
      OB.tip(facts, () => ({
        title: suite.title,
        sub: OB.suiteFacts(data, suite, view.entries.length).join(' · '),
        note: [suite.selection ? `Holds ${suite.selection}.` : null, suite.grading].filter(Boolean).join(' '),
      }));
    },
  });
})(globalThis.OB);
