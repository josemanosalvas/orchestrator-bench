// Header facts, theme toggle, the verdict and the footer.
(function (OB) {
  'use strict';
  const f = OB.fmt;

  /** What a comparison can be won on. */
  OB.VERDICTS = [
    { id: 'resolved', label: 'Tasks resolved' },
    { id: 'judged', label: 'Judges' },
    { id: 'cost', label: 'Cost' },
  ];
  /** The three measures of a row as { id, pair, single, of }: how many of its comparisons each side wins, by intervals that exclude a tie. */
  const figures = ({ comparisons: of, resolved, judged, cost }) => [
    { id: 'resolved', pair: resolved.higher, single: resolved.lower, of },
    { id: 'judged', pair: judged.pair_preferred, single: judged.single_preferred, of: judged.comparisons },
    { id: 'cost', pair: cost.lower_excluding_zero, single: cost.higher_excluding_zero, of },
  ];
  /** The prompt study's comparisons counted by the rules of data.summary. */
  const countStudy = (rows) => {
    const n = (test) => rows.filter(test).length;
    const judged = rows.map((c) => c.judged[0]?.preference).filter(Boolean);
    return {
      comparisons: rows.length,
      resolved: {
        higher: n((c) => c.resolved_rate.excludes_zero && c.resolved_rate.diff > 0),
        lower: n((c) => c.resolved_rate.excludes_zero && c.resolved_rate.diff < 0),
      },
      judged: {
        comparisons: judged.length,
        pair_preferred: judged.filter((p) => p.excludes_half && p.pair > 0.5).length,
        single_preferred: judged.filter((p) => p.excludes_half && p.pair < 0.5).length,
      },
      cost: {
        higher_excluding_zero: n((c) => c.cost_usd.excludes_zero && c.cost_usd.diff > 0),
        lower_excluding_zero: n((c) => c.cost_usd.excludes_zero && c.cost_usd.diff < 0),
      },
    };
  };
  /** The verdict as rows of counts: { id, vs, tag, figures: [{ id, pair, single, of }] }. */
  OB.verdict = (data) => [
    { id: 'planner', vs: 'planner alone', figures: figures(data.summary.planner_alone) },
    { id: 'executor', vs: 'executor alone', figures: figures(data.summary.executor_alone) },
    {
      id: 'study',
      vs: 'planner alone',
      tag: 'lean prompt · exploratory',
      figures: figures(countStudy(data.prompt_study.comparisons)),
    },
  ];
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
    id: 'verdict',
    mount(el, { data }) {
      const level = f.pct(data.bootstrap.level, 0);
      const label = (x) => OB.VERDICTS.find((v) => v.id === x.id).label;
      // The pair's wins are the answer to the question above; the rest of the comparisons add up below them.
      const cell = (x) =>
        OB.tip(
          h(
            'div',
            {
              class: 'v-fig',
              role: 'group',
              tabindex: '0',
              'aria-label': `${label(x)}: pair ${x.pair}, single ${x.single}, of ${x.of} comparisons`,
            },
            h('div', { class: 'v-n' }, h('b', { text: x.pair }), h('span', { text: `of ${x.of}` })),
            h(
              'div',
              { class: 'v-rest' },
              h('span', { text: `single wins ${x.single}` }),
              h('span', { text: `${x.of - x.pair - x.single} unclear` }),
            ),
          ),
          () => ({
            title: label(x),
            rows: [
              ['Pair', f.int(x.pair)],
              ['No clear difference', f.int(x.of - x.pair - x.single)],
              ['Single', f.int(x.single)],
            ],
            note: `Counts only when the ${level} interval excludes a tie.`,
          }),
        );
      el.append(
        h(
          'div',
          { class: 'v-row v-head', 'aria-hidden': 'true' },
          h('span', { text: 'Comparisons the pair wins' }),
          OB.VERDICTS.map((v) => h('span', { text: v.label })),
        ),
        ...OB.verdict(data).map((r) =>
          h(
            'div',
            { class: `v-row v-${r.id}` },
            h(
              'h2',
              { class: 'v-h' },
              h('span', { text: 'vs ' }),
              h('span', { class: 'nw', text: r.vs }),
              r.tag ? h('small', { text: r.tag }) : null,
            ),
            r.figures.map(cell),
          ),
        ),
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
