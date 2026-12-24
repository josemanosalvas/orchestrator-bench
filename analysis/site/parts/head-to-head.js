// A comparison of whole leaderboard entries. The Pairs section uses the planned baselines.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  const rate = (task) => task[2] / task[1];
  const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
  const medianTime = (tasks) => {
    const times = tasks
      .flatMap((t) => t[4])
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const mid = Math.floor(times.length / 2);
    if (!times.length) return null;
    const ms = times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
    return Math.round(ms / 100) / 10;
  };

  // An interval is directional. Reversing the columns reverses both its sign and its ends.
  OB.resolutionGap = (suite, a, b) => {
    const x = OB.key(a),
      y = OB.key(b);
    for (const row of suite.resolution_intervals) {
      if (!row.ci) continue;
      if (row.a === x && row.b === y) return row.ci;
      if (row.a === y && row.b === x) return [-row.ci[1], -row.ci[0]];
    }
    return null;
  };

  OB.headToHead = (suite, a, b) => {
    const byTask = [a, b].map((e) => new Map(e.per_task.map((t) => [t[0], t])));
    const tasks = suite.tasks
      .map((task, i) => {
        const [left, right] = byTask.map((map) => map.get(i));
        const diff = left && right ? rate(left) - rate(right) : null;
        return { task, left, right, diff };
      })
      .filter((t) => t.left || t.right);
    // Bring disagreements first, then ties, followed by tasks only one side ran.
    const weight = (t) => (t.diff == null ? -1 : Math.abs(t.diff));
    tasks.sort((x, y) => weight(y) - weight(x));
    const shared = tasks.filter((t) => t.diff != null);
    const priced = shared.filter((t) => t.left[3] != null && t.right[3] != null);
    const column = (side) => {
      const runs = shared.map((t) => t[side]);
      return {
        resolved: mean(runs.map(rate)),
        cost: mean(priced.map((t) => t[side][3])),
        time: medianTime(runs),
        runs: runs.reduce((sum, t) => sum + t[1], 0),
      };
    };
    return {
      tasks,
      shared: shared.length,
      priced: priced.length,
      left: column('left'),
      right: column('right'),
      ci: OB.resolutionGap(suite, a, b),
    };
  };

  OB.intervalText = (ci, level) => {
    if (!ci) return '';
    const bounds = ci.map((v) => f.points(v, Math.abs(v) > 0 && Math.abs(v) < 0.0005 ? 3 : 1));
    return `${f.pct(level, 0)} interval ${bounds[0]} to ${bounds[1]}`;
  };
  OB.uncertain = (ci) => ci && ci[0] <= 0 && ci[1] >= 0;
  if (typeof document === 'undefined') return;
  const { h } = OB;
  const signedTime = (v) => (Math.round(Math.abs(v)) === 0 ? '' : v < 0 ? '−' : '+') + f.time(Math.abs(v));
  const metrics = (summary, a, b) => {
    const row = (key, label, format, change) => {
      const x = summary.left[key],
        y = summary.right[key];
      return h(
        'tr',
        null,
        h('th', { scope: 'row', text: label }),
        h('td', { text: format(x, a) }),
        h('td', { text: format(y, b) }),
        h('td', { text: x == null || y == null || !change ? f.none : change(x - y) }),
      );
    };
    // Show small differences to the same precision as the two prices.
    const cost = (v, entry) => (v == null ? f.none : (entry.price_assumed ? '~' : '') + '$' + v.toFixed(3));
    const prices = row('cost', 'Cost / task', cost, a.price_assumed || b.price_assumed ? null : f.signedUsd);
    return h(
      'table',
      { class: 'hh-metrics', 'aria-label': 'Results on shared tasks' },
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          ['Metric', 'A', 'B', 'A − B'].map((text) => h('th', { scope: 'col', text })),
        ),
      ),
      h(
        'tbody',
        null,
        row(
          'resolved',
          'Resolved',
          (v) => f.pct(v),
          (v) => f.points(v) + ' pp',
        ),
        prices,
        row('time', 'Median time', f.time, signedTime),
        row('runs', 'Runs', f.int),
      ),
    );
  };

  const evidence = (summary, a, b) => {
    const { ci, shared, priced } = summary;
    const notes = [];
    if (!shared) return h('p', { class: 'hh-note', text: 'No shared tasks.' });
    if (ci) {
      const finding = OB.uncertain(ci) ? 'No clear lead.' : `${ci[0] > 0 ? 'A' : 'B'} resolved more tasks.`;
      notes.push(
        h(
          'p',
          { class: 'hh-note' },
          h('strong', { text: finding }),
          ' ',
          OB.intervalText(ci, OB.data.bootstrap.level),
          ' percentage points (pp).',
        ),
      );
    } else {
      notes.push(
        h('p', {
          class: 'hh-note',
          text: 'No paired interval. Gaps are in percentage points (pp).',
        }),
      );
    }
    if (a.batches || b.batches)
      notes.push(h('p', { text: 'All batches included. The Pairs section uses the planned baseline.' }));
    if (priced !== shared) notes.push(h('p', { text: `Cost uses ${f.plural(priced, 'task')} priced on both sides.` }));
    if (a.price_assumed || b.price_assumed) notes.push(h('p', { text: '~ marks an assumed price.' }));
    return notes;
  };

  const outcomes = (summary, filtered) => {
    const rows = summary.tasks;
    const different = rows.filter((t) => t.diff != null && t.diff !== 0);
    const cell = (t, side) =>
      h(
        'td',
        { class: 'hh-' + side },
        t
          ? [
              h(
                'span',
                { class: 'hh-meter', 'aria-hidden': 'true' },
                h('i', { style: { width: `${rate(t) * 100}%` } }),
              ),
              `${t[2]}/${t[1]}`,
            ]
          : 'Not run',
      );
    const body = h('tbody');
    const show = (tasks) =>
      body.replaceChildren(
        ...tasks.map(({ task, left, right, diff }) =>
          h(
            'tr',
            { class: diff == null ? 'unshared' : '' },
            h('th', { scope: 'row', title: task.id, text: task.label }),
            cell(left, 'a'),
            cell(right, 'b'),
          ),
        ),
      );
    const filter = h('input', {
      type: 'checkbox',
      checked: filtered && !!different.length,
      on: { change: () => show(filter.checked ? different : rows) },
    });
    show(filter.checked ? different : rows);
    return h(
      'section',
      { class: 'hh-tasks' },
      h(
        'div',
        { class: 'hh-heading' },
        h('h3', { text: 'Task outcomes' }),
        different.length ? h('label', null, filter, `Differences only (${different.length})`) : null,
      ),
      h(
        'table',
        { 'aria-label': 'Resolved trials per task' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            ['Resolved / runs', 'A', 'B'].map((text) => h('th', { scope: 'col', text })),
          ),
        ),
        body,
      ),
    );
  };

  OB.comparisonPicker = () => {
    let suite, first, last, choices, notes;
    const dialog = h('dialog', { class: 'hh', 'aria-labelledby': 'hh-title' });
    const button = h(
      'button',
      {
        type: 'button',
        class: 'hh-open',
        'aria-label': 'Compare configurations',
        title: 'Compare configurations',
        'aria-haspopup': 'dialog',
        on: { click: () => open() },
      },
      OB.icon('compare'),
      'Compare',
    );
    const cancel = h(
      'button',
      { type: 'button', class: 'hh-clear', 'aria-label': 'Clear selection', on: { click: () => select(null) } },
      OB.icon('close'),
    );
    const picked = h('span', { class: 'hh-picked', role: 'status' });
    const prompt = h(
      'div',
      { class: 'hh-prompt', hidden: true },
      picked,
      h('button', { type: 'button', on: { click: () => open() }, text: 'Choose another' }),
      cancel,
    );
    const noteFor = (e) =>
      [notes.get(e.entry), e.group_title, !e.ranked ? e.coverage : null].filter(Boolean).join(' · ');
    const nameFor = (e) => [OB.label(e), noteFor(e)].filter(Boolean).join(' · ');
    const select = (entry) => {
      first = entry;
      prompt.hidden = !first;
      picked.textContent = first ? nameFor(first) : '';
      for (const b of document.querySelectorAll('.hh-pick'))
        b.setAttribute('aria-pressed', String(b.dataset.pick === first?.entry));
    };
    document.body.append(dialog, prompt);
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    document.addEventListener('keydown', (e) => {
      if (first && e.key === 'Escape') select(null);
    });
    const close = h(
      'button',
      { class: 'hh-close', type: 'button', 'aria-label': 'Close comparison', on: { click: () => dialog.close() } },
      OB.icon('close', 19),
    );
    const info = h('p', { class: 'hh-info', 'aria-live': 'polite' });
    const content = h('div', { class: 'hh-content' });
    const selectors = ['A', 'B'].map((side, i) => {
      const select = h('select', {
        'aria-label': 'Configuration ' + side,
        on: {
          change: () => {
            const next = OB.entry(suite, select.value);
            if (next === last[1 - i]) last.reverse();
            else last[i] = next;
            update();
          },
        },
      });
      return select;
    });
    const picker = (i) =>
      h(
        'label',
        { class: 'hh-choice' },
        h('span', { text: i ? 'B' : 'A' }),
        selectors[i],
        h('span', { class: 'hh-name', 'aria-hidden': 'true' }),
        OB.icon('down'),
      );
    const swap = h(
      'button',
      {
        type: 'button',
        class: 'hh-swap',
        'aria-label': 'Swap configurations',
        on: {
          click: () => {
            last.reverse();
            update();
          },
        },
      },
      OB.icon('compare'),
    );
    dialog.append(
      h(
        'div',
        { class: 'hh-top' },
        h('div', { class: 'hh-heading' }, h('h2', { id: 'hh-title', text: 'Head to head' }), close),
        h('div', { class: 'hh-choices' }, picker(0), swap, picker(1)),
        info,
      ),
      content,
    );
    function update(keepFilter = true) {
      const [a, b] = last;
      const summary = OB.headToHead(suite, a, b);
      const filtered = keepFilter && content.querySelector('.hh-tasks input')?.checked;
      selectors.forEach((select, i) => {
        select.value = OB.key(last[i]);
        select.title = select.selectedOptions[0].textContent;
        const entry = last[i];
        select.nextElementSibling.replaceChildren(OB.pairLabel(entry, noteFor(entry)));
      });
      info.textContent = `${suite.short} · ${summary.shared} of ${f.plural(summary.tasks.length, 'task')} shared`;
      content.replaceChildren(
        ...[summary.shared ? metrics(summary, a, b) : null, evidence(summary, a, b), outcomes(summary, filtered)]
          .flat()
          .filter(Boolean),
      );
      dialog.scrollTop = 0;
    }
    function open(a = first, b) {
      if (!a && last) [a, b] = last;
      a ??= choices[0];
      b ??= choices.find((e) => e !== a && e.task_set === a.task_set) ?? choices.find((e) => e !== a);
      if (!b) return;
      last = [a, b];
      select(null);
      OB.hideTip();
      OB.set({ hover: null });
      for (const select of selectors) {
        select.replaceChildren(
          ...choices.map((e) =>
            h('option', {
              value: e.entry,
              text: nameFor(e),
            }),
          ),
        );
      }
      update(false);
      dialog.showModal();
    }
    return {
      button,
      open,
      setup(next) {
        if (suite === next) return;
        if (dialog.open) dialog.close();
        suite = next;
        select(null);
        last = null;
        choices = OB.leaderboard(suite, OB.metric(suite, 'resolved')).flatMap((g) =>
          [...g.rows, ...g.more].map((r) => r.entry),
        );
        notes = OB.notes(choices);
        button.disabled = choices.length < 2;
      },
      pick(entry) {
        return h(
          'button',
          {
            class: 'hh-pick',
            type: 'button',
            'data-pick': entry.entry,
            'aria-label': 'Compare ' + nameFor(entry),
            title: 'Select two rows to compare',
            'aria-pressed': String(first === entry),
            on: {
              click: () => (first && first !== entry ? open(first, entry) : select(first === entry ? null : entry)),
            },
          },
          OB.icon('tick', 13),
        );
      },
    };
  };
})(globalThis.OB);
