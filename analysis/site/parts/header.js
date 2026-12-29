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
  OB.costSummary = ({ ratio, excludes_one }) => {
    if (!excludes_one) return 'Cost difference uncertain.';
    const change = Math.abs(ratio - 1) * 100;
    return `Pairs cost ${change.toFixed(change < 0.95 ? 1 : 0)}% ${ratio > 1 ? 'more' : 'less'}.`;
  };
  if (typeof document === 'undefined') return;
  const { h, s } = OB;

  // Two linked rings. Each ellipse is a tube cross-section, painted from back to front.
  const links = () => {
    const slices = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 124; i++) {
        const t = ((i + 0.5) * Math.PI) / 62,
          x = Math.cos(t),
          y = Math.sin(t);
        const angle = (Math.atan2(0.64 * x, -y) * 180) / Math.PI;
        slices.push({
          z: side * y,
          el: s('ellipse', {
            class: side === -1 ? 'copper' : null,
            transform: `translate(${side * 66 + 102 * x} ${65 * y}) rotate(${angle})`,
            rx: Math.abs(x) * 26,
            ry: 34,
          }),
        });
      }
    }
    document.querySelector('[data-links]').append(...slices.sort((a, b) => a.z - b.z).map((v) => v.el));
  };

  const navigation = () => {
    const menu = document.querySelector('.menu'),
      nav = document.querySelector('.nav'),
      items = [...nav.querySelectorAll('a')].map((link) => ({ link, section: document.querySelector(link.hash) }));
    const open = () => menu.getAttribute('aria-expanded') === 'true';
    const toggle = (show) => menu.setAttribute('aria-expanded', String(show));
    menu.addEventListener('click', () => toggle(!open()));
    document.addEventListener('click', (e) => {
      if (open() && !menu.contains(e.target)) toggle(false);
    });
    document.addEventListener('focusin', (e) => {
      if (open() && !menu.contains(e.target) && !nav.contains(e.target)) toggle(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && open()) {
        toggle(false);
        menu.focus();
      }
    });

    let current, pending;
    const mark = () => {
      pending = false;
      const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
      const item =
        items.findLast(({ section }) => !section.hidden && (atEnd || section.getBoundingClientRect().top <= 130)) ??
        items[0];
      if (item === current) return;
      current?.link.removeAttribute('aria-current');
      current = item;
      current.link.setAttribute('aria-current', 'location');
    };
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(mark);
    };
    addEventListener('scroll', schedule, { passive: true });
    new ResizeObserver(schedule).observe(document.querySelector('main'));
    schedule();
  };

  OB.register({
    id: 'facts',
    mount(el, { data }) {
      navigation();
      const wide = matchMedia('(min-width: 761px)');
      if (wide.matches) links();
      else wide.addEventListener('change', links, { once: true });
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
        h(
          'p',
          { class: 'answer' },
          h('b', { text: a.answer.verdict }),
          ' ',
          h('span', { class: 'short-answer', text: `${OB.costSummary(a.cost)} ${a.answer.short}` }),
          h(
            'span',
            { id: 'full-answer' },
            a.answer.text,
            ' ',
            h('a', { href: `${data.repository}/blob/main/${a.answer.report}`, text: 'Report' }),
          ),
          OB.tip(
            h('span', { class: 'answer-info', role: 'img', 'aria-label': 'Uncertainty', tabindex: '0' }, OB.icon('info', 14)),
            () => ({
              title: 'Pair minus its better model',
              rows: [
                ['Tasks resolved, points', points(a.resolved.diff)],
                ['', a.resolved.ci95.map(points).join(' to ')],
                ['Cost, percent', percent(a.cost.ratio)],
                ['', a.cost.ci95.map(percent).join(' to ')],
              ],
              note: `${f.pct(data.bootstrap.level, 0)} intervals resample tasks with the same pairs and choice of better model.`,
            }),
          ),
          ' ',
          h(
            'button',
            {
              type: 'button',
              class: 'head-toggle',
              'aria-expanded': 'false',
              'aria-controls': 'full-answer benchmark-facts',
              'aria-label': 'Benchmark details',
              on: {
                click: ({ currentTarget: button }) =>
                  button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true')),
              },
            },
            'Details',
            OB.icon('down', 14),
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
