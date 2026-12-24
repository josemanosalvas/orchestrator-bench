// Header facts, theme toggle, the answer and the footer.
(function (OB) {
  'use strict';
  const f = OB.fmt;

  /** The header's facts as [value, name]. */
  OB.facts = (data) => {
    const t = data.totals;
    return [
      [f.int(t.counted_runs), 'runs'],
      [f.int(t.tasks), 'tasks'],
      [f.int(t.distinct_configurations), 'configurations'],
      [f.int(t.suites - t.posthoc_subsets), 'suites'],
      [f.date(data.latest_run_date), 'last run'],
    ];
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  OB.register({
    id: 'facts',
    mount(el, { data }) {
      el.append(
        h(
          'dl',
          { class: 'facts' },
          OB.facts(data).map(([v, k]) => h('div', null, h('dt', { text: k }), h('dd', { text: v }))),
        ),
      );
      for (const a of document.querySelectorAll('[data-link="repository"]')) a.href = data.repository;

      const root = document.documentElement,
        button = document.getElementById('theme');
      const dark = () =>
        root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      const paint = () => {
        button.replaceChildren(OB.icon(dark() ? 'sun' : 'moon'));
        button.setAttribute('aria-label', dark() ? 'Use the light theme' : 'Use the dark theme');
      };
      button.addEventListener('click', () => {
        root.dataset.theme = dark() ? 'light' : 'dark';
        try {
          localStorage.setItem('ob-theme', root.dataset.theme);
        } catch {
          /* private mode */
        }
        paint();
      });
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
      paint();
    },
  });

  // The logo in the top bar takes the colours of the configuration that is pointed at.
  const [ring, dot] = ['.logo-ring', '.logo-dot'].map((c) => document.querySelector(c));
  OB.on((state, changed) => {
    if (!changed.has('hover') && !changed.has('suite')) return;
    const entry = state.hover && OB.entry(OB.suite(OB.data, state.suite), state.hover),
      colour = entry ? OB.targetColours(entry) : {};
    ring.setAttribute('class', `logo-ring${entry ? ` p-${colour.ring}` : ''}`);
    dot.setAttribute('class', `logo-dot${entry ? ` p-${colour.dot}` : ''}`);
  });

  OB.register({
    id: 'answer',
    mount(el, { data }) {
      const a = data.headline;
      if (!a) return;
      const points = (v) => f.points(v),
        percent = (v) => f.points(v - 1, 0);
      el.append(
        h('p', { class: 'answer' }, h('b', { text: a.answer.verdict }), ` ${a.answer.text}`),
        OB.tip(h('p', { class: 'note', tabindex: '0', text: a.answer.basis }), () => ({
          title: 'Pair minus its better model',
          rows: [
            ['Tasks resolved, points', points(a.resolved.diff)],
            ['', a.resolved.ci95.map(points).join(' to ')],
            ['Cost, percent', percent(a.cost.ratio)],
            ['', a.cost.ci95.map(percent).join(' to ')],
          ],
          note: `${f.pct(data.bootstrap.level, 0)} intervals resample tasks with the same pairs and choice of better model.`,
        })),
      );
    },
  });

  OB.register({
    id: 'footer',
    mount(el, { data }) {
      const link = (path, text) => h('a', { href: `${data.repository}/blob/main/${path}`, text });
      el.append(
        h(
          'div',
          { class: 'foot-in' },
          h('span', null, 'Orchestrator-Bench ', h('span', { class: 'mono', text: `v${data.version}` })),
          link('LICENSE', 'MIT licence'),
          link('CITATION.cff', 'Cite'),
          link(data.generated_by, 'Generator'),
          link('records/README.md', 'Records'),
        ),
      );
    },
  });
})(globalThis.OB);
