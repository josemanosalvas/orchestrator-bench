// The suite selector and the line of facts under it.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  /** What a reader should know about a suite before its charts, as short facts. */
  OB.suiteFacts = (data, suite, shown = suite.entries.length) => {
    const t = suite.entries.map((e) => e.trials_per_task);
    const lo = Math.min(...t.map((x) => x.min)),
      hi = Math.max(...t.map((x) => x.max));
    const parent = OB.isPosthoc(suite) ? data.suites.find((s) => s.id === suite.posthoc_subset_of) : null;
    return [
      parent ? `post-hoc subset of ${parent.short}` : null,
      f.plural(suite.tasks_in_suite, 'task'),
      `${shown < suite.entries.length ? `${shown} of ` : ''}${f.plural(suite.entries.length, 'configuration')}`,
      f.plural(suite.counted_runs, 'run'),
      `${lo === hi ? lo : `${lo}–${hi}`} ${hi === 1 ? 'trial' : 'trials'}/task`,
      suite.graded_by ? `graded by ${suite.graded_by}` : null,
    ].filter(Boolean);
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  let tabs, facts, named, all, count;
  OB.register({
    id: 'suites',
    mount(el, { data }) {
      tabs = OB.segmented({
        label: 'Suite',
        variant: 'tabs',
        value: OB.state.suite,
        onChange: (suite) => OB.set({ suite }),
        options: data.suites.map((s) => ({
          value: s.id,
          label: s.short,
          title: OB.isPosthoc(s) ? 'Post-hoc subset' : null,
        })),
      });
      for (const s of data.suites)
        if (OB.isPosthoc(s))
          tabs.el
            .querySelector(`[data-value="${s.id}"]`)
            .append(' ', h('span', { class: 'seg-tag', text: 'post-hoc' }));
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
      document.querySelector('.suite-line').append(named, facts, all);
    },
    update(state, changed, { data }) {
      const suite = OB.suite(data, state.suite);
      // Tabs are as wide as their font, so the chosen one is brought into view again at a new width.
      if (['mount', 'suite', 'width'].some((k) => changed.has(k))) tabs.set(suite.id);
      if (!['mount', 'suite', 'all'].some((k) => changed.has(k))) return;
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
