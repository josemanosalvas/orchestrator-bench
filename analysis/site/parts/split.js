// How a configuration's cost divides between its models. One language for every bar: solid is the planner
// (or the model that works alone), diagonal stripes the executor, dots a scout.
(function (OB) {
  'use strict';
  const f = OB.fmt;
  const NAMES = { scout: 'Scout', solo: 'Alone', planner: 'Planner', executor: 'Executor' };
  /** What a planner spends on, in the order it happens. */
  OB.PLANNER_PHASES = [
    { id: 'reading', label: 'reading' },
    { id: 'plan', label: 'plan' },
    { id: 'review', label: 'review' },
  ];
  /** A phase's share in whole percent. The study states three decimals, and 0.145 is just under a half in binary: the nudge rounds it up. */
  OB.phasePct = (share) => f.pct(share + 1e-9, 0);
  /**
   * An entry's cost in dollars by role, in the order the work happens:
   * [{ part, label, provider, value, share, phases }]. `phases` divides a planner's cost into [{ id, label, share }],
   * shares of the planner's part, for the tooltip; it is null where that was not measured. Null without a value to divide.
   */
  OB.splitParts = (entry) => {
    const total = entry.cost_per_task_usd;
    if (total == null) return null;
    const role = { scout: entry.scout, solo: entry.planner, planner: entry.planner, executor: entry.executor };
    return Object.entries(entry.cost_split ?? { solo: 1 }).map(([part, share]) => ({
      part,
      label: NAMES[part] ?? part,
      provider: OB.provider(role[part]),
      value: share * total,
      share,
      phases:
        part === 'planner' && entry.planner_phases
          ? OB.PLANNER_PHASES.map((p) => ({ ...p, share: entry.planner_phases[p.id] }))
          : null,
    }));
  };
  if (typeof document === 'undefined') return;
  const { h } = OB;

  /** A bar of parts, filling its container: one segment per role. */
  OB.splitBar = (parts) =>
    h(
      'span',
      {
        class: 'sb',
        role: 'img',
        'aria-label': parts.map((p) => `${p.label} ${f.pct(p.share, 0)}`).join(', '),
      },
      parts
        .filter((p) => p.share > 0)
        .map((p) => h('i', { class: `sb-${p.part} p-${p.provider}`, style: { 'flex-grow': p.share } })),
    );
  const swatch = (kind, provider) =>
    h('i', { class: `sb-key ${kind}${provider ? ` p-${provider}` : ''}`, 'aria-hidden': 'true' });
  /** A last piece below this share is shorter than its name, which then ends with the strip. */
  const SHORT = 0.15;
  /** What a planner spent its part on: a strip to scale, each name and share under its own piece. `runs` says how many runs that is about, where not all. */
  const phaseStrip = (p, runs) => {
    const spent = p.phases.filter((x) => x.share > 0);
    return h(
      'dd',
      { class: `sp-plan p-${p.provider}` },
      h(
        'span',
        { class: 'sp-strip', 'aria-hidden': 'true' },
        spent.map((x) => h('i', { class: `ph-${x.id}`, style: { 'flex-grow': x.share } })),
      ),
      h(
        'span',
        { class: 'sp-names' },
        spent.map((x, i) =>
          h(
            'span',
            {
              class: i === spent.length - 1 && x.share < SHORT ? 'end' : null,
              style: { 'flex-basis': `${(100 * x.share).toFixed(1)}%` },
            },
            `${x.label} `,
            h('b', { text: OB.phasePct(x.share) }),
          ),
        ),
      ),
      runs ? h('span', { class: 'sp-runs', text: runs }) : null,
    );
  };
  /** What each model of a configuration cost, and what its planner spent that on. Null for a single model. */
  OB.costTip = (entry) => {
    const parts = OB.splitParts(entry) ?? [],
      seen = entry.planner_phases?.runs; // Some runs left no record of their calls.
    return parts.length < 2
      ? null
      : h(
          'dl',
          { class: 'sp' },
          parts.map((p) => [
            h('dt', null, swatch(`sb-${p.part}`, p.provider), p.label),
            h('dd', { text: f.usd(p.value) }),
            p.phases ? phaseStrip(p, seen < entry.runs ? `${f.int(seen)}/${f.int(entry.runs)} runs` : '') : null,
          ]),
        );
  };
})(globalThis.OB);
