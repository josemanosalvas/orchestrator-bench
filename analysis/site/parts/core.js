// The shared object `OB`: a pure layer (names, formats, scales, ordering) that
// runs in Node without a document, then the DOM helpers, the store and the
// component registry. Every other part adds to it.
(function (root) {
  'use strict';
  const OB = {};
  root.OB = OB;

  // ---------------------------------------------------------------- names

  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  // Ids that name a harness's role instead of a released model. No version is added: the records state none.
  const ALIASES = {
    'gemini-pro-orchestrator-neon': 'Gemini Pro orchestrator',
    'gemini-flash-worker-agy': 'Gemini Flash worker',
  };
  /** A model id as a short name. An id of another shape stays as it is. */
  OB.modelName = (id) => {
    if (ALIASES[id]) return ALIASES[id];
    let m = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(id);
    if (m) return `${cap(m[1])} ${m[2]}.${m[3]}`;
    m = /^gpt-(\d+(?:\.\d+)?)-([a-z]+)$/.exec(id);
    if (m) return `GPT-${m[1]} ${cap(m[2])}`;
    m = /^gemini-(\d+(?:\.\d+)?)-([a-z]+)$/.exec(id);
    if (m) return `Gemini ${m[1]} ${cap(m[2])}`;
    return id;
  };

  const PROVIDER = { anthropic: 'anthropic', openai: 'openai', 'openai-codex': 'openai', google: 'google' };
  const PREFIX = [
    [/^claude-/, 'anthropic'],
    [/^gpt-/, 'openai'],
    [/^gemini-/, 'google'],
  ];
  OB.PROVIDERS = { anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google', other: 'Other' };
  /** 'anthropic', 'openai', 'google' or 'other'. The recorded provider can be a harness, so the model id is the fallback. */
  OB.provider = (role) => PROVIDER[role?.provider] ?? PREFIX.find(([re]) => re.test(role?.model ?? ''))?.[1] ?? 'other';

  /** The models of a configuration in reading order: { part, model, effort, provider }, planner (or the single model) first. */
  OB.roles = (entry) => {
    const of = (part, r) => ({
      part,
      model: OB.modelName(r.model),
      effort: r.thinking ?? '',
      provider: OB.provider(r),
    });
    const out = [of('planner', entry.planner)];
    if (entry.mode === 'pair' && entry.executor) out.push(of('executor', entry.executor));
    if (entry.scout) out.push(of('scout', entry.scout));
    return out;
  };
  const roleText = (r) => (r.effort ? `${r.model} ${r.effort}` : r.model);
  /** A configuration as plain text: "Opus 5.5 high → Sonnet 5.5 medium". */
  OB.label = (entry) =>
    OB.roles(entry)
      .map((r) =>
        r.part === 'executor' ? ` → ${roleText(r)}` : r.part === 'scout' ? ` + ${roleText(r)} scout` : roleText(r),
      )
      .join('');
  /** The recorded ids of a configuration whose names on the page are not made from them, or ''. */
  OB.rawIds = (entry) => {
    const ids = [entry.planner, entry.executor, entry.scout].filter(Boolean).map((r) => r.model);
    return ids.some((id) => ALIASES[id]) ? ids.join(' → ') : '';
  };
  OB.isPair = (entry) => entry.mode === 'pair' && Boolean(entry.executor);
  /**
   * The Target, the project's logo and the sign of a configuration: a pair is a ring in the planner's colour with a dot in
   * the executor's, a single model a plain dot. Radii and stroke on a square of 32, centred on 16.
   */
  OB.TARGET = { ring: 12, stroke: 3.5, dot: 5, single: 8.75 };
  /** The providers that colour its two parts: { ring, dot }. A single model has one colour. */
  OB.targetColours = (entry) => {
    const ring = OB.provider(entry.planner);
    return { ring, dot: OB.isPair(entry) ? OB.provider(entry.executor) : ring };
  };

  const HARNESS = {
    pi: 'Pi',
    'pi-plan-execute': 'Pi',
    'claude-code': 'Claude Code',
    't3-skill': 'Claude Code + skill',
    antigravity: 'Antigravity',
  };
  OB.harness = (entry) => HARNESS[entry.scaffold] ?? entry.scaffold_display ?? entry.scaffold;

  // The facts that can tell two rows with one label apart, in the order they are tried.
  const FACTS = [
    OB.harness,
    (e) => e.session?.kind,
    (e) => e.session?.user?.replace('-', ' '),
    (e) => OB.fmt.day(e.date),
  ];
  /**
   * Map of entry key → the muted note its label needs in this list ('' for none): the harness where it is not the
   * list's usual one, and whatever separates rows whose labels are the same.
   */
  OB.notes = (entries) => {
    const tally = new Map();
    for (const e of entries) tally.set(OB.harness(e), (tally.get(OB.harness(e)) ?? 0) + 1);
    const usual = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
    const same = new Map();
    for (const e of entries) {
      const l = OB.label(e);
      same.set(l, [...(same.get(l) ?? []), e]);
    }
    const notes = new Map();
    for (const group of same.values()) {
      const facts = new Map(group.map((e) => [e, []]));
      const unique = () => new Set([...facts.values()].map((f) => f.join())).size === group.length;
      for (const fact of FACTS) {
        if (unique()) break;
        if (new Set(group.map(fact)).size > 1) for (const e of group) facts.get(e).push(fact(e) ?? '');
      }
      for (const e of group) {
        const f = facts.get(e).filter(Boolean);
        if (OB.harness(e) !== usual && !f.includes(OB.harness(e))) f.unshift(OB.harness(e));
        notes.set(OB.key(e), f.join(' · '));
      }
    }
    return notes;
  };

  // ---------------------------------------------------------------- numbers

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const NONE = '—';
  const guard =
    (f) =>
    (v, ...rest) =>
      v == null || (typeof v === 'number' && !Number.isFinite(v)) ? NONE : f(v, ...rest);
  const trim = (v, digits) => {
    const t = (v * 100).toFixed(digits);
    return Number.isInteger(Number(t)) && (Number(t) === 0 || Number(t) === 100) ? String(Number(t)) : t;
  };
  const sign = (v, text) => (v > 0 ? `+${text}` : v < 0 ? `−${text}` : text);
  OB.fmt = {
    none: NONE,
    int: guard((v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',')),
    /** A share as a percentage: 0.9804 → "98.0%". */
    pct: guard((v, digits = 1) => `${trim(v, digits)}%`),
    /** An interval of shares in whole percent: "95–100". */
    range: guard((ci) => ci.map((v) => String(Math.round(v * 100))).join('–')),
    /** Dollars, with a third decimal under ten cents. */
    usd: guard((v) => `$${v.toFixed(v !== 0 && Math.abs(v) < 0.1 ? 3 : 2)}`),
    score: guard((v) => v.toFixed(2)),
    /** A count of tokens to two or three digits: 940, "9.4k", "143k", "1.23M". */
    tokens: guard((v) =>
      v < 999.5
        ? String(Math.round(v))
        : v < 9950
          ? `${(v / 1e3).toFixed(1)}k`
          : v < 999500
            ? `${Math.round(v / 1e3)}k`
            : `${(v / 1e6).toFixed(v < 9.995e6 ? 2 : 1)}M`,
    ),
    time: guard((v) => {
      const s = Math.round(v),
        m = Math.round(v / 60);
      const two = (n) => String(n).padStart(2, '0');
      return s < 60
        ? `${s}s`
        : s < 3600
          ? `${Math.floor(s / 60)}m ${two(s % 60)}s`
          : `${Math.floor(m / 60)}h ${two(m % 60)}m`;
    }),
    /** A signed difference of shares in points: 0.0131 → "+1.3". */
    points: guard((v, digits = 1) => {
      const t = Math.abs(v * 100).toFixed(digits);
      return sign(Number(t) === 0 ? 0 : v, t);
    }),
    signedUsd: guard((v) => {
      const t = OB.fmt.usd(Math.abs(v));
      return sign(Number(t.slice(1)) === 0 ? 0 : v, t);
    }),
    /** "Dec 22" and "Dec 22, 2026" from an ISO date. */
    day: guard((iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`),
    date: guard((iso) => `${OB.fmt.day(iso)}, ${iso.slice(0, 4)}`),
    plural: (n, word) => `${OB.fmt.int(n)} ${word}${n === 1 ? '' : 's'}`,
  };

  // ---------------------------------------------------------------- scales

  /** Round tick values covering [min, max] with about `count` steps. */
  OB.niceTicks = (min, max, count = 5) => {
    if (!(max > min)) return [min];
    const raw = (max - min) / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw * 0.999);
    const out = [];
    for (let i = Math.ceil(min / step - 1e-9); i * step <= max + step * 1e-9; i++)
      out.push(Number((i * step).toPrecision(12)));
    return out;
  };
  /** 1, 2 and 5 times each power of ten inside [min, max]; powers of ten alone when those are more than `count`. */
  OB.logTicks = (min, max, count = 7) => {
    const of = (ks) => {
      const out = [];
      for (let p = Math.floor(Math.log10(min)); p <= Math.ceil(Math.log10(max)); p++)
        for (const k of ks) {
          const v = Number((k * 10 ** p).toPrecision(6));
          if (v >= min * 0.9999 && v <= max * 1.0001) out.push(v);
        }
      return out;
    };
    const fine = of([1, 2, 5]);
    if (fine.length <= count) return fine;
    const coarse = of([1]);
    return coarse.length >= 2 ? coarse : fine;
  };
  const scale =
    (to, from, ticks) =>
    ([d0, d1], [r0, r1]) => {
      const a = to(d0),
        b = to(d1);
      const f = (v) => (b === a ? (r0 + r1) / 2 : r0 + ((to(v) - a) / (b - a)) * (r1 - r0));
      f.invert = (p) => from(a + ((p - r0) / (r1 - r0)) * (b - a));
      f.ticks = (count) => ticks(Math.min(d0, d1), Math.max(d0, d1), count);
      f.domain = [d0, d1];
      f.range = [r0, r1];
      return f;
    };
  /** linear([d0, d1], [r0, r1]) → f(value), with f.invert, f.ticks(count), f.domain and f.range. log takes a positive domain. */
  OB.linear = scale(
    (v) => v,
    (v) => v,
    (a, b, n) => OB.niceTicks(a, b, n),
  );
  OB.log = scale(
    (v) => Math.log10(v),
    (v) => 10 ** v,
    (a, b, n) => OB.logTicks(a, b, n),
  );

  // ---------------------------------------------------------------- the data, read by suite

  OB.key = (entry) => entry.entry;
  OB.suite = (data, id) => data.suites.find((s) => s.id === id) ?? data.suites[0];
  /** How many rows of a suite stay out until the reader asks for all: those with a model away from its listed reasoning level. */
  OB.unlisted = (suite) => suite.entries.filter((e) => e.listed === false).length;
  const listedOnly = new WeakMap();
  /** The suite of a state as its sections show it: every row with `state.all`, else the listed rows and the comparisons between them. */
  OB.view = (data, state) => {
    const suite = OB.suite(data, state.suite);
    if (state.all || !OB.unlisted(suite)) return suite;
    if (!listedOnly.has(suite)) {
      const entries = suite.entries.filter((e) => e.listed !== false),
        keys = new Set(entries.map(OB.key));
      const comparisons = suite.comparisons.filter((c) => keys.has(c.pair) && (!c.baseline || keys.has(c.baseline)));
      listedOnly.set(suite, { ...suite, entries, comparisons });
    }
    return listedOnly.get(suite);
  };
  OB.isPosthoc = (suite) => Boolean(suite.posthoc_subset_of);
  OB.entry = (suite, key) => suite.entries.find((e) => OB.key(e) === key) ?? null;
  /** The task sets of a suite with their entries. They are different tasks, so no list or chart mixes them. */
  OB.groups = (suite) =>
    suite.task_sets
      .map((g) => ({
        id: g.id,
        title: g.title ?? '',
        tasks: g.tasks,
        judgedUnit: g.judged_unit ?? null,
        taskIndexes: g.task_indexes,
        entries: suite.entries.filter((e) => e.task_set === g.id),
      }))
      .filter((g) => g.entries.length);
  OB.fullCoverage = (entry) => {
    const [a, b] = entry.coverage.split('/');
    return a === b;
  };
  /** Whether a row stands before the hairline: ranked, or, in a post-hoc subset where nothing is ranked, run on every task. The others are partial. */
  OB.isPrimary = (suite, entry) => entry.ranked || (OB.isPosthoc(suite) && OB.fullCoverage(entry));

  /** Whether "Full coverage only" divides the rows of a suite: it would hide some and leave some. */
  OB.canFilter = (suite) => new Set(suite.entries.map((e) => Boolean(OB.isPrimary(suite, e)))).size > 1;
  /** Whether the partial rows of a suite are hidden. */
  OB.onlyFull = (suite, state) => Boolean(state.full) && OB.canFilter(suite);

  OB.ROLES = [
    { value: 'planner', role: 'planner alone', label: 'Planner alone' },
    { value: 'executor', role: 'executor alone', label: 'Executor alone' },
  ];
  /** The comparisons of a suite that have a baseline, as { c, pair, baseline, counted }, counted ones first. `vs` is 'planner', 'executor' or null for both. */
  OB.comparisons = (suite, vs = null) => {
    const role = OB.ROLES.find((r) => r.value === vs)?.role;
    return suite.comparisons
      .filter((c) => c.baseline && (!role || c.baseline_role === role))
      .map((c) => ({
        c,
        pair: OB.entry(suite, c.pair),
        baseline: OB.entry(suite, c.baseline),
        counted: c.pair_ranked && c.baseline_ranked,
      }))
      .sort((a, b) => Number(b.counted) - Number(a.counted));
  };

  /**
   * What a row can be ordered by. `short` is the name on the switch, where it is not the label. `max` is the end of the bar's track, or null for the largest value shown. `parts` splits
   * the value by role (parts/split.js). `assumed` says whether a row's value is no measured one: it gets a mark and no rank.
   * A judge score is the one in its task set's judging unit, because units had different judges.
   */
  OB.METRICS = [
    {
      value: 'score',
      label: 'Tests passed',
      short: 'Tests',
      of: (e) => e.score,
      max: 1,
      best: 'high',
      format: OB.fmt.pct,
    },
    {
      value: 'resolved',
      label: 'Resolved',
      of: (e) => e.resolved_rate_tasks?.value,
      ci: (e) => e.resolved_rate_tasks?.ci95,
      max: 1,
      best: 'high',
      format: OB.fmt.pct,
    },
    {
      value: 'judge',
      label: 'Judge score',
      short: 'Judges',
      of: (e) => e.judged_score?.mean,
      max: 10,
      best: 'high',
      format: OB.fmt.score,
    },
    {
      value: 'cost',
      label: 'Cost per task',
      short: 'Cost',
      of: (e) => e.cost_per_task_usd,
      max: null,
      best: 'low',
      format: OB.fmt.usd,
      assumed: (e) => Boolean(e.price_assumed),
      parts: (e) => OB.splitParts(e, 'cost'),
    },
    {
      value: 'tokens',
      label: 'Tokens',
      of: (e) => e.tokens?.total,
      max: null,
      best: 'low',
      format: OB.fmt.tokens,
      parts: (e) => OB.splitParts(e, 'tokens'),
    },
    { value: 'time', label: 'Time', of: (e) => e.wall_clock_s?.median, max: null, best: 'low', format: OB.fmt.time },
  ];
  /** The metrics a suite has a value for. */
  OB.metrics = (suite) => OB.METRICS.filter((m) => suite.entries.some((e) => m.of(e) != null));
  /** A row's value as printed: "~$4.56" where the price is assumed. */
  OB.valueText = (metric, entry) => {
    const v = metric.of(entry);
    return `${v != null && metric.assumed?.(entry) ? '~' : ''}${metric.format(v)}`;
  };
  const metricOf = (id) => OB.METRICS.find((m) => m.value === id);
  /** What a suite's quality is read from: its own score, the resolved share, or the judges where every row resolved the same share. */
  OB.qualityMetric = (suite) => {
    const has = OB.metrics(suite).map((m) => m.value);
    if (has.includes('score')) return metricOf('score');
    const shares = new Set(
      suite.entries.filter((e) => OB.isPrimary(suite, e)).map((e) => e.resolved_rate_tasks?.value),
    );
    return metricOf(shares.size === 1 && suite.entries.length > 1 && has.includes('judge') ? 'judge' : 'resolved');
  };
  /** The metric a suite opens on: its quality, or the cost where the judges did not score every row of the first view in one unit. */
  OB.defaultMetric = (suite) => {
    const m = OB.qualityMetric(suite);
    return m.value === 'judge' && suite.entries.some((e) => OB.isPrimary(suite, e) && m.of(e) == null)
      ? 'cost'
      : m.value;
  };
  /** A judging unit in words: "round 2", or '' where its id is only an internal name. */
  OB.unitName = (unit) => {
    const round = /\/r(\d+)$/.exec(unit);
    return round ? `round ${round[1]}` : '';
  };
  /** The unit that a task set's scores are from, where some of these entries were judged in another one only; else ''. */
  OB.unitNote = (group, entries = group.entries) =>
    group.judgedUnit && entries.some((e) => e.judged && !e.judged_score) ? OB.unitName(group.judgedUnit) : '';
  /** What an assumed price leaves out, from the row's own flag: "Assumed price, cache write not counted". '' for a listed price. */
  OB.priceNote = (entry) => {
    if (!entry.price_assumed) return '';
    const missing = /not counted in the cost: (.+)$/.exec(entry.flags.find((x) => x.code === 'price')?.text ?? '')?.[1];
    return `Assumed price${missing ? `, ${missing.replace(/_/g, ' ')} not counted` : ''}`;
  };
  /** The metric to show for a state: the reader's choice where the suite has it, else the suite's default. */
  OB.metric = (suite, chosen) => {
    const all = OB.metrics(suite);
    return all.find((m) => m.value === chosen) ?? all.find((m) => m.value === OB.defaultMetric(suite));
  };

  /** Orders by a metric: best first, rows without a value last, the data's own order on ties. */
  OB.byMetric = (metric) => (a, b) => {
    const x = metric.of(a),
      y = metric.of(b);
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return metric.best === 'low' ? x - y : y - x;
  };

  /** The entries of one task set as { primary, partial }: by the metric, and partial coverage by how many tasks it has first. */
  OB.ordered = (suite, entries, metric) => {
    const by = OB.byMetric(metric);
    return {
      primary: entries.filter((e) => OB.isPrimary(suite, e)).sort(by),
      partial: entries.filter((e) => !OB.isPrimary(suite, e)).sort((a, b) => b.tasks - a.tasks || by(a, b)),
    };
  };

  // ---------------------------------------------------------------- store

  const DEFAULTS = { suite: null, metric: null, vs: 'planner', full: false, all: false, hover: null };
  const IN_HASH = ['suite', 'metric', 'vs', 'full', 'all'];
  /** The state a URL hash describes. Unknown values are dropped; a hash that is only an anchor describes none. */
  OB.parseHash = (hash, data) => {
    const p = new URLSearchParams(hash.includes('=') ? hash.replace(/^#/, '') : '');
    const known = {
      suite: data.suites.map((s) => s.id),
      metric: OB.METRICS.map((m) => m.value),
      vs: OB.ROLES.map((r) => r.value),
    };
    const pick = (k) => (known[k].includes(p.get(k)) ? p.get(k) : DEFAULTS[k]);
    return {
      suite: pick('suite') ?? data.suites[0].id,
      metric: pick('metric'),
      vs: pick('vs'),
      full: p.get('full') === 'true',
      all: p.get('all') === 'true',
    };
  };
  /** The hash of a state: only what differs from the defaults, and '' for the default view. */
  OB.formatHash = (state, data) => {
    const p = IN_HASH.filter(
      (k) => state[k] != null && state[k] !== (k === 'suite' ? data.suites[0].id : DEFAULTS[k]),
    ).map((k) => `${k}=${encodeURIComponent(state[k])}`);
    return p.length ? `#${p.join('&')}` : '';
  };

  const parts = [];
  const mounted = [];
  const listeners = new Set();
  OB.data = null;
  OB.state = { ...DEFAULTS };
  /** Adds a component: { id, mount(el, ctx), update(state, changed, ctx) }. See start() for what they receive. */
  OB.register = (component) => {
    parts.push(component);
  };
  /** Calls fn(state, changed) after every change. Returns a function that stops it. */
  OB.on = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  /** Changes the state. Components are updated only when a value differs. */
  OB.set = (patch) => {
    const changed = new Set(Object.keys(patch).filter((k) => patch[k] !== OB.state[k]));
    if (!changed.size) return;
    OB.state = { ...OB.state, ...patch };
    refresh(changed);
  };

  if (typeof document === 'undefined') return;

  // ---------------------------------------------------------------- elements

  const NS = 'http://www.w3.org/2000/svg';
  const build = (el, attrs, children) => {
    for (const [k, v] of Object.entries(attrs ?? {})) {
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k === 'on') for (const [type, fn] of Object.entries(v)) el.addEventListener(type, fn);
      else if (k === 'style' && typeof v === 'object')
        for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(c);
    return el;
  };
  /** h('div', { class, text, style: {}, on: { click }, ...attributes }, ...children): an HTML element. s() makes an SVG one. */
  OB.h = (tag, attrs, ...children) => build(document.createElement(tag), attrs, children);
  OB.s = (tag, attrs, ...children) => build(document.createElementNS(NS, tag), attrs, children);
  const { h, s } = OB;

  const ICONS = {
    arrow: 'M1.5 8h12M9.5 4l4 4-4 4',
    down: 'M4 6.5l4 4 4-4',
    sort: 'M8 3.5v9M4.5 9L8 12.5 11.5 9',
    moon: 'M13 9.6A5.6 5.6 0 0 1 6.4 3a5.6 5.6 0 1 0 6.6 6.6z',
    sun: 'M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM8 1.4v1.4M8 13.2v1.4M1.4 8h1.4M13.2 8h1.4M3.3 3.3l1 1M11.7 11.7l1 1M3.3 12.7l1-1M11.7 4.3l1-1',
  };
  OB.icon = (name, size = 16) =>
    s(
      'svg',
      { class: `icon icon-${name}`, viewBox: '0 0 16 16', width: size, height: size, 'aria-hidden': 'true' },
      s('path', { d: ICONS[name] }),
    );

  /**
   * A provider's logo as an <svg> element, for HTML and for SVG alike: mark('google', { size: 14, x, y }), where x and y
   * place its top left corner inside a chart. An unknown provider gets a neutral dot.
   */
  OB.mark = (provider, { size = 14, x, y } = {}) =>
    ['anthropic', 'openai', 'google'].includes(provider)
      ? s(
          'svg',
          { class: 'mark', width: size, height: size, x, y, 'aria-hidden': 'true' },
          s('use', { href: `#mark-${provider}` }),
        )
      : s(
          'svg',
          { class: 'mark', viewBox: '0 0 14 14', width: size, height: size, x, y, 'aria-hidden': 'true' },
          s('circle', { cx: 7, cy: 7, r: 3.5, fill: 'var(--other)' }),
        );
  /** A configuration's Target as an <svg> element. */
  OB.target = (entry, size = 14) => {
    const { ring, stroke, dot, single } = OB.TARGET,
      colour = OB.targetColours(entry),
      pair = OB.isPair(entry);
    return s(
      'svg',
      { class: 'target', viewBox: '0 0 32 32', width: size, height: size, 'aria-hidden': 'true' },
      pair
        ? s('circle', {
            class: `p-${colour.ring}`,
            cx: 16,
            cy: 16,
            r: ring,
            fill: 'none',
            stroke: 'var(--c)',
            'stroke-width': stroke,
          })
        : null,
      s('circle', { class: `p-${colour.dot}`, cx: 16, cy: 16, r: pair ? dot : single, fill: 'var(--c)' }),
    );
  };
  /** A configuration's label as nodes: a logo before each model's name, muted efforts and an optional muted note. */
  OB.pairLabel = (entry, note = '') =>
    h(
      'span',
      { class: `cfg${OB.roles(entry).length > 1 ? ' two' : ''}` },
      OB.roles(entry).map((r) => [
        r.part === 'planner' ? null : ' ',
        h(
          'span',
          { class: 'nw' },
          r.part === 'executor'
            ? [OB.arrow(), ' ']
            : r.part === 'scout'
              ? h('span', { class: 'muted', text: '+ ' })
              : null,
          OB.mark(r.provider),
          r.model,
          r.effort || r.part === 'scout'
            ? h('span', {
                class: 'muted',
                text: `${r.effort ? ` ${r.effort}` : ''}${r.part === 'scout' ? ' scout' : ''}`,
              })
            : null,
        ),
      ]),
      note ? [' ', h('span', { class: 'note nw', text: note })] : null,
    );
  OB.arrow = () => h('span', { class: 'arrow' }, OB.icon('arrow', 12), h('span', { class: 'sr', text: '→' }));

  /** An SVG interval from x1 to x2 at height y, with end caps. */
  OB.whisker = (x1, x2, y, half = 3) =>
    s('path', { class: 'whisker', d: `M${x1} ${y}H${x2}M${x1} ${y - half}v${2 * half}M${x2} ${y - half}v${2 * half}` });

  /**
   * The switch that leaves only the rows that ran every task: { el, update(shown) }. Every section that lists rows has one,
   * and all of them set the same `state.full`.
   */
  OB.coverageSwitch = () => {
    const el = h(
      'button',
      {
        type: 'button',
        role: 'switch',
        class: 'switch',
        hidden: true,
        on: {
          click: () => {
            // Lists above this one change their height too. The switch stays where the reader pressed it.
            const { top } = el.getBoundingClientRect();
            OB.set({ full: !OB.state.full });
            scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' });
          },
        },
      },
      h('i', { 'aria-hidden': 'true' }),
      'Full coverage only',
    );
    return {
      el,
      update: (shown) => {
        el.hidden = !shown;
        el.setAttribute('aria-checked', String(OB.state.full));
      },
    };
  };

  /** The switch that adds the rows away from their models' listed levels: { el, update(suite) }, where `suite` is the whole one. Both set `state.all`. */
  OB.allSwitch = () => {
    const label = h('span');
    const el = h(
      'button',
      {
        type: 'button',
        role: 'switch',
        class: 'switch',
        hidden: true,
        on: {
          click: () => {
            const { top } = el.getBoundingClientRect();
            // The added rows are mostly partial ones, so a coverage filter left on would hide them again.
            OB.set(OB.state.all ? { all: false } : { all: true, full: false });
            scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' });
          },
        },
      },
      h('i', { 'aria-hidden': 'true' }),
      label,
    );
    return {
      el,
      update: (suite) => {
        el.hidden = !OB.unlisted(suite);
        el.setAttribute('aria-checked', String(OB.state.all));
        label.textContent = `Show all ${suite.entries.length}`;
      },
    };
  };

  /** Fades the edges of a sideways scroller that hide more of it. */
  OB.fadeEdges = (el) => {
    const paint = () => {
      el.toggleAttribute('data-more-left', el.scrollLeft > 1);
      el.toggleAttribute('data-more-right', el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
    };
    el.classList.add('fade-x');
    el.addEventListener('scroll', paint, { passive: true });
    new ResizeObserver(paint).observe(el);
    return paint;
  };

  /**
   * A segmented control: { label, options: [{ value, label, note, title }], value, onChange, variant: 'box' | 'tabs' }.
   * Returns { el, set(value), setOptions(options) }.
   */
  OB.segmented = ({ label, options, value, onChange, variant = 'box' }) => {
    const el = h('div', { class: `seg seg-${variant}`, role: 'group', 'aria-label': label });
    let current = value;
    const edges = OB.fadeEdges(el);
    /** Marks the chosen button and, where the control scrolls, brings it to the middle. */
    const paint = () => {
      for (const b of el.children) b.setAttribute('aria-pressed', String(b.dataset.value === current));
      const on = el.querySelector('[aria-pressed="true"]');
      if (on && el.scrollWidth > el.clientWidth) {
        const box = el.getBoundingClientRect(),
          it = on.getBoundingClientRect();
        el.scrollLeft += it.left - box.left - (el.clientWidth - it.width) / 2;
      }
      edges();
    };
    const setOptions = (list) => {
      el.replaceChildren(
        ...list.map((o) =>
          h(
            'button',
            {
              type: 'button',
              'data-value': o.value,
              title: o.title,
              on: {
                click: () => {
                  current = o.value;
                  paint();
                  onChange(o.value);
                },
              },
            },
            o.label,
            o.note != null ? [' ', h('span', { class: 'seg-n', text: o.note })] : null,
          ),
        ),
      );
      paint();
    };
    setOptions(options);
    return {
      el,
      set: (v) => {
        current = v;
        paint();
      },
      setOptions,
    };
  };

  // ---------------------------------------------------------------- tooltip

  const tips = new WeakMap();
  let tipFor = null;
  /** Shows a tooltip while `el` is hovered or focused. `content()` returns a node or { title, sign, sub, rows: [[name, value]], body, note }, where sign is a node before the title and body is nodes. */
  OB.tip = (el, content) => {
    tips.set(el, content);
    el.setAttribute('data-tip', '');
    return el;
  };
  /**
   * The tooltip of a configuration, by where it is shown: the metric of a list, 'point' in the chart or 'row' in the
   * table. It names the configuration in full and adds the few values that its place does not print.
   */
  OB.entryTip = (entry, view, metric) => {
    const f = OB.fmt,
      m = metricOf,
      value = (id) => (m(id).of(entry) == null ? null : [m(id).label, OB.valueText(m(id), entry)]);
    const s = entry.judged_score,
      other = entry.judged && !s ? entry.judged : null;
    const judged = s
      ? ['Judged', [f.plural(s.sets, 'set'), OB.unitName(s.unit)].filter(Boolean).join(', ')]
      : other
        ? ['Judge score', `${f.score(other.mean)}, ${OB.unitName(other.unit) || 'other judges'}`]
        : null;
    const runs = ['Runs', f.int(entry.runs)],
      time = ['Time, median', f.time(entry.wall_clock_s?.median)];
    const pair = OB.splitParts(entry, 'cost')?.length > 1;
    const rows = {
      score: [value('resolved'), value('cost'), runs],
      resolved: [value('cost'), time, runs],
      judge: [judged, value('resolved'), value('cost')],
      cost: [pair ? null : ['Median run', f.usd(entry.median_cost_usd)], pair ? null : runs],
      tokens: [],
      time: [value('resolved'), value('cost'), runs],
      point: [metric && value(metric.value), value('cost'), metric?.value === 'judge' ? judged : null, runs],
      row: [other && judged],
    }[view];
    const raw = OB.rawIds(entry);
    return {
      title: OB.label(entry),
      sign: OB.target(entry),
      sub: [`${OB.harness(entry)} · ${f.date(entry.date)}`, raw],
      rows: rows.filter((r) => r && r[1] !== NONE),
      body: view === 'tokens' ? OB.tokenTip(entry) : view === 'cost' || view === 'row' ? OB.costTip(entry) : null,
      note: view === 'tokens' ? '' : OB.priceNote(entry),
    };
  };
  const tipNode = (c) =>
    c instanceof Node
      ? c
      : h(
          'div',
          null,
          c.title
            ? h(
                'div',
                { class: `tip-t${c.sign ? ' signed' : ''}` },
                c.sign,
                c.title,
                [c.sub]
                  .flat()
                  .filter(Boolean)
                  .map((text) => h('div', { class: 'note', text })),
              )
            : null,
          c.rows?.length
            ? h(
                'dl',
                null,
                c.rows.map(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })]),
              )
            : null,
          c.body,
          c.note ? h('div', { class: 'tip-n', text: c.note }) : null,
        );
  const box = () => document.getElementById('tip');
  const place = (x, y, gap) => {
    const b = box(),
      { width: w, height: t } = b.getBoundingClientRect(),
      W = document.documentElement.clientWidth;
    b.style.left = `${Math.max(8, Math.min(W - w - 8, x + gap + w > W - 8 && x - gap - w > 8 ? x - gap - w : x + gap))}px`;
    b.style.top = `${Math.max(8, y + gap + t > innerHeight - 8 ? y - gap - t : y + gap)}px`;
  };
  const tipListeners = new Set();
  /** Calls fn(el) when the tooltip moves to another element, and fn(null) when it closes. */
  OB.onTip = (fn) => {
    tipListeners.add(fn);
    return () => tipListeners.delete(fn);
  };
  const tipMoved = () => {
    for (const fn of tipListeners) guarded({ id: 'tooltip' }, 'listener', () => fn(tipFor));
  };
  const showTip = (el, x, y) => {
    if (el !== tipFor) {
      tipFor?.removeAttribute('aria-describedby');
      tipFor = el;
      box().replaceChildren(tipNode(tips.get(el)()));
      box().hidden = false;
      el.setAttribute('aria-describedby', 'tip');
      tipMoved();
    }
    place(x, y, 14);
  };
  const hideTip = () => {
    if (!tipFor) return;
    tipFor.removeAttribute('aria-describedby');
    tipFor = null;
    box().hidden = true;
    tipMoved();
  };
  OB.hideTip = hideTip;

  // ---------------------------------------------------------------- hover, shared by every component

  /** Marks everything that shows the hovered configuration: [data-cfg="key"] and [data-cfg-in="key key"] get .is-on. */
  const paintHover = () => {
    const key = OB.state.hover;
    document.body.classList.toggle('has-hover', Boolean(key));
    for (const el of document.querySelectorAll('.is-on')) el.classList.remove('is-on');
    if (!key) return;
    for (const el of document.querySelectorAll('[data-cfg], [data-cfg-in]'))
      if (el.dataset.cfg === key || el.dataset.cfgIn?.split(' ').includes(key)) el.classList.add('is-on');
  };
  const pointAt = (target, x, y) => {
    const el = target.closest?.('[data-tip]'),
      control = target.closest?.('button, a');
    // A button inside a row does its own thing: the row lights up, but its tooltip would cover what the button opens.
    if (el && !(control && el !== control && el.contains(control)) && tips.has(el)) showTip(el, x, y);
    else hideTip();
    OB.set({ hover: target.closest?.('[data-cfg]')?.dataset.cfg ?? null });
  };

  // ---------------------------------------------------------------- registry

  const guarded = (c, step, fn) => {
    try {
      fn();
    } catch (error) {
      console.error(`${c.id}: ${step} failed`, error);
    }
  };
  /** A section whose component drew nothing is hidden, with its navigation link. */
  const reveal = ({ el }) => {
    const section = el.closest('.sec');
    if (!section) return;
    section.hidden = !el.childNodes.length;
    document.querySelector(`.nav a[href="#${section.id}"]`)?.toggleAttribute('hidden', section.hidden);
  };
  const refresh = (changed) => {
    // What a tooltip is about may be redrawn: only a hover leaves every element in place.
    if (changed.size > 1 || !changed.has('hover')) hideTip();
    for (const m of mounted) guarded(m.component, 'update', () => m.component.update?.(OB.state, changed, m.ctx));
    for (const fn of listeners) guarded({ id: 'listener' }, 'update', () => fn(OB.state, changed));
    if (IN_HASH.some((k) => changed.has(k))) {
      try {
        history.replaceState(null, '', OB.formatHash(OB.state, OB.data) || location.pathname + location.search);
      } catch {
        /* a sandboxed frame may refuse */
      }
    }
    if (changed.size > 1 || !changed.has('hover')) mounted.forEach(reveal);
    paintHover();
  };

  /**
   * Mounts every component into its [data-component="id"] element, then updates it once with changed = {'mount'}.
   * ctx: { data, controls (the right side of the section heading, or null), width() (the element's width in px, or the page column's while the section is hidden) }.
   */
  OB.start = (data) => {
    OB.data = data;
    OB.state = { ...DEFAULTS, ...OB.parseHash(location.hash, data) };
    for (const el of document.querySelectorAll('[data-arrow]')) el.replaceWith(OB.arrow());
    const column = document.getElementById('top');
    const columnWidth = () => {
      const c = getComputedStyle(column);
      return column.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
    };
    for (const component of parts) {
      const el = document.querySelector(`[data-component="${component.id}"]`);
      if (!el) {
        console.error(`${component.id}: no mount point`);
        continue;
      }
      const ctx = {
        data,
        controls: el.closest('.sec')?.querySelector('[data-controls]') ?? null,
        width: () => el.getBoundingClientRect().width || columnWidth(),
      };
      const m = { component, el, ctx };
      guarded(component, 'mount', () => {
        component.mount(el, ctx);
        mounted.push(m);
      });
      guarded(component, 'update', () => component.update?.(OB.state, new Set(['mount']), ctx));
      reveal(m);
    }

    // A finger has no hover, so a tap stands in for one until the next tap or a scroll. The browser follows a tap with
    // events that end a hover (pointerleave, focusout); after a touch they are ignored. A finger that starts a scroll
    // gets pointercancel instead of pointerup, so scrolling opens nothing. The browser aims a tap at the nearest control,
    // which can be a neighbour, so what is under the finger is looked up.
    let input = 'mouse';
    const leave = () => {
      hideTip();
      OB.set({ hover: null });
    };
    document.addEventListener('pointerdown', (e) => {
      input = e.pointerType;
    });
    document.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch')
        pointAt(document.elementFromPoint(e.clientX, e.clientY) ?? e.target, e.clientX, e.clientY);
    });
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') {
        input = e.pointerType;
        pointAt(e.target, e.clientX, e.clientY);
      }
    });
    document.documentElement.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') leave();
    });
    const beside = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left + Math.min(r.width, 240), r.bottom - 8];
    };
    document.addEventListener('focusin', (e) => {
      if (!e.target.matches(':focus-visible')) return;
      pointAt(e.target, ...beside(e.target));
    });
    document.addEventListener('focusout', () => {
      if (input !== 'touch') leave();
    });
    document.addEventListener(
      'keydown',
      (e) => {
        input = 'key';
        if (e.key === 'Escape') leave();
      },
      { capture: true },
    );
    // A chart that scrolls sideways moves its marks from under a tapped tooltip as the page does.
    // Moving the focus can scroll the page too: the tooltip then follows its element.
    addEventListener(
      'scroll',
      (e) => {
        if (input === 'touch') return leave();
        const focused = document.activeElement,
          r = input === 'key' && tipFor?.contains(focused) ? focused.getBoundingClientRect() : null;
        if (r && r.bottom > 0 && r.top < innerHeight) place(...beside(focused), 14);
        else if (e.target === document) hideTip();
      },
      { passive: true, capture: true },
    );

    // The hash holds the state, so an in-page link scrolls without replacing it.
    document.addEventListener('click', (e) => {
      const id = e.target.closest?.('a[href^="#"]')?.getAttribute('href').slice(1);
      const to = id && document.getElementById(id);
      if (!to) return;
      e.preventDefault();
      to.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      to.setAttribute('tabindex', '-1');
      to.focus({ preventScroll: true });
    });
    addEventListener('hashchange', () => {
      if (!location.hash || location.hash.includes('=')) OB.set(OB.parseHash(location.hash, data));
    });

    let width = column.clientWidth;
    new ResizeObserver(() => {
      const now = column.clientWidth;
      if (now !== width) {
        width = now;
        refresh(new Set(['width']));
      }
    }).observe(column);
    // Text is as wide as its font, so a part that measures any draws again once the embedded fonts are in.
    Promise.allSettled([...document.fonts].map((face) => face.load())).then(() => refresh(new Set(['fonts', 'width'])));
  };
})(globalThis);
