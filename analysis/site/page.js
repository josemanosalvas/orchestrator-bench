// Orchestrator-Bench results page. Everything below is drawn from the JSON in
// <script id="data"> (written by analysis/scripts/build-site.mjs): no number on
// the page is typed here.
//
// Two layers. The first (formatting, scales, the findings sentences, forest and
// scatter geometry, key labels) is pure: it takes the data as an argument and
// never touches the DOM, so analysis/test/site-page.test.mjs loads this file in
// node:vm and checks it. The second, init(), draws the page; it runs only where
// there is a document. Sections of init, top to bottom: helpers, theme, opening,
// suite state, leaderboard, forest plot, scatter, task grid, method.
'use strict';
var OBPage = (function () {
  const MINUS = '−';

  // ================================================================ pure layer

  // ---------------------------------------------------------------- numbers
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  // A minus sign is U+2212 so that signed columns line up.
  const neg = (str) => str.replace(/^-/, MINUS);
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const pctCi = (ci) => (ci ? `${neg((ci[0] * 100).toFixed(1))}–${neg((ci[1] * 100).toFixed(1))}` : 'no interval');
  const signed = (v, digits) => (v > 0 ? '+' : '') + neg(v.toFixed(digits));
  const pts = (d) => `${signed(d * 100, 1)} pts`;
  const usd = (v, digits = 3) => `$${v.toFixed(digits)}`;
  const usdSigned = (v, digits = 3) => `${v > 0 ? '+' : v < 0 ? MINUS : ''}$${Math.abs(v).toFixed(digits)}`;
  const bracket = (ci, f) => (ci ? `[${f(ci[0])}, ${f(ci[1])}]` : '[no interval]');
  const minutes = (sec) => (sec >= 90 ? `${(sec / 60).toFixed(1)} min` : `${Math.round(sec)} s`);
  const range = (ns) => (Math.min(...ns) === Math.max(...ns) ? `${ns[0]}` : `${Math.min(...ns)} to ${Math.max(...ns)}`);
  /** Text from docs/limitations.md and set descriptions, without Markdown punctuation. */
  const plain = (t) => String(t).replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  // ---------------------------------------------------------------- effect status

  /** An interval of [0, 0]: the two sides were equal on every common task, so there is no spread to resample. */
  const isTie = (d) => Boolean(d?.ci95) && d.ci95[0] === 0 && d.ci95[1] === 0;
  /** Status of a difference: 'fav' or 'unfav' (interval excludes zero), 'nd' (includes zero), 'tie' ([0, 0]), 'none' (no interval). */
  function statusOf(d, higherIsBetter = true) {
    if (!d.ci95) return 'none';
    if (isTie(d)) return 'tie';
    if (!d.excludes_zero) return 'nd';
    return (d.diff > 0) === higherIsBetter ? 'fav' : 'unfav';
  }
  const STATUS_WORD = {
    fav: 'interval excludes zero, favours the pair',
    unfav: 'interval excludes zero, disfavours the pair',
    nd: 'interval includes zero: not distinguishable',
    tie: 'same on every common task: interval [0, 0], no spread to resample',
    none: 'no interval: one common task',
  };

  // ---------------------------------------------------------------- configurations

  const level = (r) => (r.thinking ? ` ${r.thinking}` : '');
  /** A configuration as one line of plain text: planner level → executor level, scout, session. */
  function cfgText(e) {
    let t = `${e.planner.model}${level(e.planner)}`;
    if (e.mode === 'pair' && e.executor) t += ` → ${e.executor.model}${level(e.executor)}`;
    if (e.scout) t += ` + scout ${e.scout.model}${level(e.scout)}`;
    if (e.session) t += ` (${e.session.kind}, ${e.session.user})`;
    return t;
  }
  /** Configuration texts that two rows of one suite share: such rows are told apart by their scaffold. */
  function sharedLabels(entries) {
    const n = new Map();
    for (const e of entries) n.set(cfgText(e), (n.get(cfgText(e)) ?? 0) + 1);
    return new Set([...n].filter(([, k]) => k > 1).map(([t]) => t));
  }
  const labelText = (e, shared) => (shared.has(cfgText(e)) ? `${cfgText(e)} (${e.scaffold})` : cfgText(e));
  /** A judging unit in a few characters; the detail gives the full name. */
  const unitShort = (u) => u.replace(/^swebench-pro-/, '').replace(/^long-vague-session\//, 'lvs/');
  const isPosthocSuite = (suite) => Boolean(suite.posthoc_subset_of);
  const shortName = (suite) => suite.short ?? suite.title;

  // ---------------------------------------------------------------- scales

  /** A clean tick step for a linear axis of the given span; a span of zero or less is treated as 1. */
  function niceStep(span, target = 5) {
    const raw = (span > 0 && Number.isFinite(span) ? span : 1) / target;
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw);
  }
  /** A linear scale over [lo, hi] mapped to [pad, w − pad]. An empty or zero-width domain falls back to ±half around zero. */
  function linearScale(lo, hi, w, pad, half = 1) {
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || !(hi > lo)) {
      const m = Math.max(Number.isFinite(lo) ? Math.abs(lo) : 0, Number.isFinite(hi) ? Math.abs(hi) : 0) || half;
      lo = -m; hi = m;
    }
    const step = niceStep(hi - lo);
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let t = a; t <= b + step / 1e6; t += step) ticks.push(Math.round(t / step) * step);
    return { x: (v) => pad + ((v - a) / (b - a)) * (w - 2 * pad), ticks, grid: ticks, domain: [a, b] };
  }
  /**
   * Symmetric log scale for cost differences: x ↦ sign(x)·log10(1 + |x|/C). It is close to linear near zero
   * (within a few cents) and logarithmic beyond, so cents and dollars both read.
   */
  const SYMLOG_C = 0.05;
  const symlog = (v) => Math.sign(v) * Math.log10(1 + Math.abs(v) / SYMLOG_C);
  const SYMLOG_MARKS = [0.1, 0.3, 1, 3, 10, 30, 100];
  function symlogScale(lo, hi, w, pad) {
    lo = Number.isFinite(lo) ? Math.min(lo, 0) : 0;
    hi = Number.isFinite(hi) ? Math.max(hi, 0) : 0;
    const top = SYMLOG_MARKS.find((m) => m >= Math.max(-lo, hi, 0.1)) ?? SYMLOG_MARKS.at(-1);
    let a = lo < 0 ? -(SYMLOG_MARKS.find((m) => m >= -lo) ?? top) : 0;
    let b = hi > 0 ? (SYMLOG_MARKS.find((m) => m >= hi) ?? top) : 0;
    if (a === b) { a = -top; b = top; }
    const A = symlog(a), B = symlog(b);
    const x = (v) => pad + ((symlog(v) - A) / (B - A)) * (w - 2 * pad);
    // Every mark gets a gridline; a mark gets a label only where its text clears its neighbours',
    // preferring zero and the larger magnitudes.
    const all = [0, ...SYMLOG_MARKS.flatMap((m) => [m, -m])].filter((t) => t >= a && t <= b);
    const textW = (t) => (t === 0 ? 1 : String(Math.abs(t)).length + 1 + (t < 0 ? 1 : 0)) * 6.8;
    const ticks = [];
    for (const t of [...all].sort((p, q) => (p === 0 ? -1 : q === 0 ? 1 : Math.abs(q) - Math.abs(p)))) {
      if (ticks.every((u) => Math.abs(x(u) - x(t)) >= (textW(u) + textW(t)) / 2 + 8)) ticks.push(t);
    }
    return { x, ticks: ticks.sort((p, q) => p - q), grid: all, domain: [a, b] };
  }

  // ---------------------------------------------------------------- findings

  /** The headline comparisons: the pair completed every task of its suite (so it is ranked) and a baseline matches exactly. */
  const headline = (data) => data.suites.flatMap((x) => x.comparisons.filter((c) => c.baseline && c.pair_ranked).map((c) => ({ x, c })));
  /** Headline comparisons whose baseline ran a partial or post-hoc task set. */
  const oddBaselines = (data) => headline(data).filter(({ c }) => c.baseline_posthoc || c.baseline_full_coverage === false);

  /**
   * Per measure, for one baseline role: n, the sign of the difference whatever the interval (pos, neg),
   * the intervals that exclude zero on each side (posX, negX), those that include it (inc), the exact ties
   * among them (tie), and which side favours the pair (fav, unfav). For cost, positive means the pair costs more.
   */
  function measureCounts(summary, role) {
    const r = summary[role];
    const res = r.resolved, jd = r.judged, co = r.cost;
    const out = {
      resolved: { n: r.comparisons, pos: res.positive, neg: res.negative, posX: res.higher, negX: res.lower, inc: res.indistinguishable, tie: res.identical_on_every_task },
      judged: { n: jd.comparisons, of: r.comparisons, pos: jd.positive, neg: jd.negative, posX: jd.higher, negX: jd.lower, inc: jd.indistinguishable, tie: 0 },
      cost: { n: r.comparisons, pos: co.higher, neg: co.lower, posX: co.higher_excluding_zero, negX: co.lower_excluding_zero, inc: r.comparisons - co.higher_excluding_zero - co.lower_excluding_zero, tie: 0 },
    };
    for (const [k, t] of Object.entries(out)) {
      const lowerIsBetter = k === 'cost';
      t.fav = lowerIsBetter ? t.negX : t.posX;
      t.unfav = lowerIsBetter ? t.posX : t.negX;
      t.nd = t.inc - t.tie;
    }
    return out;
  }

  const ROLE_KEYS = ['planner_alone', 'executor_alone'];
  /** "3 common tasks", "1 common task". */
  const commonTasks = (n) => `${n} common ${n === 1 ? 'task' : 'tasks'}`;
  /**
   * The findings in words, built from data.summary and the comparisons only. Every count is of differences
   * whose 95% interval excludes zero, so one counting basis serves the whole opening.
   * verdict: one sentence answering the page's question; rows: one short phrase per measure, for the tally rows;
   * scope: which comparisons are counted; ties: the common-task counts of the exact ties.
   */
  function findingText(data) {
    const sm = data.summary;
    const counts = Object.fromEntries(ROLE_KEYS.map((role) => [role, measureCounts(sm, role)]));
    const [P, E] = ROLE_KEYS.map((role) => counts[role]);
    const N = sm.comparisons;
    const ties = headline(data).filter(({ c }) => isTie(c.resolved_rate)).map(({ c }) => c.common_tasks);
    const sum = (m, k) => P[m][k] + E[m][k];
    const up = sum('resolved', 'posX'), down = sum('resolved', 'negX');
    const costMore = sum('cost', 'posX'), costLess = sum('cost', 'negX');
    const ways = up === down ? `${up} each way` : `${up} higher, ${down} lower`;
    const verdict = `Of ${N} pair-versus-single comparisons, ${up + down} show a difference in resolved rate${up + down ? ` (${ways})` : ''} `
      + `and ${costMore} show the pair costing more${costLess ? ` (${costLess} costing less)` : ''}.`;
    const excl = (m) => sum(m, 'posX') + sum(m, 'negX');
    const J = P.judged.n + E.judged.n;
    const rows = {
      resolved: `${excl('resolved')} of ${N} differ${ties.length ? ` · ${plural(ties.length, 'exact tie')}` : ''}`,
      judged: `${excl('judged')} of ${J} differ${J < N ? ` · ${N - J} not judged` : ''}`,
      cost: costLess ? `${excl('cost')} of ${N} differ` : `${costMore} of ${N} cost more`,
    };
    const k = sm.posthoc_or_partial_baseline;
    const scope = `Counted: ${N} of ${sm.all_comparisons} comparisons, the ranked pairs with an exact single-model baseline.`
      + (sm.posthoc_subset ? ` The ${plural(sm.posthoc_subset, 'comparison')} of the post-hoc subset ${sm.posthoc_subset === 1 ? 'is' : 'are'} left out; “All comparisons” shows ${sm.posthoc_subset === 1 ? 'it' : 'them'}.` : '')
      + (k ? ` ${k} of the ${N} ${k === 1 ? 'uses a baseline' : 'use baselines'} on a partial or post-hoc task set, tagged in the figure.` : '');
    return { counts, verdict, rows, scope, ties };
  }

  // ---------------------------------------------------------------- comparison caveats

  /**
   * What a comparison's two sides ran, kept apart: coverage (a side that did not run every task of its task set)
   * and selection (a side whose task set was chosen from results). Each lists the sides it applies to.
   */
  function cmpCaveats(c) {
    const sides = [['pair', c.pair_full_coverage, c.pair_posthoc, c.pair_coverage], ['baseline', c.baseline_full_coverage, c.baseline_posthoc, c.baseline_coverage]]
      .filter(([side]) => side === 'pair' || c.baseline);
    const partial = sides.filter(([, full]) => full === false).map(([side, , , cov]) => ({ side, coverage: cov }));
    const posthoc = sides.filter(([, , ph]) => ph === true).map(([side]) => side);
    const whoOf = (list) => (list.length === 2 ? 'both sides' : list[0]);
    const tags = [
      partial.length ? { kind: 'partial', text: `partial: ${whoOf(partial.map((p) => p.side))}` } : null,
      posthoc.length ? { kind: 'posthoc', text: `post-hoc: ${whoOf(posthoc)}` } : null,
    ].filter(Boolean);
    const words = [
      ...partial.map((p) => `${p.side} ran part of its task set (${p.coverage})`),
      posthoc.length ? `${posthoc.length === 2 ? 'both sides ran' : `${posthoc[0]} ran`} a task set chosen from results (post-hoc)` : null,
    ].filter(Boolean);
    return { partial, posthoc, tags, text: words.join('; ') };
  }

  // ---------------------------------------------------------------- forest geometry

  const PANELS = [
    { key: 'resolved', title: 'Δ resolved rate', unit: 'percentage points', get: (c) => c.resolved_rate, k: 100, half: 10, higherIsBetter: true,
      tick: (t) => neg(String(t)), fmt: (v) => signed(v * 100, 1), dir: ['pair lower', 'pair higher'], dirShort: ['lower', 'higher'], none: 'no value' },
    { key: 'judged', title: 'Δ judged score', unit: 'points (0–10), first judging unit', get: (c) => c.judged?.[0] ?? null, k: 1, half: 1, higherIsBetter: true,
      tick: (t) => neg(String(t)), fmt: (v) => signed(v, 2), dir: ['pair lower', 'pair higher'], dirShort: ['lower', 'higher'], none: 'no judged sets' },
    { key: 'cost', title: 'Δ cost per task', unit: 'USD, symmetric log scale', get: (c) => c.cost_usd, k: 1, higherIsBetter: false, log: true,
      tick: (t) => (t === 0 ? '0' : `${t < 0 ? MINUS : ''}$${Math.abs(t)}`), fmt: (v) => usdSigned(v), dir: ['cheaper', 'costs more'], dirShort: ['cheaper', 'dearer'], none: 'no value' },
  ];
  /** The direction line under a panel's axis, on one line: "← pair lower | pair higher →". */
  const dirLine = (p, short = false) => { const [a, b] = short ? p.dirShort : p.dir; return `← ${a} | ${b} →`; };

  /**
   * The rows of a forest tooltip, one per panel, as plain strings: the panel's title, the difference with its
   * interval, and a note (its status, and the judged sets and unit where there are some).
   */
  function forestTipRows(r) {
    return PANELS.map((p) => {
      const d = p.get(r.c);
      if (!d) return { title: p.title, value: p.key === 'judged' ? 'no judged sets in common' : '—', note: '' };
      return { title: p.title, value: `${p.fmt(d.diff)} ${bracket(d.ci95, p.fmt)}${p.key === 'resolved' ? ' pts' : ''}`, note: `${STATUS_WORD[statusOf(d, p.higherIsBetter)]}${d.sets ? ` · ${d.sets} sets, ${d.unit}` : ''}` };
    });
  }
  /** The heading lines of a forest tooltip, as plain strings. */
  function forestTipHead(r) {
    const { x, c, pair, base } = r;
    const cv = cmpCaveats(c);
    return [
      `${pair.scaffold}: ${cfgText(pair)}`,
      `vs ${c.baseline_role}: ${base.scaffold}: ${cfgText(base)}`,
      `${x.title} · ${commonTasks(c.common_tasks)} · runs ${c.runs_pair} / ${c.runs_baseline} · coverage ${c.pair_coverage} / ${c.baseline_coverage}`,
      cv.text ? cap(cv.text) : null,
    ].filter(Boolean);
  }

  /** Comparisons with a baseline for a selection { suite: 'all' | id, scope: 'headline' | 'all', role: 'both' | role }, grouped by role. */
  function forestSelect(data, sel) {
    const rows = data.suites.filter((x) => sel.suite === 'all' || x.id === sel.suite).flatMap((x) => {
      const ix = new Map(x.entries.map((e) => [e.entry, e]));
      return x.comparisons
        .filter((c) => c.baseline && (sel.scope === 'all' || c.pair_ranked) && (sel.role === 'both' || c.baseline_role === sel.role))
        .map((c) => ({ x, c, pair: ix.get(c.pair), base: ix.get(c.baseline) }));
    });
    return ['planner alone', 'executor alone'].flatMap((role) => rows.filter((r) => r.c.baseline_role === role));
  }
  /** Why the forest is empty: a post-hoc subset ranks no pair, so the default scope shows none of its comparisons. */
  function emptyForestText(data, sel) {
    const x = data.suites.find((s) => s.id === sel.suite);
    if (x?.posthoc_subset_of && sel.scope !== 'all' && forestSelect(data, { ...sel, scope: 'all' }).length) {
      return 'A post-hoc subset has no ranked pair, so none of its comparisons is counted. Choose “All comparisons” to see them.';
    }
    return 'No comparison with a baseline matches these controls.';
  }
  /** One scale per panel over every value and interval end of the rows; `empty` when no row has a value. */
  function forestScales(rows, panels, pw, pad) {
    return panels.map((p) => {
      const vals = rows.flatMap(({ c }) => { const d = p.get(c); return d ? [d.diff, ...(d.ci95 ?? [])] : []; }).map((v) => v * p.k);
      const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
      const sc = p.log ? symlogScale(lo, hi, pw, pad) : linearScale(lo, hi, pw, pad, p.half);
      return { ...sc, empty: vals.length === 0 };
    });
  }
  /** Per row and panel: the mark's x, the interval's ends and the status, or null when the row has no value there. */
  function forestCoords(rows, panels, scales) {
    return rows.map(({ c }) => panels.map((p, i) => {
      const d = p.get(c);
      if (!d) return null;
      const x = scales[i].x;
      return { x: x(d.diff * p.k), ci: d.ci95 ? d.ci95.map((v) => x(v * p.k)) : null, zero: x(0), st: statusOf(d, p.higherIsBetter) };
    }));
  }

  // ---------------------------------------------------------------- scatter geometry

  const SCATTER_M = { l: 44, r: 30, t: 12, b: 46 };
  const LOG_TICKS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
  const usdTick = (v) => (v === 0 ? '$0' : v < 1 ? `$${v.toFixed(2)}` : `$${v}`);
  /** On a log axis, a row with no cost cannot be placed. */
  const scatterPlotted = (entries, log) => entries.filter((e) => Number.isFinite(e.mean_cost_usd) && (!log || e.mean_cost_usd > 0));
  /** Two entries may be joined or compared on a chart only if they ran the same task set. */
  const sameTaskSet = (a, b) => a.task_set === b.task_set && (a.ranked ? b.ranked : !b.ranked && a.partial_task_set === b.partial_task_set);

  /** Scales of one scatter panel: cost on x (log or linear), % resolved on y from zero to the first quarter mark above every interval. */
  function scatterScales(entries, { log, W, H, M = SCATTER_M }) {
    const costs = entries.map((e) => e.mean_cost_usd).filter((v) => Number.isFinite(v) && (!log || v > 0));
    let X, xticks;
    if (log) {
      let lo = costs.length ? Math.min(...costs) / 1.35 : 0.1, hi = costs.length ? Math.max(...costs) * 1.35 : 1;
      // The axis reaches the nearest log marks on both sides, so it always has labelled ends.
      lo = [...LOG_TICKS].reverse().find((t) => t <= lo) ?? lo;
      hi = LOG_TICKS.find((t) => t >= hi) ?? hi;
      if (!(hi > lo)) hi = lo * 10;
      const L = Math.log10(lo), R = Math.log10(hi);
      X = (v) => M.l + ((Math.log10(v) - L) / (R - L)) * (W - M.l - M.r);
      xticks = LOG_TICKS.filter((t) => t >= lo && t <= hi);
    } else {
      const { ticks } = linearScale(0, (Math.max(0, ...costs) * 1.08) || 1, W, 0);
      const top = ticks.at(-1) > 0 ? ticks.at(-1) : 1;
      X = (v) => M.l + (v / top) * (W - M.l - M.r);
      xticks = ticks.filter((t) => t >= 0);
    }
    // Drop x tick labels that would touch.
    const keptX = [];
    for (const t of xticks) if (!keptX.length || X(t) - X(keptX.at(-1)) >= usdTick(t).length * 7 + 6) keptX.push(t);
    const upper = (e) => e.resolved_rate_tasks.ci95?.[1] ?? e.resolved_rate_tasks.value;
    const yTop = [0.25, 0.5, 0.75, 1].find((q) => entries.every((e) => upper(e) <= q)) ?? 1;
    const Y = (v) => M.t + (1 - v / yTop) * (H - M.t - M.b);
    const yticks = [0, 0.25, 0.5, 0.75, 1].filter((q) => q <= yTop).flatMap((q) => (yTop <= 0.5 && q < yTop ? [q, q + 0.125] : [q]));
    return { X, Y, xticks, keptX, yTop, yticks, M };
  }

  /**
   * Labels for the marks of one task set, in table order: ranked rows carry their rank, with a letter
   * for tied rows (2a, 2b); partial rows carry their task-set letter and a number within the set (A1, A2).
   */
  function keyLabels(entries) {
    const ranked = entries.filter((e) => e.ranked);
    const ties = new Map();
    for (const e of ranked) ties.set(e.rank, (ties.get(e.rank) ?? 0) + 1);
    const seen = new Map(), out = new Map();
    for (const e of ranked) {
      const i = (seen.get(e.rank) ?? 0) + 1;
      seen.set(e.rank, i);
      out.set(e.entry, ties.get(e.rank) > 1 ? `${e.rank}${String.fromCharCode(96 + i)}` : `${e.rank}`);
    }
    const inSet = new Map();
    for (const e of entries.filter((r) => !r.ranked)) {
      const i = (inSet.get(e.partial_task_set) ?? 0) + 1;
      inSet.set(e.partial_task_set, i);
      out.set(e.entry, `${e.partial_task_set}${i}`);
    }
    return out;
  }

  /** The task-set choices of a suite's scatter, or null when every row is ranked. */
  function scatterSetOptions(x) {
    const letters = [...new Set(x.entries.filter((e) => !e.ranked).map((e) => e.partial_task_set))];
    if (!letters.length) return null;
    return [...(x.entries.some((e) => e.ranked) ? [['ranked', 'Ranked']] : []), ['all', 'All'], ...letters.map((l) => [l, l])];
  }
  /** Ranked rows by default; a post-hoc subset (nothing ranked by design) shows all its rows. */
  const scatterSetDefault = (x) => (x.entries.some((e) => e.ranked) ? 'ranked' : 'all');
  const scatterShows = (e, set) => (set === 'ranked' ? e.ranked : set === 'all' ? true : !e.ranked && e.partial_task_set === set);

  // ---------------------------------------------------------------- cost split

  const COST_PART = { scout: 'scout', solo: 'single model', planner: 'planner', executor: 'executor' };
  const COST_ORDER = ['scout', 'solo', 'planner', 'executor'];
  /**
   * The segments of a cost-split bar in the order the work happens, each with its share, its word, and its
   * width as a percentage of the bar: the share itself, so the drawn widths are the data's.
   */
  function costSegments(split) {
    if (!split) return [];
    const keys = [...COST_ORDER.filter((k) => k in split), ...Object.keys(split).filter((k) => !COST_ORDER.includes(k))];
    const parts = keys.map((k) => [k, split[k]]).filter(([, v]) => v > 0);
    const total = parts.reduce((a, [, v]) => a + v, 0) || 1;
    return parts.map(([k, v]) => ({ key: k, share: v, word: `${COST_PART[k] ?? k} ${Math.round(v * 100)}%`, width: (v / total) * 100 }));
  }

  // ================================================================ DOM layer

  function init(DATA) {
    const SVGNS = 'http://www.w3.org/2000/svg';
    const REPO = DATA.repository;
    const blob = (path) => `${REPO}/blob/main/${path}`;
    const tree = (path) => `${REPO}/tree/main/${path}`;
    const SMALL = DATA.thresholds.small_task_count;

    // -------------------------------------------------------------- helpers

    /** An element. `attrs` keys: class, text; on<event> handlers; dataset; style; anything else as an attribute. */
    function h(tag, attrs, ...kids) { return build(document.createElement(tag), attrs, kids); }
    function s(tag, attrs, ...kids) { return build(document.createElementNS(SVGNS, tag), attrs, kids); }
    function build(node, attrs, kids) {
      for (const [k, v] of Object.entries(attrs ?? {})) {
        if (v == null || v === false) continue;
        if (k === 'class') node.setAttribute('class', v);
        else if (k === 'text') node.textContent = v;
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) node.style.setProperty(p, x);
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v === true ? '' : v);
      }
      for (const kid of kids.flat(Infinity)) {
        if (kid == null || kid === false) continue;
        node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
      }
      return node;
    }
    const $ = (id) => document.getElementById(id);
    const clear = (node) => { node.replaceChildren(); return node; };
    /** Replace a node's children; null and false children are skipped. */
    const fill = (node, ...kids) => build(clear(node), null, kids);

    /**
     * A control's handler. Controls carry data-fk, a key that survives a re-render: after the handler runs,
     * focus returns to the element with the key that had it, so the keyboard user stays on the control.
     */
    const act = (fn) => (ev) => {
      const fk = document.activeElement?.getAttribute?.('data-fk');
      keepScroll(() => fn(ev));
      if (fk) {
        const el = document.querySelector(`[data-fk="${fk.replace(/"/g, '')}"]`);
        if (el && el !== document.activeElement) el.focus({ preventScroll: true });
      }
      refreshCues();
    };
    /**
     * Run a re-render and keep each horizontal scroll where it was: scroll containers carry data-sk, a key that
     * survives the re-render, and a container drawn again under the same key gets its old scrollLeft back.
     */
    function keepScroll(fn) {
      const before = new Map([...document.querySelectorAll('[data-sk]')].map((el) => [el.dataset.sk, el.scrollLeft]));
      fn();
      for (const el of document.querySelectorAll('[data-sk]')) {
        // A container the re-render scrolled on purpose (the tab strip, to show the chosen tab) keeps its new place.
        if (el.moved) { el.moved = false; continue; }
        const left = before.get(el.dataset.sk);
        if (left && el.scrollLeft !== left) el.scrollLeft = left;
      }
    }

    /** The mark for an effect status: filled circle, filled diamond, hollow circle, hollow square (tie), cross (no interval). */
    function statusMark(kind, cx, cy, r = 5) {
      if (kind === 'unfav') {
        const d = r * 1.25;
        return s('path', { class: 'g-unfav', d: `M${cx} ${cy - d}L${cx + d} ${cy}L${cx} ${cy + d}L${cx - d} ${cy}Z` });
      }
      if (kind === 'tie') return s('rect', { class: 'g-tie', x: cx - r + 0.75, y: cy - r + 0.75, width: 2 * r - 1.5, height: 2 * r - 1.5 });
      if (kind === 'none') { const d = r * 0.8; return s('path', { class: 'g-none', d: `M${cx - d} ${cy - d}L${cx + d} ${cy + d}M${cx + d} ${cy - d}L${cx - d} ${cy + d}` }); }
      return s('circle', { class: kind === 'fav' ? 'g-fav' : 'g-nd', cx, cy, r: kind === 'nd' ? r - 0.75 : r });
    }
    const statusIcon = (kind, size = 14) => s('svg', { viewBox: '0 0 14 14', width: size, height: size, 'aria-hidden': 'true' }, statusMark(kind, 7, 7, 4.5));

    /** The mode glyph, the same family as the scatter's marks: a circle for a single model; for a pair, a square (the planner) linked to a smaller one (the executor). */
    function modeGlyph(mode) {
      if (mode === 'pair') {
        return s('svg', { class: 'glyph', viewBox: '0 0 22 12', width: 22, height: 12, role: 'img', 'aria-label': 'pair' },
          s('line', { class: 'g-link', x1: 8, y1: 6, x2: 16, y2: 6 }),
          s('rect', { class: 'g-pair', x: 1, y: 2, width: 8, height: 8, rx: 1 }),
          s('rect', { class: 'g-pair', x: 15, y: 3.5, width: 5, height: 5, rx: 0.75 }));
      }
      return s('svg', { class: 'glyph', viewBox: '0 0 22 12', width: 22, height: 12, role: 'img', 'aria-label': 'single model' },
        s('circle', { class: 'g-single', cx: 5, cy: 6, r: 4 }));
    }

    /** Horizontal strips that scroll show a fade at the right edge while there is more to the right. */
    function updateCue(el) { el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 2); el.classList.toggle('more-l', el.scrollLeft > 2); }
    function refreshCues() { for (const el of document.querySelectorAll('.cue')) updateCue(el); }
    document.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.classList.contains('cue')) updateCue(e.target); }, true);

    // -------------------------------------------------------------- tooltip

    const tip = $('tip');
    function showTip(content, x, y) {
      clear(tip).append(...[content].flat(Infinity).filter(Boolean));
      tip.hidden = false;
      const r = tip.getBoundingClientRect();
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      let left = x + 14, top = y + 14;
      if (left + r.width > vw - 8) left = Math.max(8, x - r.width - 14);
      if (top + r.height > vh - 8) top = Math.max(8, y - r.height - 14);
      tip.style.left = `${left}px`; tip.style.top = `${top}px`;
    }
    const hideTip = () => { tip.hidden = true; };
    /** Hover and keyboard focus show the same tooltip. `content` is called each time. */
    function bindTip(node, content) {
      node.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') showTip(content(), e.clientX, e.clientY); });
      node.addEventListener('pointerleave', hideTip);
      node.addEventListener('focus', () => { const r = node.getBoundingClientRect(); showTip(content(), r.left + r.width / 2, r.bottom); });
      node.addEventListener('blur', hideTip);
    }
    window.addEventListener('scroll', hideTip, { passive: true });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
    const tipRow = (label, value) => h('div', { class: 'tr' }, h('span', { class: 'tl', text: label }), h('span', { class: 'tv', text: value }));

    /** Arrow keys move focus among `items` (a roving tabindex: one tab stop for the whole set). */
    function roving(container, items, { cols = 1 } = {}) {
      items.forEach((el, i) => { el.tabIndex = i === 0 ? 0 : -1; });
      container.addEventListener('keydown', (ev) => {
        const i = items.indexOf(ev.target);
        if (i < 0) return;
        const row = Math.floor(i / cols), col = i % cols, rows = Math.ceil(items.length / cols);
        const to = {
          ArrowRight: cols > 1 && col < cols - 1 ? i + 1 : null,
          ArrowLeft: cols > 1 && col > 0 ? i - 1 : null,
          ArrowDown: row < rows - 1 ? i + cols : null,
          ArrowUp: row > 0 ? i - cols : null,
          Home: ev.ctrlKey || cols === 1 ? 0 : row * cols,
          End: ev.ctrlKey || cols === 1 ? items.length - 1 : row * cols + cols - 1,
        };
        if (!(ev.key in to)) return;
        ev.preventDefault();
        const j = to[ev.key];
        if (j == null || !items[j]) return;
        ev.target.tabIndex = -1; items[j].tabIndex = 0; items[j].focus();
      });
    }

    // -------------------------------------------------------------- theme

    function initTheme() {
      const root = document.documentElement;
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const current = () => root.getAttribute('data-theme') || (media.matches ? 'dark' : 'light');
      const label = () => { $('theme-label').textContent = current() === 'dark' ? 'Dark' : 'Light'; $('theme-toggle').setAttribute('aria-label', `Colour theme: ${current()}. Switch to ${current() === 'dark' ? 'light' : 'dark'}`); };
      $('theme-toggle').addEventListener('click', () => {
        const next = current() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('ob-theme', next); } catch { /* storage may be unavailable */ }
        label();
      });
      media.addEventListener('change', label);
      label();
    }

    // -------------------------------------------------------------- opening and findings

    const F = findingText(DATA);
    const MEASURES = [
      { key: 'resolved', title: 'Resolved rate', words: ['higher', 'lower'] },
      { key: 'judged', title: 'Judged quality', words: ['higher', 'lower'] },
      { key: 'cost', title: 'Cost', words: ['less', 'more'] },
    ];
    const ROLES = [['planner_alone', 'Against the planner alone', 'vs planner'], ['executor_alone', 'Against the executor alone', 'vs executor']];
    const dotsOf = (t) => [...Array(t.fav).fill('fav'), ...Array(t.nd).fill('nd'), ...Array(t.tie).fill('tie'), ...Array(t.unfav).fill('unfav')];
    const tallyWords = (m, t) => { const v = m.key === 'cost' ? 'cost ' : ''; return `interval excludes zero with the pair ${v}${m.words[0]} in ${t.fav}, includes zero in ${t.nd}${t.tie ? `, exact tie in ${t.tie}` : ''}, excludes zero with the pair ${v}${m.words[1]} in ${t.unfav}`; };

    function renderOpening() {
      const t = DATA.totals;
      const suitesProper = t.suites - t.posthoc_subsets;
      $('meta-line').textContent = `v${DATA.version} · runs through ${DATA.latest_run_date} · pass@1 · 95% intervals`;
      $('verdict').textContent = F.verdict;
      fill($('answer-lines'), MEASURES.map((m) => h('li', {},
        h('span', { class: 'a-name', text: m.title }),
        h('div', { class: 'a-marks' }, ROLES.map(([role, label, shortLabel]) => {
          const c = F.counts[role][m.key];
          return h('div', { class: 'a-role' }, h('span', { class: 'a-who', text: shortLabel }),
            h('span', { class: 'dots', role: 'img', 'aria-label': `${label}: ${tallyWords(m, c)}` }, dotsOf(c).map((k) => statusIcon(k, 11))));
        })),
        h('p', { class: 'a-text', text: cap(F.rows[m.key]) }))));
      fill($('answer-scope'),
        h('span', { class: 'k' }, statusIcon('fav', 11), ' favours the pair '),
        h('span', { class: 'k' }, statusIcon('unfav', 11), ' against it '),
        h('span', { class: 'k' }, statusIcon('nd', 11), ' not distinguishable '),
        h('span', { class: 'k' }, statusIcon('tie', 11), ' identical on every task. '),
        'Counted: ranked pairs, where the 95% interval excludes zero. ',
        h('a', { href: '#pair-vs-single', text: `All ${DATA.summary.all_comparisons} comparisons` }));
      fill($('provenance'),
        h('b', { text: t.counted_runs.toLocaleString('en') }), ' runs · ', h('b', { text: t.distinct_configurations }), ' configurations · ',
        h('b', { text: suitesProper }), ` ${suitesProper === 1 ? 'suite' : 'suites'} · `, h('b', { text: t.tasks }), ' tasks · ',
        h('b', { text: t.judgements }), ' blind judgements');
      $('sch-judged').textContent = `where judged: ${t.judged_rows} of ${t.configurations} leaderboard rows`;
      $('sch-desc').textContent = `Single model: a task goes to one model, which reads, plans and edits, and produces a patch. Pair: a task goes to a planner model, which reads and writes a plan; an executor model edits and produces a patch. Every patch, from either mode, is graded by the task's own tests and costed from token usage at list prices; where judged (${t.judged_rows} of ${t.configurations} leaderboard rows), it is also scored 0 to 10 by blind model judges.`;
      $('gh-link').href = REPO;
      $('cite-link').href = blob('CITATION.cff');
      $('licence-link').href = blob('LICENSE');
      $('generated').textContent = `Generated from records/ by ${DATA.generated_by} (schema ${DATA.schema}).`;
    }

    // -------------------------------------------------------------- suites and entries

    const SUITES = DATA.suites;
    const suiteById = new Map(SUITES.map((x) => [x.id, x]));
    // Entry ids repeat across suites (the same configuration ran several), so look them up per suite.
    const entryIndex = new Map(SUITES.flatMap((x) => x.entries.map((e) => [`${x.id}|${e.entry}`, e])));
    const entryOf = (suite, id) => entryIndex.get(`${suite.id}|${id}`);
    const SHARED = new Map(SUITES.map((x) => [x.id, sharedLabels(x.entries)]));
    const labelOf = (x, e) => labelText(e, SHARED.get(x.id));
    const hasPartial = (x) => !isPosthocSuite(x) && x.entries.some((e) => !e.ranked);

    /** The same as cfgText, as nodes: model names in ink, levels muted. */
    function cfgNodes(e) {
      const part = (r) => [r.model, r.thinking ? h('span', { class: 'lvl', text: ` ${r.thinking}` }) : null];
      return [
        part(e.planner),
        h('span', { class: 'ex' },
          e.mode === 'pair' && e.executor ? [h('span', { class: 'arr', text: ' → ' }), part(e.executor)] : null,
          e.scout ? [h('span', { class: 'lvl', text: ' + scout ' }), part(e.scout)] : null,
          e.session ? h('span', { class: 'lvl', text: ` · ${e.session.kind}, ${e.session.user} user` }) : null),
      ];
    }
    const models = (e) => [e.planner, e.executor, e.scout].filter(Boolean).map((r) => r.model);

    const state = {
      suite: SUITES[0].id,
      lb: { mode: 'all', model: '', q: '', partial: false, sort: { key: 'rank', dir: 1 } },
      open: new Set(), // rows whose detail is open, as 'suite|entry'
      forest: { role: 'both', scope: 'headline', suite: 'all', measure: 'resolved' }, // measure: the one panel shown on phones
      scatter: { set: null, log: null },
    };
    const currentSuite = () => suiteById.get(state.suite);
    function setSuite(id, { hash = true } = {}) {
      if (id !== state.suite) {
        state.suite = id;
        state.lb.model = '';
        // A sort chosen in one suite does not carry to the next: each opens in rank order.
        state.lb.sort = { key: 'rank', dir: 1 };
        state.scatter.log = null;
        state.scatter.set = null;
        renderSuiteViews();
      }
      // The hash names the suite, so the view can be shared; replaceState does not scroll the page.
      if (hash) try { history.replaceState(null, '', `#suite-${id}`); } catch { /* a file: URL may refuse */ }
      revealTab();
    }
    /** Scroll the tab strip, and only the strip, so that the current suite's tab is in view. */
    function revealTab() {
      const bar = $('suite-bar');
      const tab = bar.querySelector('.tab[aria-pressed="true"]');
      if (!tab) return;
      const b = bar.getBoundingClientRect(), r = tab.getBoundingClientRect();
      if (r.left < b.left + 8) bar.scrollLeft += r.left - b.left - 16;
      else if (r.right > b.right - 8) bar.scrollLeft += r.right - b.right + 24;
      else return;
      bar.moved = true;
      updateCue(bar);
    }
    const suiteFromHash = () => {
      const m = /^#suite-([A-Za-z0-9-]+)$/.exec(location.hash);
      return m && suiteById.has(m[1]) ? m[1] : null;
    };

    /** The suite selector: tabs in the leaderboard, a select in the later sections (same state). */
    function renderSuiteBar() {
      fill($('suite-bar'), ...SUITES.map((x) => h('button', {
        type: 'button', class: 'tab', 'aria-pressed': String(x.id === state.suite), 'data-fk': `tab:${x.id}`,
        onclick: act(() => setSuite(x.id)),
      },
      h('span', { class: 't-name' }, shortName(x), isPosthocSuite(x) ? h('span', { class: 'tag posthoc', text: 'post-hoc' }) : null),
      h('span', { class: 't-meta', text: `${x.tasks_in_suite} tasks · ${x.counted_runs} runs` }))));
      for (const id of ['scatter-controls', 'grid-controls']) {
        const sel = h('select', { 'data-fk': `sel:${id}`, onchange: act((ev) => setSuite(ev.target.value)) },
          SUITES.map((x) => h('option', { value: x.id, selected: x.id === state.suite }, `${shortName(x)}${isPosthocSuite(x) ? ' (post-hoc)' : ''} · ${x.tasks_in_suite} tasks`)));
        const host = $(id);
        const old = host.querySelector('.suite-pick');
        const ctl = h('label', { class: 'ctl suite-pick' }, h('span', { class: 'label', text: 'Suite' }), sel);
        if (old) old.replaceWith(ctl); else host.prepend(ctl);
      }
    }

    const SET_ASIDE = [
      [(a) => a.regrade_rows, (n, a) => `${n} earlier ${n === 1 ? 'grade' : 'grades'} of the same attempt, superseded by the attempt’s last grade${a.regrade_rows_with_another_void_verdict ? ` (in ${a.regrade_rows_with_another_void_verdict} the void verdict differs from the counted grade’s)` : ''}`],
      [(a) => a.infrastructure_failures, (n) => `${n} infrastructure failures (no model output), replaced by a later run under the same id`],
      [(a) => a.reruns_after_attempt, (n) => `${n} real attempts made under a run id after its first real attempt; the first counts`],
      [(a) => a.outcome_dependent.later_runs, (n) => `${n} later runs whose making depended on outcomes`],
      [(a) => a.outcome_dependent.on_posthoc_subset, (n) => `${n} runs made on the post-hoc subset after it was chosen, counted in that section instead`],
      [(a) => a.outcome_dependent.chose_the_subset, (n) => `${n} runs whose outcomes chose this subset`],
      [(a) => a.outcome_dependent.before_the_subset, (n) => `${n} runs made before the subset was chosen`],
      [(a) => a.void_runs, (n) => `${plural(n, 'void run')}`],
      [(a) => a.superseded_version_runs, (n) => `${n} runs of superseded versions`],
      [(a) => a.never_attempted_run_ids, (n) => `${n} run ids never attempted`],
    ];

    function renderSuiteInfo() {
      const x = currentSuite();
      const src = x.task_source;
      const version = src.version ? ` (${src.version.slice(0, 7)})` : '';
      const grading = x.grading ? x.grading.split(/(?<=\.)\s/)[0] : null;
      const scored = x.entries.some((e) => e.score != null);
      const items = SET_ASIDE.map(([get, say]) => [get(x.set_aside), say]).filter(([n]) => n > 0).map(([n, say]) => h('li', { text: say(n, x.set_aside) }));
      const sets = x.task_sets.length > 1 ? `Ranked separately by task set: ${x.task_sets.map((g) => `${g.title} (${g.tasks} tasks)`).join(' and ')}.` : null;
      const li = (text) => h('li', { text });
      const parent = shortName(suiteById.get(x.posthoc_subset_of) ?? { title: x.posthoc_subset_of });
      fill($('suite-info'),
        h('p', {}, h('b', { text: x.title }), ` · ${src.benchmark}${version}`),
        isPosthocSuite(x) ? h('p', { class: 'posthoc-note' },
          h('b', { text: 'Post-hoc subset. ' }), `Tasks of ${parent} chosen from earlier results: nothing here is ranked, and its rates describe these tasks only.`) : null,
        sets ? h('p', { text: sets }) : null,
        h('details', { class: 'disclosure' },
          h('summary', { text: 'Grading and exclusions' }),
          h('ul', { class: 'bullets' },
            grading ? li(`Grading: ${grading}`) : null,
            scored ? li('Resolved means every hidden test passed. The share of hidden tests passed is under each rate.') : null,
            isPosthocSuite(x) ? li(`Selection: ${x.selection} of ${parent}, chosen from the outcomes of ${x.selected_by.join(', ')}. Only runs made after the choice count.`) : null,
            h('li', {}, 'Records: ', h('span', { class: 'mono', text: x.records })),
            items.length ? [li('Set aside, still in the records:'), items] : li('Nothing is set aside: every row of the records counts.'))));
    }

    // -------------------------------------------------------------- leaderboard

    /** A segmented control of buttons with aria-pressed; each button keeps its focus key across re-renders. */
    function segmented(label, options, value, onPick) {
      return h('div', { class: 'ctl' }, h('span', { class: 'label', text: label }),
        // A group wider than the column scrolls inside itself, with the same fade cue as the tables.
        h('div', { class: 'seg cue', role: 'group', 'aria-label': label, dataset: { sk: `seg:${label}` } }, options.map(([v, t]) =>
          h('button', { type: 'button', 'aria-pressed': String(v === value), 'data-fk': `seg:${label}:${v}`, onclick: act(() => onPick(v)) }, t))));
    }

    function renderLbControls() {
      const x = currentSuite();
      const lb = state.lb;
      const allModels = [...new Set(x.entries.flatMap(models))].sort();
      fill($('lb-controls'),
        segmented('Mode', [['all', 'All'], ['single', 'Single'], ['pair', 'Pair']], lb.mode, (v) => { lb.mode = v; renderLbControls(); renderTables(); }),
        h('label', { class: 'ctl' }, h('span', { class: 'label', text: 'Model' }),
          h('select', { 'data-fk': 'sel:lb-model', onchange: act((ev) => { lb.model = ev.target.value; renderTables(); }) },
            h('option', { value: '' }, 'Any model'), allModels.map((m) => h('option', { value: m, selected: m === lb.model }, m)))),
        h('label', { class: 'ctl' }, h('span', { class: 'label', text: 'Search' }),
          h('input', { type: 'search', value: lb.q, placeholder: 'model, scaffold, level', oninput: act((ev) => { lb.q = ev.target.value; renderTables(); }) })),
        // The toggle exists only where it changes something: a suite with partial-coverage rows that is not a post-hoc subset.
        hasPartial(x) ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: lb.partial, dataset: { fk: 'show-partial' }, onchange: act((ev) => { lb.partial = ev.target.checked; renderTables(); }) }), 'Show partial coverage') : null);
    }

    function matches(e) {
      const lb = state.lb;
      if (lb.mode !== 'all' && e.mode !== lb.mode) return false;
      if (lb.model && !models(e).includes(lb.model)) return false;
      if (lb.q) {
        const hay = `${cfgText(e)} ${e.scaffold} ${e.scaffold_display} ${e.entry}`.toLowerCase();
        if (!lb.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
      }
      return true;
    }

    const SORTS = {
      rank: null,
      config: (e) => cfgText(e).toLowerCase(),
      resolved: (e) => e.resolved_rate_tasks.value,
      tasks: (e) => e.tasks * 1e6 + e.runs,
      cost: (e) => e.mean_cost_usd,
      judged: (e) => e.judged?.mean ?? -Infinity,
    };
    /**
     * Rows in the chosen order; 'rank' keeps the data order. Judged scores from different units are not on one
     * scale, so the judged sort groups rows by unit (in the order the units first appear) and orders within each.
     */
    function sorted(rows) {
      const { key, dir } = state.lb.sort;
      const f = SORTS[key];
      if (!f) return dir === 1 ? rows : [...rows].reverse();
      const units = [...new Set(rows.map((e) => e.judged?.unit ?? '~'))];
      const group = key === 'judged' ? (e) => units.indexOf(e.judged?.unit ?? '~') : () => 0;
      return [...rows].sort((a, b) => {
        const g = group(a) - group(b);
        if (g) return g;
        const x = f(a), y = f(b);
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      });
    }

    // The inline interval plot is narrower on phones so that configuration, value and plot fit before the table scrolls.
    const PHONE = window.matchMedia('(max-width: 600px)');
    let IP_W = PHONE.matches ? 76 : 128;
    /** The inline interval plot of a rate on the shared 0–100 axis. */
    function intervalPlot(rate) {
      const x = (v) => v * IP_W;
      const [lo, hi] = rate.ci95 ?? [rate.value, rate.value];
      return s('svg', { viewBox: `0 0 ${IP_W} 18`, width: IP_W, height: 18, 'aria-hidden': 'true' },
        s('rect', { class: 'ip-track', x: 0, y: 7, width: IP_W, height: 4, rx: 2 }),
        s('rect', { class: 'ip-bar', x: 0, y: 7, width: Math.max(0, x(rate.value)), height: 4, rx: 2 }),
        s('path', { class: 'ip-whisk', d: `M${x(lo)} 3.5V14.5M${x(lo)} 9H${x(hi)}M${x(hi)} 3.5V14.5` }),
        s('circle', { class: 'ip-dot', cx: x(rate.value), cy: 9, r: 3 }));
    }
    const axisHead = () => s('svg', { class: 'axis-head', viewBox: `0 0 ${IP_W} 16`, width: IP_W, height: 16, 'aria-hidden': 'true' },
      [0, 50, 100].map((v) => s('text', { class: 'ax-t', x: (v / 100) * IP_W, y: 10, 'text-anchor': v === 0 ? 'start' : v === 100 ? 'end' : 'middle' }, String(v))),
      s('line', { class: 'ax-l', x1: 0, x2: IP_W, y1: 15, y2: 15 }));

    /** Flags as chips. They are not tab stops: the row's detail lists every flag in full. */
    function flagChips(e) {
      return h('div', { class: 'flags' }, e.flags.map((f) => {
        const chip = h('span', { class: `chip${f.code === 'posthoc' ? ' posthoc' : ''}`, title: `${f.short}: ${f.text}`, text: f.short });
        bindTip(chip, () => [h('div', { class: 'th', text: f.short }), h('div', { text: f.text })]);
        return chip;
      }));
    }

    const COLS = [
      { key: 'rank', label: '#', cls: 'c-rank' },
      { key: 'config', label: 'Configuration', cls: 'c-cfg' },
      { key: 'resolved', label: '% resolved, task average', axis: true },
      { key: 'tasks', label: 'Tasks · runs' },
      { key: 'cost', label: 'Cost per run', cls: 'r' },
      { key: 'judged', label: 'Judged' },
      { key: null, label: 'Flags' },
    ];

    function tableHead(tableKey, partial, mixedUnits) {
      const { key, dir } = state.lb.sort;
      return h('thead', {}, h('tr', {}, COLS.map((c) => {
        const label = c.key === 'rank' && partial ? 'Set' : c.label;
        const active = c.key === key;
        return h('th', { class: [c.cls, c.axis ? 'rate-h' : ''].filter(Boolean).join(' ') || null, scope: 'col', 'aria-sort': active ? (dir === 1 ? 'ascending' : 'descending') : null },
          c.key ? h('button', {
            type: 'button', 'data-fk': `sort:${tableKey}:${c.key}`,
            title: c.key === 'judged' && mixedUnits ? 'Sorts within each judging unit: scores of different units are not on one scale' : null,
            onclick: act(() => {
              state.lb.sort = active ? { key, dir: -dir } : { key: c.key, dir: c.key === 'resolved' || c.key === 'judged' ? -1 : 1 };
              renderTables();
            }),
          }, label, c.key === 'judged' && mixedUnits ? h('span', { class: 'unit-note', text: 'by unit' }) : null,
          h('span', { class: 'arrow', 'aria-hidden': 'true', text: active ? (dir === 1 ? '▲' : '▼') : '' })) : label,
          c.axis ? axisHead() : null);
      })));
    }

    function entryRow(x, e, partial, mixedUnits) {
      const key = `${x.id}|${e.entry}`;
      const open = state.open.has(key);
      const detailId = `d-${x.id}-${e.entry}`;
      const rate = e.resolved_rate_tasks;
      const tp = e.trials_per_task;
      const row = h('tr', { class: `row${open ? ' open' : ''}`, dataset: { entry: e.entry } },
        partial ? h('td', { class: 'letter c-rank' }, h('span', { class: 'letter-badge', title: `task set ${e.partial_task_set}`, text: e.partial_task_set }))
          : h('td', { class: 'rank c-rank', text: e.rank }),
        h('td', { class: 'c-cfg' }, h('div', { class: 'cfg' }, modeGlyph(e.mode), h('div', {},
          h('button', { type: 'button', class: 'expander', 'aria-expanded': String(open), 'aria-controls': detailId, 'aria-label': `${labelOf(x, e)}: show or hide the detail` },
            h('span', { class: 'chev', 'aria-hidden': 'true' }), h('span', { class: 'cfg-main' }, cfgNodes(e))),
          h('div', { class: 'cfg-sub', text: e.scaffold_display })))),
        h('td', {}, h('div', { class: 'rate', title: `95% interval, ${rate.method}` },
          h('span', { class: 'v', text: pct(rate.value) }), intervalPlot(rate), h('span', { class: 'ci', text: pctCi(rate.ci95) }),
          e.score != null ? h('span', { class: 'score', text: `tests passed: ${pct(e.score)}` }) : null)),
        h('td', { class: 'n' }, e.coverage, h('span', { class: 'sub', text: plural(e.runs, 'run') }), h('span', { class: 'sub', text: `${tp.min === tp.max ? tp.min : `${tp.min}–${tp.max}`} per task` })),
        h('td', { class: 'n r' }, usd(e.mean_cost_usd), e.price_assumed ? h('span', { class: 'sub', text: 'price assumed' }) : null),
        h('td', {}, e.judged ? [h('div', { class: 'judged', title: `judging unit ${e.judged.unit}` },
          h('span', { class: 'num', text: e.judged.mean.toFixed(2) }),
          // One bar per score would invite comparing units that are not on one scale: a table mixing units has none.
          mixedUnits ? null : s('svg', { viewBox: '0 0 40 6', 'aria-hidden': 'true' }, s('rect', { class: 'jbar-track', width: 40, height: 6, rx: 3 }), s('rect', { class: 'jbar', width: (e.judged.mean / 10) * 40, height: 6, rx: 3 }))),
          // A long unit name takes its own line, so the column stays narrow and the flags stay in view.
          unitShort(e.judged.unit).length > 10
            ? [h('span', { class: 'sub mono nw', text: unitShort(e.judged.unit) }), h('span', { class: 'sub mono nw', text: `${e.judged.sets} sets` })]
            : h('span', { class: 'sub mono nw', text: `${unitShort(e.judged.unit)} · ${e.judged.sets} sets` })] : h('span', { class: 'muted', text: '—', 'aria-label': 'not judged' })),
        h('td', {}, flagChips(e)));
      const detail = h('tr', { class: 'detail', id: detailId, hidden: !open }, h('td', { colspan: COLS.length }, entryDetail(x, e)));
      row.addEventListener('click', (ev) => {
        if (ev.target.closest('a')) return;
        const nowOpen = !state.open.has(key);
        if (nowOpen) state.open.add(key); else state.open.delete(key);
        row.classList.toggle('open', nowOpen);
        row.querySelector('.expander').setAttribute('aria-expanded', String(nowOpen));
        detail.hidden = !nowOpen;
      });
      return [row, detail];
    }

    const unitsOf = (rows) => new Set(rows.filter((e) => e.judged).map((e) => e.judged.unit));

    function renderTables() {
      const x = currentSuite();
      const host = clear($('lb-tables'));
      let n = 0, shown = 0, total = 0;
      for (const g of x.task_sets) {
        if (!g.ranked.length) continue;
        const all = x.entries.filter((e) => e.task_set === g.id && e.ranked);
        const rows = sorted(all.filter(matches));
        const mixed = unitsOf(all).size > 1;
        n += 1; shown += rows.length; total += all.length;
        const title = `${g.title ? `${g.title}, ranked` : 'Ranked'}: completed all ${g.tasks} tasks`;
        host.append(h('div', { class: 'tbl-block' },
          h('span', { class: 'tbl-cap', text: `Table ${n}` }),
          h('p', { class: 'tbl-title', text: `${title}${rows.length < all.length ? ` (${rows.length} of ${all.length} shown)` : ''}` }),
          h('p', { class: 'tbl-read', text: 'Compare intervals, not ranks. Click a row for details.' }),
          mixed ? h('p', { class: 'tbl-read', text: `Judged scores come from ${unitsOf(all).size} judging units on different scales (${[...unitsOf(all)].map(unitShort).join(', ')}): compare within a unit.` }) : null,
          h('div', { class: 'table-scroll cue', dataset: { sk: `tbl:${x.id}:${g.id}` } }, h('table', { class: 'lb', 'aria-label': `Table ${n}: ${shortName(x)}, ${title}` }, tableHead(g.id, false, mixed), h('tbody', {},
            rows.length ? rows.map((e) => entryRow(x, e, false, mixed)) : h('tr', { class: 'empty-row' }, h('td', { colspan: COLS.length, text: 'No ranked row matches the filters.' })))))));
      }
      const partialAll = x.entries.filter((e) => !e.ranked);
      if (partialAll.length) {
        const posthoc = isPosthocSuite(x);
        total += partialAll.length;
        const title = posthoc ? 'Post-hoc subset — not ranked' : 'Partial coverage — not ranked';
        // The dashed rule separates this table from a ranked one above; with none above, there is nothing to separate.
        const head = h('div', { class: `partial-head${n ? '' : ' first'}` },
          h('span', { class: 'tbl-cap', text: `Table ${n + 1}` }),
          h('p', { class: 'tbl-title', text: title }));
        host.append(head);
        // Closed by default, so the ranked table is what a visitor meets; a suite with nothing ranked shows its rows.
        if (!posthoc && !state.lb.partial && n) {
          head.append(h('p', { class: 'tbl-read' }, `${plural(partialAll.length, 'configuration')} ran part of the suite. `,
            h('button', { type: 'button', class: 'linklike', dataset: { fk: 'show-partial' }, onclick: act(() => { state.lb.partial = true; renderLbControls(); renderTables(); }), text: 'Show them' })));
        } else {
          head.append(h('p', { class: 'tbl-read', text: posthoc
            ? 'Compare only rows with the same letter.'
            : 'Ran part of the suite. Compare only rows with the same letter.' }));
          const body = h('tbody', {});
          const mixed = unitsOf(partialAll).size > 1;
          let shownHere = 0;
          for (const g of x.task_sets) {
            for (const set of g.partial_task_sets) {
              const rows = sorted(set.entries.map((id) => entryOf(x, id)).filter(matches));
              if (!rows.length) continue;
              shownHere += rows.length;
              // The set's description stays in view, wrapped, while the table scrolls sideways.
              // How a post-hoc set was chosen is long: the tag stands for it, and the whole description is the tooltip.
              const about = plain(set.description);
              const brief = about.split('; ').filter((part) => !part.startsWith('post-hoc')).join(' · ');
              const groupHead = h('div', { class: 'gr-in', tabindex: brief === about.split('; ').join(' · ') ? null : 0 }, h('b', { text: `Set ${set.label}` }), ` · ${brief}`, set.posthoc ? h('span', { class: 'tag posthoc', text: 'post-hoc' }) : null);
              if (brief !== about.split('; ').join(' · ')) bindTip(groupHead, () => [h('div', { class: 'th', text: `Set ${set.label}` }), h('div', { class: 'tl', text: about })]);
              body.append(h('tr', { class: 'group-row' }, h('td', { colspan: COLS.length }, groupHead)));
              for (const e of rows) body.append(...entryRow(x, e, true, mixed));
            }
          }
          shown += shownHere;
          if (!shownHere) body.append(h('tr', { class: 'empty-row' }, h('td', { colspan: COLS.length, text: 'No row of this table matches the filters.' })));
          head.append(h('div', { class: 'table-scroll cue', dataset: { sk: `tbl:${x.id}:partial` } }, h('table', { class: 'lb', 'aria-label': `Table ${n + 1}: ${shortName(x)}, ${title}` }, tableHead('partial', true, mixed), body)));
        }
      }
      $('lb-live').textContent = `${plural(shown, 'row')} of ${total} shown`;
      refreshCues();
    }

    // -------------------------------------------------------------- row detail

    /**
     * The cost split in the order the work happens. Each segment's width is its share; its word sits inside,
     * positioned absolutely so that text never changes a width. The legend under the bar keys each colour to
     * its role, and gives the share only of a segment too narrow to carry it, so every share is printed once.
     */
    function costSplit(split) {
      const parts = costSegments(split);
      if (!parts.length) return h('p', { class: 'muted', text: 'No cost recorded by role.' });
      const fits = (p) => p.width >= 34;
      return [
        h('div', { class: 'split', role: 'img', 'aria-label': `cost split: ${parts.map((p) => p.word).join(', ')}` },
          parts.map((p, i) => h('span', { class: `sp seg-${i % 3}`, style: { width: `${p.width}%` }, title: p.word, dataset: { share: String(p.share) } },
            fits(p) ? h('span', { class: 'sp-t', text: p.word }) : null))),
        parts.length > 1 ? h('p', { class: 'split-legend', 'aria-hidden': 'true' }, parts.map((p, i) => h('span', { class: 'k' },
          h('i', { class: `sw seg-${i % 3}` }), fits(p) ? COST_PART[p.key] ?? p.key : p.word))) : null,
      ];
    }

    /** One difference with its interval, marked by status. */
    function diffCell(d, kind, fmt, higherIsBetter = true) {
      if (!d) return h('span', { class: 'muted', text: '—' });
      const st = statusOf(d, higherIsBetter);
      return [
        h('span', { class: 'd' }, statusIcon(st, 10), `${fmt(d.diff)} ${bracket(d.ci95, (v) => fmt(v).replace(/ pts$/, ''))}`),
        h('span', { class: 'vs', text: `${kind(d.pair)} vs ${kind(d.baseline)}${d.sets ? ` · ${d.sets} sets, ${d.unit}` : ''}` }),
        h('span', { class: 'sr', text: STATUS_WORD[st] }),
      ];
    }

    function comparisonsBlock(x, e) {
      const mine = x.comparisons.filter((c) => c.pair === e.entry);
      if (e.mode === 'pair') {
        if (!mine.length) return h('p', { class: 'muted', text: 'No comparison is defined for this pair.' });
        const cols = mine.map((c) => ({ c, base: c.baseline ? entryOf(x, c.baseline) : null, cv: cmpCaveats(c) }));
        return h('div', { class: 'table-scroll cmp cue', dataset: { sk: `cmp:${x.id}:${e.entry}` } }, h('table', { 'aria-label': `${cfgText(e)} against each model alone` },
          h('thead', {}, h('tr', {}, h('th', { text: 'Pair minus single' }), cols.map(({ c, base, cv }) => h('th', {},
            `vs ${c.baseline_role}`,
            h('span', { class: 'who', text: base ? `${base.scaffold}: ${cfgText(base)} · ${commonTasks(c.common_tasks)}` : 'no baseline' }),
            base && cv.tags.length ? h('span', { class: 'who' }, cvTags(cv), h('span', { class: 'sr', text: cv.text })) : null)))),
          h('tbody', {},
            h('tr', {}, h('td', { text: 'Δ resolved' }), cols.map(({ c }) => h('td', {}, c.baseline ? diffCell(c.resolved_rate, pct, pts) : h('span', { class: 'muted', text: c.reason })))),
            h('tr', {}, h('td', { text: 'Δ judged' }), cols.map(({ c }) => h('td', {}, c.baseline ? (c.judged?.[0] ? diffCell(c.judged[0], (v) => v.toFixed(2), (v) => signed(v, 2)) : h('span', { class: 'muted', text: 'no judged sets in common' })) : null))),
            h('tr', {}, h('td', { text: 'Δ cost per task' }), cols.map(({ c }) => h('td', {}, c.baseline ? diffCell(c.cost_usd, (v) => usd(v), (v) => usdSigned(v), false) : null)))),
          mine.some((c) => c.notes?.length) ? h('tfoot', {}, h('tr', {}, h('td', { class: 'muted', text: 'Notes' }), cols.map(({ c }) => h('td', { class: 'muted', text: (c.notes ?? []).join('; ') || '—' })))) : null));
      }
      const asBase = x.comparisons.filter((c) => c.baseline === e.entry);
      if (!asBase.length) return h('p', { class: 'muted', text: 'Not the baseline of any pair in this suite.' });
      return h('ul', {}, asBase.map((c) => { const cv = cmpCaveats(c); return h('li', { text: `Baseline (${c.baseline_role}) for the pair ${cfgText(entryOf(x, c.pair))}, on ${commonTasks(c.common_tasks)}${cv.text ? `; ${cv.text}` : ''}.` }); }));
    }

    function taskStrip(x, e) {
      const g = x.task_sets.find((t) => t.id === e.task_set) ?? x.task_sets[0];
      const by = new Map(e.per_task.map(([i, n, k]) => [i, [n, k]]));
      return h('div', { class: 'strip', role: 'img', 'aria-label': `${e.per_task.filter(([, n, k]) => n === k).length} of ${g.task_indexes.length} tasks resolved in every trial` },
        g.task_indexes.map((i) => {
          const t = x.tasks[i];
          const r = by.get(i);
          if (!r) return h('i', { class: 'none-run', title: `${t.id}: not run` });
          const [n, k] = r;
          const cls = k === n ? 'all' : k === 0 ? 'zero' : 'some';
          return h('i', { class: cls, style: cls === 'some' ? { '--h': `${(k / n) * 100}%` } : null, title: `${t.id}: ${k} of ${n} resolved` });
        }));
    }

    function entryDetail(x, e) {
      const rt = e.resolved_rate_tasks, rr = e.resolved_rate_runs;
      const methodWord = (m) => (m === 'wilson' ? 'Wilson' : m === 'task-bootstrap' ? 'bootstrap over tasks' : m);
      return h('div', { class: 'det' },
        h('div', {},
          h('h4', { text: 'Resolved' }),
          h('dl', {},
            h('dt', { text: 'Task average' }), h('dd', { text: `${pct(rt.value)} [${pctCi(rt.ci95)}] ${methodWord(rt.method)}` }),
            h('dt', { text: 'Run share' }), h('dd', { text: `${pct(rr.value)} [${pctCi(rr.ci95)}] ${methodWord(rr.method)}` }),
            h('dt', { text: 'Resolved runs' }), h('dd', { text: `${e.resolved_runs} of ${e.runs}` }),
            h('dt', { text: 'Trials per task' }), h('dd', { text: `${e.trials_per_task.min} to ${e.trials_per_task.max}, median ${e.trials_per_task.median}` }),
            e.score != null ? [h('dt', { text: 'Tests passed' }), h('dd', { text: `${pct(e.score)} mean share of hidden tests` })] : null,
            h('dt', { text: 'Wall clock' }), h('dd', { text: `median ${minutes(e.wall_clock_s.median)}, mean ${minutes(e.wall_clock_s.mean)}` }),
            h('dt', { text: 'Date' }), h('dd', { text: e.date }))),
        h('div', {},
          h('h4', { text: 'Cost, estimated at list prices' }),
          h('dl', {},
            h('dt', { text: 'Mean per run' }), h('dd', { text: `${usd(e.mean_cost_usd)}${e.price_assumed ? ' (price assumed)' : ''}` }),
            h('dt', { text: 'Median per run' }), h('dd', { text: usd(e.median_cost_usd) }),
            h('dt', { text: 'Total' }), h('dd', { text: usd(e.total_cost_usd, 2) }),
            h('dt', { text: 'Price table' }), h('dd', { text: e.price_tables.join(', ') })),
          costSplit(e.cost_split)),
        h('div', {},
          h('h4', { text: 'Judged quality, model judges, 0–10' }),
          e.judged_units.length ? h('ul', {}, e.judged_units.map((u) => h('li', { text: `${u.mean.toFixed(2)} over ${u.sets} sets in ${u.unit} (judges ${u.judges.join(', ')}; reference fix ${u.reference_fix_shown ? 'shown' : 'not shown'})` })))
            : h('p', { class: 'muted', text: 'No judge scores.' }),
          h('h4', { text: 'Flags' }),
          h('ul', {}, e.flags.map((f) => h('li', {}, h('b', { text: `${f.short}: ` }), f.text)))),
        h('div', { class: 'wide' }, h('h4', { text: e.mode === 'pair' ? 'Against each model alone' : 'Used as a baseline' }), comparisonsBlock(x, e)),
        h('div', { class: 'wide' },
          h('h4', { text: 'Per task: filled all resolved, partly filled some, outlined none, dot not run' }), taskStrip(x, e),
          h('p', {}, h('a', { href: tree(e.path), text: `Entry in the repository: ${e.path}` }))));
    }

    // -------------------------------------------------------------- forest plot

    /** A comparison's coverage and post-hoc tags, each naming the side it applies to. */
    const cvTags = (cv) => cv.tags.map((t) => h('span', { class: `tag${t.kind === 'posthoc' ? ' posthoc' : ''}`, text: t.text }));
    const forestNarrow = () => $('forest').clientWidth < 700;

    function renderForestControls() {
      const f = state.forest;
      const redo = () => { renderForestControls(); renderForest(); };
      fill($('forest-controls'),
        segmented('Baseline', [['both', 'Both'], ['planner alone', 'Planner alone'], ['executor alone', 'Executor alone']], f.role, (v) => { f.role = v; redo(); }),
        segmented('Scope', [['headline', 'Ranked pairs'], ['all', 'All comparisons']], f.scope, (v) => { f.scope = v; redo(); }),
        h('label', { class: 'ctl' }, h('span', { class: 'label', text: 'Suite' }),
          h('select', { 'data-fk': 'sel:forest-suite', onchange: act((ev) => { f.suite = ev.target.value; redo(); }) },
            h('option', { value: 'all' }, 'All suites, each row within its suite'),
            SUITES.map((x) => h('option', { value: x.id, selected: x.id === f.suite }, `${shortName(x)}${isPosthocSuite(x) ? ' (post-hoc)' : ''}`)))),
        // On a phone the three panels do not fit side by side: one is shown at a time.
        forestNarrow() ? segmented('Measure', PANELS.map((p) => [p.key, p.key === 'resolved' ? 'Resolved' : p.key === 'judged' ? 'Judged' : 'Cost']), f.measure, (v) => { f.measure = v; redo(); }) : null,
        h('p', { class: 'ctl-note', id: 'forest-axis-note' }));
    }

    /** The forest tooltip, drawn from the plain rows of forestTipHead and forestTipRows. */
    function forestTip(r) {
      const [head, ...lines] = forestTipHead(r);
      return [
        h('div', { class: 'th', text: head }),
        ...lines.map((t) => h('div', { class: 'tl', text: t })),
        ...forestTipRows(r).map((row) => h('div', {}, tipRow(row.title, row.value), row.note ? h('div', { class: 'tn', text: row.note }) : null)),
        r.c.notes?.length ? h('div', { class: 'tn', text: `Notes: ${r.c.notes.join('; ')}` }) : null,
      ];
    }

    function renderForest() {
      const host = clear($('forest'));
      const f = state.forest;
      const rows = forestSelect(DATA, f);
      const scopeWord = f.scope === 'headline' ? 'ranked pairs' : 'every pair with an exact baseline';
      $('forest-title').textContent = `Pair minus single, with 95% intervals: ${plural(rows.length, 'comparison')} (${scopeWord})`;
      renderForestTable(rows);
      renderNoBaseline();
      const note = $('forest-axis-note');
      if (!rows.length) { note.textContent = ''; host.append(h('p', { class: 'f-empty', text: emptyForestText(DATA, f) })); return; }

      const narrow = forestNarrow();
      const panels = narrow ? PANELS.filter((p) => p.key === f.measure) : PANELS;
      const labelW = narrow ? Math.min(170, Math.floor(host.clientWidth * 0.46)) : 370;
      const pw = Math.max(narrow ? 150 : 210, Math.floor((host.clientWidth - labelW) / panels.length));
      const ROW_H = narrow ? 44 : 38, PAD = 18;
      const scales = forestScales(rows, panels, pw, PAD);
      const coords = forestCoords(rows, panels, scales);

      // With every suite on one axis, the smallest suites' wide intervals set the resolved scale: say so.
      const ri = panels.findIndex((p) => p.key === 'resolved');
      note.textContent = '';
      if (f.suite === 'all' && ri >= 0) {
        const [a, b] = scales[ri].domain;
        const withCi = rows.filter(({ c }) => c.resolved_rate.ci95);
        const lo = Math.min(...withCi.map(({ c }) => c.resolved_rate.ci95[0])), hi = Math.max(...withCi.map(({ c }) => c.resolved_rate.ci95[1]));
        // The rows whose interval ends set the axis; named only when they come from small task sets.
        const setters = withCi.filter(({ c }) => (c.resolved_rate.ci95[0] === lo && lo < 0) || (c.resolved_rate.ci95[1] === hi && hi > 0)).filter(({ c }) => c.common_tasks < SMALL);
        if (setters.length) {
          const names = [...new Set(setters.map(({ x, c }) => `${shortName(x)} (n=${c.common_tasks})`))];
          note.textContent = `Resolved axis stretched by ${names.join(' and ')}. Choose a suite to zoom in.`;
        }
      }

      const grid = h('div', { class: `f-grid${narrow ? ' narrow' : ''}`, style: { '--f-label': `${labelW}px`, '--f-n': String(panels.length), 'min-width': `${labelW + panels.length * pw}px` } });
      const gridLines = (i, height) => scales[i].grid.map((t) => s('line', { class: t === 0 ? 'f-zero' : 'f-grid-l', x1: scales[i].x(t), x2: scales[i].x(t), y1: 0, y2: height }));
      const emptyText = (p) => (p.key === 'judged' ? 'No judged sets in this selection.' : 'No values in this selection.');

      grid.append(h('div', { class: 'f-row f-head' },
        h('div', { class: 'f-label' }, h('div', { class: 'f-hd' }, 'Pair', h('span', { class: 'u', text: 'suite · n = common tasks · judging unit' }))),
        panels.map((p, i) => h('div', { class: 'f-cell' },
          h('div', { class: 'f-hd' }, p.title, h('span', { class: 'u', text: p.unit }), scales[i].empty ? h('span', { class: 'f-emptyp', text: emptyText(p) }) : null),
          scales[i].empty ? null : s('svg', { class: 'f-ticks', viewBox: `0 0 ${pw} 18`, height: 18, 'aria-hidden': 'true' },
            scales[i].ticks.map((t) => s('text', { class: 'f-tick', x: scales[i].x(t), y: 13, 'text-anchor': 'middle' }, p.tick(t))))))));

      const dataRows = [];
      for (const role of ['planner alone', 'executor alone']) {
        const idx = rows.map((r, i) => [r, i]).filter(([r]) => r.c.baseline_role === role);
        if (!idx.length) continue;
        grid.append(h('div', { class: 'f-row f-group' }, h('div', { class: 'f-label', text: `Against the ${role} · ${idx.length}` }), panels.map(() => h('div', { class: 'f-cell' }))));
        for (const [r, i] of idx) {
          const row = forestRow(r, coords[i], panels, scales, pw, ROW_H, gridLines, narrow);
          dataRows.push(row);
          grid.append(row);
        }
      }

      grid.append(h('div', { class: 'f-row f-foot' }, h('div', { class: 'f-label' }),
        panels.map((p, i) => h('div', { class: 'f-cell' }, scales[i].empty ? null : s('svg', { class: 'f-axis', viewBox: `0 0 ${pw} 46`, height: 46, 'aria-hidden': 'true' },
          scales[i].ticks.map((t) => s('text', { class: 'f-tick', x: scales[i].x(t), y: 14, 'text-anchor': 'middle' }, p.tick(t))),
          s('text', { class: 'f-dir', x: scales[i].x(0), y: 34, 'text-anchor': 'middle', dataset: { short: dirLine(p, true) } }, dirLine(p)))))));
      host.append(grid);
      for (const row of dataRows) row.fitHeight();
      roving(grid, dataRows);
      placeDirLabels(grid, pw);
      refreshCues();
    }

    /** The direction line is centred on zero, on one line: moved inward near an edge, shortened if it is wider than the panel. */
    function placeDirLabels(grid, pw) {
      for (const t of grid.querySelectorAll('.f-foot .f-dir')) {
        if (t.getBBox().width > pw - 4) t.textContent = t.dataset.short;
        const b = t.getBBox();
        if (b.x < 2) t.setAttribute('x', Number(t.getAttribute('x')) + (2 - b.x));
        else if (b.x + b.width > pw - 2) t.setAttribute('x', Number(t.getAttribute('x')) - (b.x + b.width - pw + 2));
      }
    }

    function forestRow(r, coord, panels, scales, pw, ROW_H, gridLines, narrow) {
      const { x, c, pair } = r;
      const cv = cmpCaveats(c);
      const small = c.common_tasks < SMALL;
      const j = c.judged?.[0];
      const extra = [
        pair.session ? `${pair.session.kind}/${pair.session.user}` : null,
        pair.scaffold !== 'pi-plan-execute' ? pair.scaffold : null,
      ].filter(Boolean);
      const label = h('div', { class: 'f-label' },
        h('div', { class: 'l1', text: cfgText({ ...pair, session: null }) }),
        h('div', { class: 'l2' },
          cvTags(cv),
          // The group heading names the baseline, so a label is two lines: the pair, then where and on how much.
          [shortName(x), `n=${c.common_tasks}`, ...extra, j && (!narrow || state.forest.measure === 'judged') ? `judged ${unitShort(j.unit)}` : null].filter(Boolean).join(' · ')));
      // A note beside a point goes on the side where it fits; where neither side fits, its short form is used.
      const note = (x0, y, full, short) => {
        const tw = (t) => t.length * 6.8;
        const text = x0 + 8 + tw(full) < pw || x0 - 8 - tw(full) > 0 ? full : short;
        const right = x0 + 8 + tw(text) < pw || x0 < pw / 2;
        return s('text', { class: 'f-none', x: right ? x0 + 8 : x0 - 8, y: y + 4, 'text-anchor': right ? 'start' : 'end' }, text);
      };
      // Cells are drawn at a given height: first at ROW_H, then again at the label's height when the label wraps.
      const cells = (H) => panels.map((p, i) => {
        const y = H / 2;
        const svg = s('svg', { viewBox: `0 0 ${pw} ${H}`, height: H, 'aria-hidden': 'true' }, scales[i].empty ? null : gridLines(i, H));
        const k = coord[i];
        if (scales[i].empty) return h('div', { class: 'f-cell' }, svg);
        if (!k) {
          svg.append(note(scales[i].x(0), y, p.none, 'none'));
        } else {
          if (k.ci && k.st !== 'tie') svg.append(s('path', { class: `f-whisk ${k.st}`, d: `M${k.ci[0]} ${y - 4}V${y + 4}M${k.ci[0]} ${y}H${k.ci[1]}M${k.ci[1]} ${y - 4}V${y + 4}` }));
          if (k.st === 'none') svg.append(note(k.x, y, 'no interval (1 task)', 'no interval'));
          svg.append(statusMark(k.st, k.x, y, 4.5));
        }
        return h('div', { class: 'f-cell' }, svg);
      });
      const aria = `${cfgText(pair)}, ${x.title}, against the ${c.baseline_role}, ${commonTasks(c.common_tasks)}${cv.text ? `; ${cv.text}` : ''}. `
        + forestTipRows(r).map((t) => `${t.title} ${t.value}${t.note ? `, ${t.note}` : ''}`).join('; ');
      const row = h('div', { class: `f-row data${cv.tags.length ? ' partial' : ''}${small ? ' small' : ''}`, tabindex: '-1', role: 'group', 'aria-label': aria }, label, cells(ROW_H));
      row.fitHeight = () => { const H = Math.ceil(label.getBoundingClientRect().height); if (H > ROW_H) row.replaceChildren(label, ...cells(H)); };
      bindTip(row, () => forestTip(r));
      return row;
    }

    function renderForestLegend() {
      const k = (kind, text, cls = '') => h('span', { class: 'k' }, s('svg', { viewBox: '0 0 22 14', 'aria-hidden': 'true' },
        kind === 'tie' || kind === 'none' ? null : s('path', { class: `f-whisk ${kind} ${cls}`, d: 'M2 4V10M2 7H20M20 4V10' }), statusMark(kind, 11, 7, 4.5)), text);
      fill($('forest-legend'),
        k('fav', 'excludes zero, favours the pair'),
        k('unfav', 'excludes zero, against the pair'),
        k('nd', 'includes zero'),
        k('tie', 'identical on every task'),
        k('none', 'one task, no interval'),
        h('span', { class: 'k small' }, s('svg', { viewBox: '0 0 22 14', 'aria-hidden': 'true' }, s('path', { class: 'f-whisk nd', d: 'M2 4V10M2 7H20M20 4V10' })), `fewer than ${SMALL} tasks`),
        h('span', { class: 'k' }, h('span', { class: 'tag', text: 'partial' }), 'that side ran part of its task set'),
        h('span', { class: 'k' }, h('span', { class: 'tag posthoc', text: 'post-hoc' }), 'that side’s tasks were chosen from results'));
      const tieN = F.ties.length;
      fill($('forest-read'),
        h('li', { text: 'Mark: the mean difference over the tasks both ran. Line: its 95% interval.' }),
        h('li', { text: `Square: an exact tie on every task${tieN ? `. The ${tieN} among ranked pairs are on ${range(F.ties)} tasks, which is weak evidence` : ''}.` }),
        h('li', { text: 'Judged differences use each comparison’s first judging unit. Units are not on one scale.' }),
        h('li', { text: `The cost axis is symmetric-log: sign(x)·log₁₀(1 + |x|/$${SYMLOG_C}).` }),
        h('li', { text: F.scope }));
    }

    function renderForestTable(rows) {
      const ci = (d, f) => (d ? `${f(d.diff)} ${bracket(d.ci95, f)}` : '—');
      fill($('forest-table'), h('table', { 'aria-label': 'Figure 1 as a table' },
        h('thead', {}, h('tr', {}, ['Suite', 'Pair', 'Against', 'Baseline', 'Common tasks', 'Δ resolved, pts', 'Δ judged (sets, unit)', 'Δ cost per task', 'Notes'].map((t) => h('th', { scope: 'col', text: t })))),
        h('tbody', {}, rows.map(({ x, c, pair, base }) => h('tr', {},
          h('td', { text: shortName(x) }), h('td', { text: `${pair.scaffold}: ${cfgText(pair)}` }), h('td', { text: c.baseline_role }),
          h('td', { text: `${base.scaffold}: ${cfgText(base)}` }), h('td', { class: 'n r', text: c.common_tasks }),
          h('td', { class: 'n', text: `${ci(c.resolved_rate, PANELS[0].fmt)}${isTie(c.resolved_rate) ? ' (tie)' : ''}` }),
          h('td', { class: 'n', text: c.judged?.[0] ? `${ci(c.judged[0], PANELS[1].fmt)} (${c.judged[0].sets}, ${c.judged[0].unit})` : '—' }),
          h('td', { class: 'n', text: ci(c.cost_usd, PANELS[2].fmt) }),
          h('td', { class: 'muted', text: [cmpCaveats(c).text, ...(c.notes ?? [])].filter(Boolean).join('; ') || '—' }))))));
    }

    function renderNoBaseline() {
      const f = state.forest;
      const list = SUITES.filter((x) => f.suite === 'all' || x.id === f.suite).flatMap((x) => x.comparisons
        .filter((c) => !c.baseline && (f.role === 'both' || c.baseline_role === f.role)).map((c) => ({ x, c })));
      $('no-baseline-sum').textContent = `${plural(list.length, 'comparison')} without a baseline, not plotted`;
      fill($('no-baseline-list'), list.map(({ x, c }) => h('li', {},
        h('b', { text: `${shortName(x)} · ${cfgText(entryOf(x, c.pair))}, vs ${c.baseline_role}. ` }),
        `Wanted ${c.wanted}. ${c.reason.replace(/^no proper baseline: /, '')}.`,
        c.near_matches_not_used?.length ? ` Not substituted: ${c.near_matches_not_used.map((m) => `${m.entry} (${m.why})`).join('; ')}.` : '')));
    }

    // -------------------------------------------------------------- scatter

    const scatterSet = (x) => {
      const opts = scatterSetOptions(x);
      if (!opts || !opts.some(([v]) => v === state.scatter.set)) state.scatter.set = scatterSetDefault(x);
      return state.scatter.set;
    };

    function renderScatterControls() {
      const sc = state.scatter;
      const x = currentSuite();
      const host = $('scatter-controls');
      for (const n of [...host.children]) if (!n.classList.contains('suite-pick')) n.remove();
      const costs = x.entries.map((e) => e.mean_cost_usd).filter((v) => v > 0);
      if (sc.log == null) sc.log = costs.length > 0 && Math.max(...costs) / Math.min(...costs) > 5;
      const opts = scatterSetOptions(x);
      scatterSet(x);
      host.append(
        segmented('Cost axis', [[true, 'Log'], [false, 'Linear']], sc.log, (v) => { sc.log = v; renderScatterControls(); renderScatter(); }),
        ...(opts ? [segmented('Task set', opts, sc.set, (v) => { sc.set = v; renderScatterControls(); renderScatter(); })] : []));
    }

    function renderScatter() {
      const x = currentSuite();
      const host = clear($('scatter'));
      const sc = state.scatter;
      const set = scatterSet(x);
      const posthoc = isPosthocSuite(x);
      $('scatter-title').textContent = `${x.title}: % resolved against mean cost per run${sc.log ? ', log cost axis' : ''}`;
      const skipped = [];
      let empty = false;
      for (const g of x.task_sets) {
        const all = x.entries.filter((e) => e.task_set === g.id);
        const entries = all.filter((e) => scatterShows(e, set));
        const plotted = scatterPlotted(entries, sc.log);
        skipped.push(...entries.filter((e) => !plotted.includes(e)));
        if (x.task_sets.length > 1) host.append(h('p', { class: 'tbl-title', text: `${g.title} (${g.tasks} tasks)` }));
        if (!plotted.length) {
          empty = true;
          const n = all.filter((e) => !e.ranked).length;
          host.append(h('p', { class: 'sc-empty', text: `Nothing matches this Task set choice.${n ? ` Choose All or a letter to plot the ${plural(n, 'partial-coverage row')}.` : ''}` }));
          continue;
        }
        host.append(scatterPanel(x, plotted, keyLabels(all), host.clientWidth, g));
      }
      const hidden = x.entries.filter((e) => !scatterShows(e, set)).length;
      $('scatter-note').textContent = [
        posthoc ? 'Post-hoc subset: nothing is ranked. A mark compares only with marks of its letter.' : '',
        hidden && !empty ? `${plural(hidden, 'row')} not shown. Change Task set to show ${hidden === 1 ? 'it' : 'them'}.` : '',
        !posthoc && set !== 'ranked' && x.entries.some((e) => !e.ranked && scatterShows(e, set)) ? 'Hollow marks ran part of the suite and compare only within their letter.' : '',
        skipped.length ? `Not plotted, no cost above zero: ${skipped.map((e) => labelOf(x, e)).join('; ')}.` : '',
        set === 'all' ? 'Hover or focus a mark to see its connectors.' : '',
        x.task_sets.length > 1 ? 'One panel per task set.' : '',
      ].filter(Boolean).join(' ');
      renderScatterLegend(x, set);
      refreshCues();
    }

    /** Distance from point p to the segment a–b. */
    function segDist(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    }

    function scatterPanel(x, entries, keys, width, g) {
      // The key sits right of the chart when there is room and it is short; otherwise under it, in columns.
      const side = width >= 820 && entries.length <= 10;
      const KEY_W = 290;
      const cw = side ? width - KEY_W - 24 : width;
      const narrow = cw < 600;
      const W = Math.max(300, cw), H = narrow ? 320 : 400;
      const sc = state.scatter;
      const { X, Y, xticks, keptX, yticks, M } = scatterScales(entries, { log: sc.log, W, H });
      // In the All view, rows of several task sets share the chart: connectors appear only for the mark in hand.
      const svg = s('svg', { class: sc.set === 'all' ? 'only-hl' : null, viewBox: `0 0 ${W} ${H}`, height: H, role: 'img',
        'aria-label': `Scatter of ${entries.length} configurations of ${x.title}: % resolved against mean cost per run. The key and the leaderboard table list the same values.` });
      const grid = s('g', {});
      for (const v of yticks) {
        grid.append(s('line', { class: v === 0 ? 'sc-axis' : 'sc-grid', x1: M.l, x2: W - M.r, y1: Y(v), y2: Y(v) }),
          s('text', { class: 'sc-tick', x: M.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, `${+(v * 100).toFixed(1)}`));
      }
      for (const t of xticks) grid.append(s('line', { class: 'sc-grid', x1: X(t), x2: X(t), y1: M.t, y2: H - M.b }));
      for (const t of keptX) grid.append(s('text', { class: 'sc-tick', x: X(t), y: H - M.b + 16, 'text-anchor': 'middle' }, usdTick(t)));
      grid.append(
        s('text', { class: 'sc-title', x: M.l + (W - M.l - M.r) / 2, y: H - 6, 'text-anchor': 'middle' }, narrow ? `Mean cost per run, USD (${sc.log ? 'log' : 'linear'})` : `Mean cost per run, USD, estimated at list prices (${sc.log ? 'log scale' : 'linear scale'})`),
        s('text', { class: 'sc-title', x: 12, y: M.t + (H - M.t - M.b) / 2, transform: `rotate(-90 12 ${M.t + (H - M.t - M.b) / 2})`, 'text-anchor': 'middle' }, '% resolved, task average'));
      svg.append(grid);

      const pos = new Map(entries.map((e) => [e.entry, { e, x: X(e.mean_cost_usd), y: Y(e.resolved_rate_tasks.value) }]));
      // Connectors: a pair to its planner alone (solid) or executor alone (dashed), within one task set. A connector
      // whose ends are nearly level, or that would pass close to a third mark, is drawn as a shallow arc so that it
      // is not read as linking the marks it passes.
      const conns = s('g', {});
      const midY = M.t + (H - M.t - M.b) / 2;
      for (const c of x.comparisons) {
        const p = c.baseline && pos.get(c.pair), b = c.baseline && pos.get(c.baseline);
        if (!p || !b || !sameTaskSet(p.e, b.e)) continue;
        // Marks right beside an end are not crossed in a way an arc would avoid, so they do not count.
        const crowded = [...pos.values()].some((q) => q !== p && q !== b && Math.hypot(q.x - p.x, q.y - p.y) > 14 && Math.hypot(q.x - b.x, q.y - b.y) > 14 && segDist(q, b, p) < 8);
        const level = Math.abs(p.y - b.y) < 6;
        let d = `M${b.x} ${b.y}L${p.x} ${p.y}`;
        if (crowded || level) {
          const mx = (b.x + p.x) / 2, my = (b.y + p.y) / 2, len = Math.hypot(p.x - b.x, p.y - b.y) || 1;
          let nx = -(p.y - b.y) / len, ny = (p.x - b.x) / len;
          if ((ny > 0) !== (my < midY)) { nx = -nx; ny = -ny; }
          const bulge = Math.min(36, Math.max(12, len * 0.16));
          d = `M${b.x} ${b.y}Q${mx + nx * bulge * 2} ${my + ny * bulge * 2} ${p.x} ${p.y}`;
        }
        conns.append(s('path', { class: `sc-conn${c.baseline_role === 'executor alone' ? ' exec' : ''}`, d, dataset: { a: b.e.entry, b: p.e.entry } }));
      }
      svg.append(conns);

      // Ranked marks are drawn last so they sit above the partial ones; the key and the tab order follow table order.
      const order = [...pos.values()].sort((a, b) => Number(b.e.ranked) - Number(a.e.ranked));
      const marks = s('g', {});
      const markOf = new Map(), itemOf = new Map();
      const light = (id, on) => {
        markOf.get(id)?.classList.toggle('hl', on);
        itemOf.get(id)?.classList.toggle('hl', on);
        svg.classList.toggle('dim', on);
        for (const cn of conns.children) if (cn.dataset.a === id || cn.dataset.b === id) cn.classList.toggle('hl', on);
      };
      for (const pt of [...order].reverse()) {
        const { e } = pt;
        const [lo, hi] = e.resolved_rate_tasks.ci95 ?? [e.resolved_rate_tasks.value, e.resolved_rate_tasks.value];
        const cls = `${e.mode} ${e.ranked ? 'solid' : 'hollow'}`;
        const key = keys.get(e.entry);
        const g2 = s('g', { class: 'sc-g', tabindex: '0', role: 'img', 'aria-label': `${key ? `${key}: ` : ''}${labelOf(x, e)}: ${pct(e.resolved_rate_tasks.value)} resolved [${pctCi(e.resolved_rate_tasks.ci95)}], ${usd(e.mean_cost_usd)} per run${e.ranked ? `, rank ${e.rank}` : `, set ${e.partial_task_set}, not ranked`}` },
          s('path', { class: `sc-whisk ${e.mode}${e.ranked ? '' : ' faint'}`, d: `M${pt.x - 3} ${Y(hi)}H${pt.x + 3}M${pt.x} ${Y(hi)}V${Y(lo)}M${pt.x - 3} ${Y(lo)}H${pt.x + 3}` }),
          e.mode === 'pair' ? s('rect', { class: `sc-pt ${cls}`, x: pt.x - 4.5, y: pt.y - 4.5, width: 9, height: 9, rx: 1 })
            : s('circle', { class: `sc-pt ${cls}`, cx: pt.x, cy: pt.y, r: 4.75 }),
          s('circle', { class: 'sc-ring', cx: pt.x, cy: pt.y, r: 9, fill: 'none' }));
        g2.addEventListener('focus', () => { const r = g2.getBoundingClientRect(); showTip(scatterTip(x, e, key), r.right, r.top); light(e.entry, true); });
        g2.addEventListener('blur', () => { hideTip(); light(e.entry, false); });
        markOf.set(e.entry, g2);
        marks.append(g2);
      }
      // Keep the tab order in table order, whatever the drawing order.
      for (const pt of order.filter((p) => p.e.ranked)) marks.append(markOf.get(pt.e.entry));
      svg.append(marks);
      const labels = s('g', { 'aria-hidden': 'true' });
      svg.append(labels);

      // Nearest point within 24px drives the tooltip, so small marks need no pinpoint aim.
      let lit = null;
      svg.addEventListener('pointermove', (ev) => {
        const r = svg.getBoundingClientRect();
        const k = W / r.width;
        const mx = (ev.clientX - r.left) * k, my = (ev.clientY - r.top) * k;
        let best = null, bd = 24 * k;
        for (const pt of pos.values()) { const dd = Math.hypot(pt.x - mx, pt.y - my); if (dd < bd) { bd = dd; best = pt; } }
        if (lit && lit !== best?.e.entry) light(lit, false);
        lit = best?.e.entry ?? null;
        if (best) { showTip(scatterTip(x, best.e, keys.get(best.e.entry)), ev.clientX, ev.clientY); light(lit, true); } else hideTip();
      });
      svg.addEventListener('pointerleave', () => { hideTip(); if (lit) light(lit, false); lit = null; });

      // The key: ranked rows in table order, then partial rows grouped by task-set letter with the set's description.
      const item = (e) => {
        const r = e.resolved_rate_tasks;
        const li = h('li', { onmouseenter: () => light(e.entry, true), onmouseleave: () => light(e.entry, false) },
          h('span', { class: 'sc-k-no', text: keys.get(e.entry) }),
          s('svg', { class: 'sc-k-mark', viewBox: '0 0 14 14', width: 14, height: 14, role: 'img', 'aria-label': e.mode === 'pair' ? 'pair' : 'single model' },
            e.mode === 'pair' ? s('rect', { class: `sc-pt pair ${e.ranked ? 'solid' : 'hollow'}`, x: 2.5, y: 2.5, width: 9, height: 9, rx: 1 }) : s('circle', { class: `sc-pt single ${e.ranked ? 'solid' : 'hollow'}`, cx: 7, cy: 7, r: 4.5 })),
          h('span', { class: 'sc-k-txt' }, h('span', { class: 'sc-k-name' }, ...cfgNodes(e)),
            SHARED.get(x.id).has(cfgText(e)) ? h('span', { class: 'sc-k-sub', text: e.scaffold_display }) : null,
            h('span', { class: 'sc-k-val', text: `${pct(r.value)} [${pctCi(r.ci95)}] · ${usd(e.mean_cost_usd)}` })));
        itemOf.set(e.entry, li);
        return li;
      };
      const ranked = order.filter((p) => p.e.ranked).map((p) => p.e);
      const partialSets = g.partial_task_sets.map((ps) => ({ ps, rows: ps.entries.map((id) => pos.get(id)?.e).filter(Boolean) })).filter((z) => z.rows.length);
      const keyList = h('ol', { class: `sc-key${entries.length > 10 ? ' many' : ''}`, 'aria-label': 'Key to the labelled marks' },
        ranked.map(item),
        partialSets.map(({ ps, rows }) => [h('li', { class: 'sc-k-set' }, h('span', { class: 'letter-badge', text: ps.label }), h('span', { title: plain(ps.description), text: `Set ${ps.label} · ${plain(ps.description).split('; ').filter((part) => !part.startsWith('post-hoc')).join(' · ')}${ps.posthoc ? ' · post-hoc' : ''}` })), rows.map(item)]));
      const wrap = h('div', { class: `sc-wrap${side ? ' side' : ''}`, style: side ? { '--key-w': `${KEY_W}px` } : {} },
        h('div', { class: 'sc-plot' }, svg),
        h('div', { class: 'sc-keybox' }, h('p', { class: 'sc-k-head', text: 'Key: % resolved [95% interval] · cost per run' }), keyList));
      const labelled = [...ranked, ...partialSets.flatMap((z) => z.rows)].map((e) => pos.get(e.entry));
      // Labels need the SVG in the document to be measured; place them on the next frame.
      requestAnimationFrame(() => placeLabels(labels, labelled, pos, keys, { x0: M.l, x1: W - M.r, y0: M.t, y1: H - M.b }));
      return wrap;
    }

    /** Greedy labels beside each mark: tried close in eight directions, then further out with a dotted leader.
        Every listed mark is labelled: if nothing is free, the label goes to the least crowded spot tried. */
    function placeLabels(layer, labelled, pos, keys, box) {
      if (!layer.isConnected) return;
      const taken = [...pos.values()].map((p) => ({ x: p.x - 6, y: p.y - 6, w: 12, h: 12 }));
      const overlap = (a) => taken.reduce((n, b) => n + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
      for (const pt of labelled) {
        const text = s('text', { class: `sc-lab${pt.e.ranked ? '' : ' part'}` }, keys.get(pt.e.entry));
        layer.append(text);
        const w = text.getComputedTextLength(), hgt = 13;
        const tries = [];
        for (const d of [8, 18, 30, 44, 60]) {
          for (const a of [0, 180, 90, 270, 45, 135, 225, 315]) {
            const rad = (a * Math.PI) / 180, cx = pt.x + Math.cos(rad) * (d + w / 2), cy = pt.y - Math.sin(rad) * (d + hgt / 2 - 2);
            tries.push({ left: cx - w / 2, ty: cy + 4, d });
          }
        }
        let best = null;
        for (const t of tries) {
          const rect = { x: t.left - 2, y: t.ty - hgt + 2, w: w + 4, h: hgt };
          if (rect.x < box.x0 + 1 || rect.x + rect.w > box.x1 || rect.y < box.y0 || rect.y + rect.h > box.y1) continue;
          const o = overlap(rect);
          if (!best || o < best.o) best = { ...t, rect, o };
          if (o === 0) break;
        }
        if (!best) { text.remove(); continue; }
        const { rect } = best;
        if (best.d > 8) {
          const cx = Math.max(rect.x, Math.min(pt.x, rect.x + rect.w)), cy = Math.max(rect.y, Math.min(pt.y, rect.y + rect.h));
          layer.insertBefore(s('line', { class: 'sc-leader', x1: pt.x, y1: pt.y, x2: cx, y2: cy }), text);
        }
        layer.insertBefore(s('rect', { class: 'sc-lab-bg', x: rect.x, y: rect.y, width: rect.w, height: rect.h, rx: 2 }), text);
        text.setAttribute('x', best.left); text.setAttribute('y', best.ty);
        taken.push(rect);
      }
    }

    function scatterTip(x, e, key) {
      const r = e.resolved_rate_tasks;
      return [
        h('div', { class: 'th', text: `${key ? `${key} · ` : ''}${labelOf(x, e)}` }),
        h('div', { class: 'tl', text: `${e.mode} · ${e.scaffold_display}` }),
        tipRow('% resolved, task average', `${pct(r.value)} [${pctCi(r.ci95)}]`),
        tipRow('Mean cost per run', `${usd(e.mean_cost_usd)}${e.price_assumed ? ' (price assumed)' : ''}`),
        tipRow('Tasks', e.coverage),
        h('div', { class: 'tn', text: e.ranked ? `Ranked #${e.rank}.` : `Set ${e.partial_task_set}: not ranked, comparable only with set ${e.partial_task_set}.` }),
        h('div', { class: 'tn', text: e.flags.map((f) => f.short).join(' · ') }),
      ];
    }

    function renderScatterLegend(x, set) {
      const svgK = (...kids) => s('svg', { viewBox: '0 0 16 14', 'aria-hidden': 'true' }, ...kids);
      const showsPartial = x.entries.some((e) => !e.ranked && scatterShows(e, set));
      fill($('scatter-legend'),
        h('span', { class: 'k' }, svgK(s('circle', { class: 'sc-pt single solid', cx: 8, cy: 7, r: 4.75 })), 'single model'),
        h('span', { class: 'k' }, svgK(s('rect', { class: 'sc-pt pair solid', x: 3.5, y: 2.5, width: 9, height: 9, rx: 1 })), 'pair'),
        x.entries.some((e) => e.ranked) ? h('span', { class: 'k' }, h('b', { class: 'sc-k-no', text: '1' }), 'leaderboard rank (2a, 2b: tied)') : null,
        showsPartial ? h('span', { class: 'k' }, svgK(s('circle', { class: 'sc-pt single hollow', cx: 8, cy: 7, r: 4.5 })), svgK(s('rect', { class: 'sc-pt pair hollow', x: 3.5, y: 2.5, width: 9, height: 9, rx: 1 })), isPosthocSuite(x) ? 'A1: post-hoc subset row' : 'A1: partial coverage, not ranked') : null,
        h('span', { class: 'k' }, svgK(s('line', { class: 'sc-conn', x1: 0, y1: 7, x2: 16, y2: 7 })), 'pair to its planner alone'),
        h('span', { class: 'k' }, svgK(s('line', { class: 'sc-conn exec', x1: 0, y1: 7, x2: 16, y2: 7 })), 'pair to its executor alone'));
    }

    // -------------------------------------------------------------- task grid

    /** Columns of one task set, grouped by upstream owner in first-seen order. */
    function ownerGroups(x, g) {
      const groups = new Map();
      for (const i of g.task_indexes) {
        const o = x.tasks[i].owner ?? '';
        if (!groups.has(o)) groups.set(o, []);
        groups.get(o).push(i);
      }
      return [...groups.entries()];
    }

    function renderGrid() {
      const x = currentSuite();
      $('grid-title').textContent = `${x.title}: counted trials per task and configuration`;
      fill($('grid-legend'),
        h('span', { class: 'k' }, h('span', { class: 'lg-w' }, h('i', { class: 'y' })), 'resolved trial'),
        h('span', { class: 'k' }, h('span', { class: 'lg-w' }, h('i', { class: 'n' })), 'unresolved trial'),
        h('span', { class: 'k' }, h('span', { class: 'lg-nr' }), 'task not run'),
        h('span', { class: 'k' }, modeGlyph('single'), 'single'),
        h('span', { class: 'k' }, modeGlyph('pair'), 'pair'),
        x.entries.some((e) => !e.ranked) ? h('span', { class: 'k' }, h('span', { class: 'letter-badge', text: 'A' }), isPosthocSuite(x) ? 'task-set letter, not ranked' : 'partial coverage, not ranked') : null);
      fill($('grid'), x.task_sets.map((g) => gridBlock(x, g)));
      refreshCues();
    }

    function gridBlock(x, g) {
      const groups = ownerGroups(x, g);
      const entries = [
        ...x.entries.filter((e) => e.task_set === g.id && e.ranked),
        ...x.entries.filter((e) => e.task_set === g.id && !e.ranked),
      ];
      // A group of two or more columns is labelled with its owner. A one-column group's task label already
      // names its owner, so its owner cell is left blank on screen (the name stays for screen readers and in the
      // title); when every group is one column wide, the owner row is left out.
      // A group header is cut short when its columns are narrow, so its full name is in the tooltip.
      const ownerHead = (o, span) => {
        const th = h('th', { class: 'own', colspan: span, scope: 'colgroup', text: o || 'other' });
        bindTip(th, () => [h('div', { class: 'th', text: o || 'no upstream owner' }), h('div', { class: 'tl', text: `${span} tasks` })]);
        return th;
      };
      const ownerRow = groups.some(([, cols]) => cols.length > 1) ? h('tr', {}, h('th', { class: 'rl', scope: 'col' }, h('span', { class: 'sr', text: 'Configuration' })),
        groups.map(([o, cols]) => (cols.length === 1
          ? h('th', { class: 'own one', scope: 'colgroup', title: o || 'no upstream owner' }, h('span', { class: 'sr', text: o || 'no upstream owner' }))
          : ownerHead(o, cols.length)))) : null;
      const longest = Math.min(26, Math.max(...g.task_indexes.map((i) => x.tasks[i].label.length)));
      const taskRow = h('tr', { style: { '--tk-h': `${Math.ceil(longest * 6.8) + 10}px` } }, h('th', { class: 'rl', scope: 'col' }, ownerRow ? null : h('span', { class: 'sr', text: 'Configuration' })),
        groups.flatMap(([, cols]) => cols.map((i, k) => {
          const t = x.tasks[i];
          const th = h('th', { class: `tk${k === 0 ? ' gs' : ''}`, scope: 'col', 'aria-label': t.id }, h('span', { text: t.label.length > 26 ? `${t.label.slice(0, 25)}…` : t.label }));
          bindTip(th, () => [h('div', { class: 'th', text: t.label }), h('div', { class: 'tl mono', text: t.id }), t.owner ? h('div', { class: 'tn', text: `upstream owner: ${t.owner}` }) : null]);
          return th;
        })));
      const body = h('tbody', {});
      const cellsAll = [];
      let prevRanked = true;
      for (const e of entries) {
        const by = new Map(e.per_task.map(([i, n, k]) => [i, [n, k]]));
        const name = labelOf(x, e);
        const tr = h('tr', { class: !e.ranked && prevRanked && body.children.length ? 'sep' : null },
          h('th', { class: 'rl', scope: 'row' }, h('div', { class: 'rl-in' },
            e.ranked ? h('span', { class: 'mono muted', text: String(e.rank).padStart(2, ' ') }) : h('span', { class: 'letter-badge', text: e.partial_task_set }),
            modeGlyph(e.mode), h('span', { class: 'rl-txt', title: `${cfgText(e)} · ${e.scaffold_display}` }, cfgNodes(e), h('span', { class: 'scf', text: ` · ${e.scaffold}` })))),
          groups.flatMap(([, cols]) => cols.map((i, k) => {
            const r = by.get(i);
            const t = x.tasks[i];
            const td = h('td', { class: `c${k === 0 ? ' gs' : ''}` });
            if (!r) td.append(h('span', { class: 'nr' }));
            else {
              const [n, kk] = r;
              td.append(h('span', { class: 'w' }, Array.from({ length: n }, (_, j) => h('i', { class: j < kk ? 'y' : 'n' }))));
            }
            td.setAttribute('aria-label', `${name}, ${t.label}: ${r ? `${r[1]} of ${r[0]} resolved` : 'not run'}`);
            bindTip(td, () => [h('div', { class: 'th', text: name }), h('div', { class: 'tl', text: e.scaffold_display }), h('div', { class: 'tl mono', text: t.id }),
              tipRow('Resolved', r ? `${r[1]} of ${r[0]} trials` : 'not run')]);
            cellsAll.push(td);
            return td;
          })));
        prevRanked = e.ranked;
        body.append(tr);
      }
      // One tab stop for the whole grid: the arrow keys, Home and End move between cells.
      roving(body, cellsAll, { cols: g.task_indexes.length });
      // The label column takes the width the cells leave (within bounds); labels wrap rather than truncate.
      const avail = $('grid').clientWidth - g.task_indexes.length * 16 - groups.length;
      const labelW = $('grid').clientWidth < 600 ? 168 : Math.max(240, Math.min(400, avail - 4));
      return h('div', { class: 'grid-block' },
        x.task_sets.length > 1 ? h('h4', { text: `${g.title} (${g.tasks} tasks)` }) : null,
        h('div', { class: 'grid-scroll cue', dataset: { sk: `grid:${x.id}:${g.id}` } }, h('table', { class: 'tg', style: { '--rl-w': `${labelW}px` } }, h('caption', { class: 'sr', text: `Trials per task for ${x.title}${g.title ? `, ${g.title}` : ''}` }), h('thead', {}, ownerRow, taskRow), body)));
    }

    // -------------------------------------------------------------- method

    /** The generic form of each flag's short label, for the legend (rows show the specific one). */
    const FLAG_LABEL = { trials: 'N trials/task', tasks: 'N tasks', dirty: 'dirty N%', 'no-commit': 'N runs no commit' };
    const FLAG_MEANING = {
      trials: `fewer than ${DATA.thresholds.min_trials_per_task} counted runs per task (Terminal-Bench’s minimum)`,
      tasks: `fewer than ${DATA.thresholds.small_task_count} tasks`,
      'unequal-trials': 'tasks have different numbers of counted runs, so the run share and the task average differ',
      dirty: 'share of counted runs made from a harness checkout with uncommitted changes',
      'no-commit': 'runs that record no harness commit',
      price: 'some model has no list price of its own and is priced as another model; Antigravity logs also lack cache-write counts',
      judged: `no judge scores, or fewer than ${DATA.thresholds.few_judged_sets} judged sets in the unit shown`,
      mismatch: 'the records show a model or thinking level other than the definition’s',
      inferred: 'a configuration field no definition states (see the entry)',
      posthoc: 'the row’s tasks were chosen from earlier results; its rates describe those tasks, not the suite',
    };

    function renderMethod() {
      const L = DATA.limitations;
      // On the page, the README's results block is the opening above.
      fill($('how-to-read'), L.how_to_read.map((t) => h('li', { text: plain(t).replace('in the results block', 'at the top of this page') })));
      fill($('known-limits'), L.known.map((k) => h('details', {}, h('summary', { text: plain(k.title) }), h('p', { text: plain(k.text) }))));
      $('limits-src').href = blob(L.source);
      $('limits-src').textContent = L.source;
      // One legend line per flag code present in the data, with an example of its short form.
      const seen = new Map();
      for (const x of SUITES) for (const e of x.entries) for (const f of e.flags) if (!seen.has(f.code)) seen.set(f.code, f.short);
      fill($('flag-legend'), [...seen].map(([code, short]) => [
        h('dt', {}, h('span', { class: `chip${code === 'posthoc' ? ' posthoc' : ''}`, text: FLAG_LABEL[code] ?? short })),
        h('dd', { text: FLAG_MEANING[code] ?? code }),
      ]));
      const b = DATA.bootstrap;
      fill($('stats-brief'),
        h('li', { text: 'pass@1: every run is one attempt. Repeats are trials, never best-of-k.' }),
        h('li', { text: '% resolved: the mean over tasks of each task’s resolved share.' }),
        h('li', { text: `95% intervals: a bootstrap over tasks (${b.resamples.toLocaleString('en')} resamples, seed ${b.seed}), or Wilson when every task has one run or all runs agree.` }),
        h('li', { text: 'Pair versus single: the mean per-task difference on the tasks both ran, with a paired bootstrap. Only an exact single-model match is a baseline.' }),
        h('li', { text: 'Costs are list-price estimates from token counts. Judged scores (0–10, model judges) do not compare across judging units.' }));
      fill($('excluded'), DATA.excluded.map((x) => h('li', {},
        h('span', { class: 'mono', text: x.records }), `: ${x.rows} rows, ${x.run_ids} run ids, ${x.tasks} tasks. ${x.reason}`)));
      const links = [
        ['docs/leaderboard.md', 'The leaderboard as Markdown, with every comparison'],
        ['docs/limitations.md', 'Limitations'],
        ['analysis/README.md', 'Statistics, defined'],
        ['records/SELECTION.md', 'Which runs count'],
        ['docs/reports/2026-12-07-larger-tasks/README.md', 'Report of 2026-12-07, larger tasks'],
      ];
      fill($('repo-links'), links.map(([path, text]) => h('li', {}, h('a', { href: blob(path), text }), ' ', h('span', { class: 'mono muted', text: path }))));
    }

    // -------------------------------------------------------------- suite views

    function renderSuiteViews() {
      renderSuiteBar();
      renderSuiteInfo();
      renderLbControls();
      renderTables();
      renderScatterControls();
      renderScatter();
      renderGrid();
    }
    function renderWidthDependent() {
      const w = PHONE.matches ? 76 : 128;
      if (w !== IP_W) { IP_W = w; renderTables(); }
      renderScatter();
      renderGrid();
    }

    // -------------------------------------------------------------- start

    initTheme();
    renderOpening();
    const initial = suiteFromHash();
    if (initial) state.suite = initial;
    renderSuiteViews();
    renderForestControls();
    renderForestLegend();
    renderForest();
    renderMethod();
    refreshCues();
    // A hash #suite-<id> selects that suite and brings the leaderboard into view; section hashes work as usual.
    const followHash = () => {
      const id = suiteFromHash();
      if (!id) return;
      setSuite(id, { hash: false });
      requestAnimationFrame(() => $('leaderboard').scrollIntoView());
    };
    if (initial) requestAnimationFrame(() => { revealTab(); $('leaderboard').scrollIntoView(); });
    window.addEventListener('hashchange', followHash);
    // Print everything: the notes and limitations that are closed on screen are opened for paper.
    let closedForPrint = [];
    window.addEventListener('beforeprint', () => { closedForPrint = [...document.querySelectorAll('details:not([open])')]; for (const d of closedForPrint) d.open = true; });
    window.addEventListener('afterprint', () => { for (const d of closedForPrint) d.open = false; closedForPrint = []; });

    // Charts measured in pixels are redrawn when the width changes.
    let lastWidth = document.documentElement.clientWidth;
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const w = document.documentElement.clientWidth;
        if (w === lastWidth) { refreshCues(); return; }
        lastWidth = w;
        renderForestControls();
        renderForest();
        renderWidthDependent();
      }, 150);
    });
  }

  return {
    plural, neg, pct, pctCi, signed, pts, usd, usdSigned, bracket, range, plain,
    isTie, statusOf, STATUS_WORD, cfgText, sharedLabels, labelText, unitShort, isPosthocSuite, shortName,
    niceStep, linearScale, symlog, symlogScale, SYMLOG_C,
    headline, oddBaselines, measureCounts, findingText, cmpCaveats,
    PANELS, dirLine, forestTipRows, forestTipHead, forestSelect, emptyForestText, forestScales, forestCoords, costSegments,
    SCATTER_M, LOG_TICKS, usdTick, scatterPlotted, sameTaskSet, scatterScales, keyLabels, scatterSetOptions, scatterSetDefault, scatterShows,
    init,
  };
})();

if (typeof document !== 'undefined' && document.getElementById('data')) {
  OBPage.init(JSON.parse(document.getElementById('data').textContent));
}
