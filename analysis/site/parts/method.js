// Method: closed disclosures made of the data's own texts.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  /** The disclosures as { title, items: [text] }, from data.limitations, data.bootstrap and data.excluded. */
  OB.methodNotes = (data) => {
    const b = data.bootstrap;
    return [
      { title: 'Reading the numbers', items: data.limitations.how_to_read },
      {
        title: 'Intervals and ranks',
        items: [
          `${f.pct(b.level, 0)} intervals; bootstraps use ${f.int(b.resamples)} resamples.`,
          data.suites[0].rank_rule,
          'Head to head uses shared tasks, prices available on both sides and median time across runs.',
          'A paired interval that includes zero means there is no clear lead. Intervals do not adjust for multiple comparisons.',
        ],
      },
      ...data.limitations.known.map((k) => ({ title: k.title, items: [k.text] })),
      ...(data.excluded?.length ? [{ title: 'Left out', items: data.excluded.map((x) => x.title) }] : []),
    ];
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;
  OB.register({
    id: 'method',
    mount(el, { data, controls }) {
      const [file, anchor] = data.definitions.split('#');
      controls.append(
        h('a', {
          class: 'mono-link',
          href: `${data.repository}/blob/main/${file}${anchor ? `#${anchor}` : ''}`,
          text: 'Definitions',
        }),
        h('a', {
          class: 'mono-link',
          href: `${data.repository}/blob/main/${data.limitations.source}`,
          text: 'Limitations',
        }),
      );
      const notes = OB.methodNotes(data).map((n) =>
        h(
          'details',
          null,
          h('summary', null, h('span', { text: n.title }), OB.icon('down', 14)),
          n.items.length > 1
            ? h(
                'ul',
                null,
                n.items.map((t) => h('li', { text: t })),
              )
            : h('p', { text: n.items[0] }),
        ),
      );
      const half = Math.ceil(notes.length / 2);
      // Two independent columns, so opening one note moves only its own column.
      el.append(h('div', { class: 'notes' }, h('div', null, notes.slice(0, half)), h('div', null, notes.slice(half))));
    },
  });
})(globalThis.OB);
