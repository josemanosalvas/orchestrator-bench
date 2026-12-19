// Orchestrator-Bench results page. Everything below is drawn from the JSON in
// <script id="data"> (written by analysis/scripts/build-site.mjs): no number on
// the page is typed here.
//
// Two layers. The first (names, formatting, the answer sentences, the example
// trio, forest geometry, table and grid order) is pure: it takes the data as an
// argument and never touches the DOM, so analysis/test/site-page.test.mjs loads
// this file in node:vm and checks it. The second, init(), draws the page; it
// runs only where there is a document. Sections of init, top to bottom: helpers,
// tooltip, theme, opening, forest, suites (tables and task grid), method.
'use strict';
var OBPage = (function () {
  const MINUS = '−';

  // ================================================================ pure layer

  // ---------------------------------------------------------------- numbers

  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  // A minus sign is U+2212, the width of a plus, so signed columns line up.
  const neg = (str) => str.replace(/^-/, MINUS);
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const pctRange = (ci) => (ci ? `${(ci[0] * 100).toFixed(1)}–${(ci[1] * 100).toFixed(1)}` : 'no interval');
  const signed = (v, digits) => (v > 0 ? '+' : '') + neg(v.toFixed(digits));
  /** Dollars: three decimals under a dollar, two above. */
  const usd = (v) => `$${v.toFixed(v < 1 ? 3 : 2)}`;
  const usdSigned = (v) => `${v > 0 ? '+' : v < 0 ? MINUS : ''}${usd(Math.abs(v))}`;
  /** A cost ratio: "×1.06", "×15.6". */
  const times = (v) => `×${v.toFixed(v < 10 ? 2 : 1)}`;
  const bracket = (lo, hi, f) => `[${f(lo)}, ${f(hi)}]`;
  const minutes = (sec) => (sec >= 90 ? `${(sec / 60).toFixed(1)} min` : `${Math.round(sec)} s`);
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  /** Text from docs/limitations.md and set descriptions, without Markdown punctuation. */
  const plain = (t) => String(t).replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');

  // ---------------------------------------------------------------- names

  /**
   * A model id as a short display name: claude-opus-5-5 → Opus 5.5, gpt-6.2-sol → GPT-6.2 Sol,
   * gemini-4-neon → Gemini 4 Neon. An id of another shape is shown as it is. The full id stays in the row detail.
   */
  function modelName(id) {
    let m = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(id);
    if (m) return `${cap(m[1])} ${m[2]}.${m[3]}`;
    m = /^gpt-(\d+(?:\.\d+)?)-([a-z]+)$/.exec(id);
    if (m) return `GPT-${m[1]} ${cap(m[2])}`;
    m = /^gemini-(\d+(?:\.\d+)?)-([a-z]+)$/.exec(id);
    if (m) return `Gemini ${m[1]} ${cap(m[2])}`;
    return id;
  }
  /** A role as [name, thinking level or '']. */
  const roleParts = (r) => [modelName(r.model), r.thinking ?? ''];
  /**
   * A configuration as parts, for one line of text: { model, level } for each role in order, joined by `sep`
   * ('→' between planner and executor, '+ scout' before a scout), and `tail` (the scripted user of a session).
   */
  function cfgParts(e) {
    const roles = [{ sep: '', r: e.planner }];
    if (e.mode === 'pair' && e.executor) roles.push({ sep: '→', r: e.executor });
    if (e.scout) roles.push({ sep: '+ scout', r: e.scout });
    return { roles: roles.map(({ sep, r }) => ({ sep, model: modelName(r.model), level: r.thinking ?? '' })), tail: e.session ? `${e.session.user} user` : '' };
  }
  /** A configuration as one line of plain text: "Opus 5.5 high → Sonnet 5.5 medium". */
  function cfgText(e) {
    const p = cfgParts(e);
    return p.roles.map((x) => `${x.sep ? `${x.sep} ` : ''}${x.model}${x.level ? ` ${x.level}` : ''}`).join(' ') + (p.tail ? ` · ${p.tail}` : '');
  }
  /** The harness a configuration ran in, in a word or two. The full description stays in the row detail. */
  const HARNESS = { pi: 'Pi', 'pi-plan-execute': 'Pi', 'claude-code': 'Claude Code', 't3-skill': 'Claude Code + skill', antigravity: 'Antigravity' };
  const harness = (e) => HARNESS[e.scaffold] ?? e.scaffold;
  /** Whether rows ran in more than one harness: only then does each row name its own. */
  const mixedHarness = (entries) => new Set(entries.map(harness)).size > 1;
  /**
   * How a list names harnesses: nothing when every row shares one; where three rows or more and over half share one,
   * that one is stated once (`common`) and only the others are named on their rows; otherwise every row names its own.
   */
  function harnessNotes(entries) {
    if (!mixedHarness(entries)) return { common: null, of: () => '' };
    const n = new Map();
    for (const e of entries) n.set(harness(e), (n.get(harness(e)) ?? 0) + 1);
    const [top, count] = [...n].sort((a, b) => b[1] - a[1])[0];
    const common = count >= 3 && count * 2 > entries.length ? top : null;
    return { common, of: (e) => (harness(e) === common ? '' : `in ${harness(e)}`) };
  }
  /** A row's label in a list: its configuration, with its harness where the list mixes harnesses. */
  const labelText = (e, mixed) => (mixed ? `${cfgText(e)} (in ${harness(e)})` : cfgText(e));
  /** A single model named as a baseline: with its harness where its task set has the same configuration in another. */
  const baseText = (x, b) => labelText(b, x.entries.some((e) => e !== b && e.task_set === b.task_set && cfgText(e) === cfgText(b) && harness(e) !== harness(b)));

  const isPosthocSuite = (suite) => Boolean(suite.posthoc_subset_of);
  const shortName = (suite) => suite.short ?? suite.title;
  /** A judging unit in a few characters; the detail gives the full name. */
  const unitShort = (u) => u.replace(/^swebench-pro-/, '').replace(/^long-vague-session\//, 'lvs/');

  /**
   * Names for the judging rounds behind the scores of the rows shown together (the tables of one task set), by unit:
   * empty when the judged rows share one round, since then nothing needs telling apart. A name is the part of the
   * unit that differs, as the row's detail prints it. Where the `lead` rows (the first table) share one round, that
   * round stays unnamed and only the others are named, so showing a second table changes no caption in the first.
   * Scores of different rounds do not compare.
   */
  function roundLabels(rows, lead = []) {
    const unitsOf = (list) => [...new Set(list.map((e) => e.judged?.unit).filter(Boolean))].sort();
    const units = unitsOf(rows);
    if (units.length < 2) return new Map();
    const base = unitsOf(lead);
    let k = 0;
    while (units.every((u) => u[k] !== undefined && u[k] === units[0][k])) k++;
    // Cut at a separator, so "…/r1" and "…/r2" become "R1" and "R2", not "1" and "2".
    while (k > 0 && !/[/\-_ ]/.test(units[0][k - 1])) k--;
    const names = units.map((u) => u.slice(k) || u);
    return new Map(units.map((u, i) => [u, /^r\d+$/.test(names[i]) ? names[i].toUpperCase() : names[i]]).filter(([u]) => base.length !== 1 || u !== base[0]));
  }

  // ---------------------------------------------------------------- outcome of a difference

  /** An interval of [0, 0]: the two sides were equal on every common task, so there is no spread to resample. */
  const isTie = (d) => Boolean(d?.ci95) && d.ci95[0] === 0 && d.ci95[1] === 0;
  /**
   * The outcome of a difference: 'fav' or 'unfav' (the 95% interval excludes zero, for or against the pair),
   * 'nd' (it includes zero: not distinguishable), 'tie' ([0, 0]), 'none' (no interval: one common task).
   */
  function statusOf(d, higherIsBetter = true) {
    if (!d.ci95) return 'none';
    if (isTie(d)) return 'tie';
    if (!d.excludes_zero) return 'nd';
    return (d.diff > 0) === higherIsBetter ? 'fav' : 'unfav';
  }
  const STATUS_WORD = {
    fav: 'favours the pair',
    unfav: 'against the pair',
    nd: 'not distinguishable',
    tie: 'identical on every task',
    none: 'no interval (one common task)',
  };

  // ---------------------------------------------------------------- the answer

  /** The counted comparisons: the pair completed every task of its suite (so it is ranked) and a single-model run matches it exactly. */
  const headline = (data) => data.suites.flatMap((x) => x.comparisons.filter((c) => c.baseline && c.pair_ranked).map((c) => ({ x, c })));

  /**
   * The answer in words, from data.summary only. Every count is of differences whose 95% interval excludes zero.
   * `lead` answers the title when no comparison with the planner alone favours the pair on tasks resolved; each
   * sentence is a list of segments, strings or { b } for a count set in bold.
   */
  function answerParts(data) {
    const P = data.summary.planner_alone, E = data.summary.executor_alone;
    const of = (k, n) => ({ b: `${k} of ${n}` });
    const judged = (r, word) => (r.judged.comparisons ? [`; judges scored it ${word} in `, of(word === 'lower' ? r.judged.lower : r.judged.higher, r.judged.comparisons)] : []);
    const planner = P.comparisons ? [
      'Against its planner alone, a pair resolved more tasks in ', of(P.resolved.higher, P.comparisons), ' comparisons',
      ...judged(P, 'lower'), '; it cost more in ', of(P.cost.higher_excluding_zero, P.comparisons), '.',
    ] : [];
    const executor = E.comparisons ? [
      'Against its executor alone, it resolved more in ', of(E.resolved.higher, E.comparisons),
      ...judged(E, 'higher'), '; it cost more in ', of(E.cost.higher_excluding_zero, E.comparisons), '.',
    ] : [];
    const suites = new Set(headline(data).map(({ x }) => x.id)).size;
    return {
      lead: P.comparisons && P.resolved.higher === 0 ? 'Not in these runs.' : null,
      sentences: [planner, executor].filter((s) => s.length),
      note: `One mark per comparison: ${data.summary.comparisons} in ${plural(suites, 'suite')}`
        + `${data.summary.posthoc_or_partial_baseline ? `, ${data.summary.posthoc_or_partial_baseline} of them against a single model that ran part of its suite` : ''}.`
        + ' A filled mark is a difference whose 95% interval excludes zero.',
    };
  }
  const answerText = (parts) => [parts.lead, ...parts.sentences.map((s) => s.map((x) => (typeof x === 'string' ? x : x.b)).join(''))].filter(Boolean).join(' ');

  /**
   * The example the page opens with: in the suite with the most tasks (post-hoc subsets apart), the first ranked
   * pair whose planner alone and executor alone both completed every task. Null when no pair has both.
   */
  function exemplar(data) {
    let best = null;
    for (const x of data.suites) {
      if (isPosthocSuite(x)) continue;
      const ix = new Map(x.entries.map((e) => [e.entry, e]));
      for (const pair of x.entries) {
        if (pair.mode !== 'pair' || !pair.ranked) continue;
        const of = (role) => x.comparisons.find((c) => c.pair === pair.entry && c.baseline_role === role && c.baseline && c.baseline_ranked);
        const cp = of('planner alone'), ce = of('executor alone');
        if (!cp || !ce) continue;
        if (!best || pair.tasks > best.pair.tasks) best = { x, pair, planner: ix.get(cp.baseline), executor: ix.get(ce.baseline), cmp: { planner: cp, executor: ce } };
        break;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- scales

  /** A clean tick step for a linear axis of the given span; a span of zero or less is treated as 1. */
  function niceStep(span, target = 5) {
    const raw = (span > 0 && Number.isFinite(span) ? span : 1) / target;
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw);
  }
  /** A scale symmetric around zero over [−half, half], mapped to [pad, w − pad], with ticks at a clean step. */
  function symScale(half, w, pad) {
    if (!(half > 0) || !Number.isFinite(half)) half = 1;
    const step = niceStep(half, 2);
    const ticks = [0];
    for (let i = 1; i * step <= half + step / 1e6; i++) { ticks.push(i * step); ticks.unshift(-i * step); }
    return { x: (v) => pad + ((v + half) / (2 * half)) * (w - 2 * pad), ticks, domain: [-half, half], zero: 0 };
  }

  // ---------------------------------------------------------------- forest geometry

  /** A tick of the dollar axis: "0", "+$0.10", "−$2". */
  const usdTick = (t) => { const a = Math.abs(t); return t === 0 ? '0' : `${t > 0 ? '+' : MINUS}$${a < 1 ? a.toFixed(2) : a % 1 ? a.toFixed(1) : a}`; };
  /**
   * The three measures of a comparison, in the order of the page's columns. `dir` names the two sides of the axis.
   * Each is a difference, pair minus single, in the unit the records hold its 95% interval in: percentage points,
   * judge points, dollars. `gap` is the room a tick label of the measure needs.
   */
  const MEASURES = [
    { key: 'resolved', title: 'Tasks resolved', what: 'the task’s own tests pass', unit: 'pair − single, percentage points', higherIsBetter: true, dir: ['pair lower', 'pair higher'],
      tick: (t) => (t > 0 ? '+' : '') + neg(String(t)), fmt: (v) => signed(v, 1), none: 'no value' },
    { key: 'judged', title: 'Judge score', what: 'blind model judges, 0–10', unit: 'pair − single, points on 0–10', higherIsBetter: true, dir: ['pair lower', 'pair higher'],
      tick: (t) => (t > 0 ? '+' : '') + neg(String(t)), fmt: (v) => signed(v, 2), none: 'not judged' },
    { key: 'cost', title: 'Cost', what: 'tokens at list prices', unit: 'pair − single, dollars per task', higherIsBetter: false, dir: ['pair cheaper', 'pair costs more'],
      tick: usdTick, fmt: usdSigned, gap: 46, perSuite: true, none: 'no value' },
  ];
  /**
   * A comparison's effect on one measure in the units of its axis, or null when it has none: v the estimate, lo and
   * hi the ends of its 95% interval (null without one), status its outcome, d the difference it comes from.
   */
  function effect(key, c) {
    const m = MEASURES.find((x) => x.key === key);
    const d = key === 'resolved' ? c.resolved_rate : key === 'judged' ? (c.judged?.[0] ?? null) : c.cost_usd;
    if (!d || d.diff == null) return null;
    const k = key === 'resolved' ? 100 : 1;
    return { v: d.diff * k, lo: d.ci95 ? d.ci95[0] * k : null, hi: d.ci95 ? d.ci95[1] * k : null, status: statusOf(d, m.higherIsBetter), d };
  }

  /**
   * How much stands behind a comparison on one measure, for the size of its mark: the tasks both sides ran, and
   * for a judge score no more than the sets both were judged in (a judge may have scored a part of the suite).
   */
  const evidence = (key, c) => (key === 'judged' && c.judged?.[0] ? Math.min(c.common_tasks, c.judged[0].sets) : c.common_tasks);

  const ROLES = ['planner alone', 'executor alone'];
  /** A task set's name in a list of suites: the suite's, with the set's own title where the suite has several. */
  const groupTitle = (x, g) => (x.task_sets.length > 1 && g.title ? `${shortName(x)}: ${g.title.toLowerCase()}` : shortName(x));
  /**
   * The comparisons with a baseline for a selection { role, scope: 'counted' | 'all' }, grouped by suite in page
   * order. 'counted' keeps the pairs that completed every task of their suite, the ones the answer counts.
   */
  function forestGroups(data, sel) {
    return data.suites.flatMap((x) => {
      const ix = new Map(x.entries.map((e) => [e.entry, e]));
      const rows = x.comparisons
        .filter((c) => c.baseline && c.baseline_role === sel.role && (sel.scope === 'all' || c.pair_ranked))
        .map((c) => ({ x, c, pair: ix.get(c.pair), base: ix.get(c.baseline) }));
      // A suite with several task sets (vague requests, scripted sessions) is one group per set.
      return x.task_sets.map((g) => ({ x, g, title: groupTitle(x, g), rows: rows.filter((r) => r.pair.task_set === g.id) }));
    }).filter((g) => g.rows.length);
  }
  const forestRows = (data, sel) => forestGroups(data, sel).flatMap((g) => g.rows);

  /** The two directions of a measure in a word each: [against the pair, for it]. */
  const TALLY_WORDS = { resolved: ['lower', 'higher'], judged: ['lower', 'higher'], cost: ['cost more', 'cheaper'] };
  /**
   * The answer as marks: for each baseline and measure, one mark per counted comparison, in the order of the
   * measure's axis (pair lower or cheaper on the left), and the count of each direction whose 95% interval
   * excludes zero. A comparison identical on every task is marked as one ('tie'), as on the chart.
   */
  function tally(data) {
    const small = data.thresholds?.small_task_count ?? 20;
    return ROLES.map((role) => {
      const rows = forestRows(data, { role, scope: 'counted' });
      const cells = MEASURES.map((m) => {
        const [left, right] = m.higherIsBetter ? ['unfav', 'fav'] : ['fav', 'unfav'];
        const order = [left, 'nd', 'tie', right];
        // A comparison on fewer than `small` tasks wears a smaller mark. The larger ones come first as one cluster and
        // the smaller follow as another, each in the order of the chart's axis, so the count is read by weight.
        const each = rows.map(({ c }) => ({ e: effect(m.key, c), tasks: evidence(m.key, c) })).filter((x) => x.e)
          .map(({ e, tasks }) => ({ st: e.status === 'fav' || e.status === 'unfav' || e.status === 'tie' ? e.status : 'nd', tasks }))
          .sort((a, b) => (a.tasks < small) - (b.tasks < small) || order.indexOf(a.st) - order.indexOf(b.st) || b.tasks - a.tasks);
        const st = each.map((x) => x.st);
        const n = (k) => st.filter((x) => x === k).length;
        const [against, forIt] = TALLY_WORDS[m.key];
        const said = [[n('fav'), forIt], [n('unfav'), against]].filter(([k]) => k);
        return {
          key: m.key, title: m.title, n: st.length, fav: n('fav'), unfav: n('unfav'), tie: n('tie'),
          marks: st, small: each.map((x) => x.tasks < small),
          said: said.length ? said.map(([k, w]) => ({ k, w })) : [],
        };
      });
      return { role, comparisons: rows.length, cells };
    }).filter((r) => r.comparisons);
  }

  const HALVES = { resolved: [10, 20, 30, 40, 50, 100], judged: [1, 2, 3, 4, 5, 10], cost: [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100] };
  /**
   * One scale per measure, fitted to the comparisons on at least `small` common tasks (to all of them when there
   * are none), so that a suite of three tasks cannot flatten the others: an interval that runs past the axis is cut
   * there and drawn with an arrow. The page fits them once per baseline, to its counted comparisons, so showing the
   * uncounted ones moves no mark.
   */
  function forestScales(rows, w, pad, small = 20) {
    const ends = (key, list) => list.flatMap(({ c }) => { const e = effect(key, c); return e ? [e.v, e.lo, e.hi].filter((v) => v != null && Number.isFinite(v)) : []; });
    const big = rows.filter(({ c }) => c.common_tasks >= small);
    const fit = big.length ? big : rows;
    const half = (key) => { const m = Math.max(0, ...ends(key, fit).map(Math.abs)); return HALVES[key].find((h) => h >= m) ?? HALVES[key].at(-1); };
    return Object.fromEntries(MEASURES.map((m) => [m.key, symScale(half(m.key), w, pad)]));
  }
  /**
   * The scale of one measure within one suite, for a measure whose size depends on the suite's tasks (dollars per
   * task): fitted to the suite's counted comparisons, to all of them when it has none, so that showing the
   * uncounted ones moves no mark.
   */
  function suiteScale(key, rows, w, pad) {
    const counted = rows.filter(({ c }) => c.baseline && c.pair_ranked);
    const reach = Math.max(0, ...(counted.length ? counted : rows).flatMap(({ c }) => { const e = effect(key, c); return e ? [e.v, e.lo, e.hi].filter((v) => v != null && Number.isFinite(v)).map(Math.abs) : []; }));
    const sc = symScale(HALVES[key].find((h) => h >= reach) ?? HALVES[key].at(-1), w, pad);
    // A scale that changes from suite to suite is read off its labels: it keeps only its two ends and zero.
    return { ...sc, ticks: [sc.domain[0], sc.zero, sc.domain[1]] };
  }
  /**
   * Which ticks of an axis carry a label: the reference first, then the two ends, then the rest from the reference
   * outwards, each kept only when it clears the labels already kept by `gap` pixels.
   */
  function labelledTicks(sc, gap = 30) {
    const order = [sc.zero, sc.ticks[0], sc.ticks.at(-1), ...[...sc.ticks].sort((a, b) => Math.abs(a) - Math.abs(b))];
    const kept = [];
    for (const t of order) if (!kept.some((k) => Math.abs(sc.x(k) - sc.x(t)) < gap)) kept.push(t);
    return kept.sort((a, b) => a - b);
  }
  /** A comparison the answer counts: its pair completed every task of its suite. The others are drawn without colour. */
  const isCounted = (c) => Boolean(c.baseline && c.pair_ranked);
  /**
   * Where an effect is drawn on a scale: x of the estimate, [x0, x1] of the interval (null without one), whether
   * each end is cut at the axis (cutL, cutR), and `off` ('l' or 'r') when the estimate itself lies beyond the axis.
   */
  function markGeom(e, sc) {
    const [a, b] = sc.domain;
    const xa = sc.x(a), xb = sc.x(b);
    const clamp = (v) => (v <= a ? xa : v >= b ? xb : sc.x(v));
    const hasCi = e.lo != null && e.hi != null;
    return {
      x: clamp(e.v), off: e.v < a ? 'l' : e.v > b ? 'r' : null,
      ci: hasCi ? [clamp(e.lo), clamp(e.hi)] : null,
      cutL: hasCi && e.lo < a, cutR: hasCi && e.hi > b,
      zero: sc.x(sc.zero),
    };
  }

  /** The value of an effect as text: "+1.3 [−2.0, +4.6]", "+$0.037 [−$0.013, +$0.081]". */
  const effectText = (m, e) => `${m.fmt(e.v)}${e.lo != null ? ` ${bracket(e.lo, e.hi, m.fmt)}` : ''}`;
  /**
   * The rows of a comparison's tooltip, one per measure, as plain strings: the measure, the effect with its
   * interval, the two levels it compares, and its outcome.
   */
  function forestTipRows(r) {
    return MEASURES.map((m) => {
      const e = effect(m.key, r.c);
      if (!e) return { title: m.title, value: m.none, levels: '', status: null, word: '' };
      const d = e.d;
      const levels = m.key === 'resolved' ? `${pct(d.pair)} vs ${pct(d.baseline)}`
        : m.key === 'judged' ? `${d.pair.toFixed(2)} vs ${d.baseline.toFixed(2)} · ${plural(d.sets, 'set')}`
          : `${usd(d.pair)} vs ${usd(d.baseline)} per task${d.baseline > 0 ? ` · ${times(d.pair / d.baseline)}` : ''}`;
      return { title: m.title, value: effectText(m, e) + (m.key === 'resolved' ? ' pts' : ''), levels, status: e.status, word: STATUS_WORD[e.status] };
    });
  }
  /** What a comparison's two sides ran, where it is not every task of the suite: text for a tag and for the tooltip. */
  function caveats(c, tasks) {
    const out = [];
    if (c.common_tasks !== tasks) out.push({ tag: plural(c.common_tasks, 'task'), text: `compared on ${c.common_tasks} of ${plural(tasks, 'task')} (pair ran ${c.pair_coverage}, single ${c.baseline_coverage})` });
    if (c.posthoc) out.push({ tag: 'post-hoc', text: 'tasks chosen from earlier results' });
    return out;
  }

  // ---------------------------------------------------------------- tables

  /** Flag codes carried by every row of a table of two rows or more: said once for the table, not on each row. */
  /**
   * The tasks-resolved figure of a table whose rows all share it, as { value, range }, or null when they differ or
   * there is one row: a ceiling is one fact, stated once above the table and not on every row.
   */
  function sharedResolved(rows) {
    if (rows.length < 2) return null;
    const of = (e) => ({ value: pct(e.resolved_rate_tasks.value), range: pctRange(e.resolved_rate_tasks.ci95) });
    const first = of(rows[0]);
    return rows.every((e) => { const o = of(e); return o.value === first.value && o.range === first.range; }) ? first : null;
  }
  function sharedFlags(entries) {
    if (entries.length < 2) return [];
    const [first, ...rest] = entries.map((e) => e.flags.map((f) => f.code));
    return first.filter((code) => rest.every((codes) => codes.includes(code)));
  }
  /** Flags a column already states (trials per task, task count, judged sets): never a chip on a row. */
  const STATED_FLAGS = new Set(['trials', 'tasks', 'judged']);
  /** The flags shown on a row: its own, less the ones its table shares and the ones a column states. */
  const rowFlags = (e, shared) => e.flags.filter((f) => !shared.includes(f.code) && !STATED_FLAGS.has(f.code));

  /**
   * The rows a suite's task set leads with: its ranked rows, or, where nothing is ranked (a post-hoc subset),
   * the rows of the partial set that most configurations ran. Rows that share a rank have no order of their own:
   * there, each single model is followed by the pairs it plans for, so a pair sits under the model it is compared with.
   */
  function mainRows(x, g) {
    const rows = x.entries.filter((e) => e.task_set === g.id);
    const ranked = rows.filter((e) => e.ranked);
    if (ranked.length) {
      const planner = new Map(x.comparisons.filter((c) => c.baseline && c.baseline_role === 'planner alone').map((c) => [c.pair, c.baseline]));
      return [...new Set(ranked.map((e) => e.rank))].flatMap((rank) => {
        const tied = ranked.filter((e) => e.rank === rank);
        const singles = tied.filter((e) => e.mode !== 'pair');
        const under = (s) => tied.filter((e) => e.mode === 'pair' && planner.get(e.entry) === s.entry);
        const placed = new Set(singles.flatMap((s) => [s, ...under(s)]));
        return [...singles.flatMap((s) => [s, ...under(s)]), ...tied.filter((e) => !placed.has(e))];
      });
    }
    const sets = [...(g.partial_task_sets ?? [])].sort((a, b) => b.entries.length - a.entries.length || b.tasks - a.tasks);
    return sets.length ? rows.filter((e) => e.partial_task_set === sets[0].label) : rows;
  }
  /** The end of a task set's cost scale: the dearest configuration of its first table. */
  const costScaleMax = (rows) => Math.max(0, ...rows.map((e) => e.mean_cost_usd));
  /** A cost as a share of the scale; `cut` when it is longer than the scale and the bar stops at its end. */
  const costBar = (value, max) => (max > 0 ? { share: Math.min(1, value / max), cut: value > max } : { share: 0, cut: false });
  const otherRows = (x, g) => { const main = new Set(mainRows(x, g).map((e) => e.entry)); return x.entries.filter((e) => e.task_set === g.id && !main.has(e.entry)); };

  // ---------------------------------------------------------------- cost split

  const COST_PART = { scout: 'scout', solo: 'single model', planner: 'planner', executor: 'executor' };
  const COST_ORDER = ['scout', 'solo', 'planner', 'executor'];
  /** The parts of a cost in the order the work happens, each with its share and its words: "planner 70%". */
  function costSegments(split) {
    if (!split) return [];
    const keys = [...COST_ORDER.filter((k) => k in split), ...Object.keys(split).filter((k) => !COST_ORDER.includes(k))];
    const parts = keys.map((k) => [k, split[k]]).filter(([, v]) => v > 0);
    const total = parts.reduce((a, [, v]) => a + v, 0) || 1;
    return parts.map(([k, v]) => ({ key: k, share: v / total, word: `${COST_PART[k] ?? k} ${Math.round((v / total) * 100)}%` }));
  }

  // ---------------------------------------------------------------- task grid

  /**
   * The tasks of a task set, hardest first: by the share of trials the given rows resolved, lowest first, then in
   * the suite's own order. Tasks none of the rows ran come last.
   */
  function taskOrder(g, rows) {
    const share = new Map();
    for (const k of g.task_indexes) {
      let trials = 0, resolved = 0;
      for (const e of rows) { const t = e.per_task.find((p) => p[0] === k); if (t) { trials += t[1]; resolved += t[2]; } }
      share.set(k, trials ? resolved / trials : 2);
    }
    return [...g.task_indexes].sort((a, b) => share.get(a) - share.get(b) || a - b);
  }
  /** A cell of the task grid: 'all', 'some' or 'none' of the trials resolved, or 'unrun'; `miss` is the unresolved share. */
  function cellState(t) {
    if (!t) return { state: 'unrun', miss: 0 };
    const [, trials, resolved] = t;
    return { state: resolved === trials ? 'all' : resolved === 0 ? 'none' : 'some', miss: (trials - resolved) / trials };
  }

  // ================================================================ DOM layer

  function init(DATA) {
    const SVGNS = 'http://www.w3.org/2000/svg';
    const REPO = DATA.repository;
    const blob = (path) => `${REPO}/blob/main/${path}`;
    const tree = (path) => `${REPO}/tree/main/${path}`;
    const SMALL = DATA.thresholds.small_task_count;
    const SUITES = DATA.suites;
    const PHONE = window.matchMedia('(max-width: 720px)');
    /** Narrow: tables are cards and names sit above their marks. */
    const NARROW = window.matchMedia('(max-width: 1080px)');
    const COMPACT = window.matchMedia('(max-width: 1200px)');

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
    const fill = (node, ...kids) => { node.replaceChildren(); return build(node, null, kids); };
    const px = (v) => Math.round(v * 10) / 10;

    /** The mode glyph: one circle for a single model; for a pair, a circle (the planner) linked to a smaller one (the executor). */
    function modeGlyph(mode) {
      if (mode === 'pair') {
        return s('svg', { class: 'glyph', viewBox: '0 0 26 12', width: 26, height: 12, role: 'img', 'aria-label': 'pair' },
          s('path', { class: 'g-link', d: 'M10 6h8' }), s('circle', { class: 'g-pair', cx: 6, cy: 6, r: 4.5 }), s('circle', { class: 'g-pair', cx: 21, cy: 6, r: 3 }));
      }
      return s('svg', { class: 'glyph', viewBox: '0 0 26 12', width: 26, height: 12, role: 'img', 'aria-label': 'single model' }, s('circle', { class: 'g-single', cx: 6, cy: 6, r: 4.5 }));
    }
    /** A configuration's name: models in ink, thinking levels quieter. */
    function cfgName(e, { mixed = false, tail = true } = {}) {
      const p = cfgParts(e);
      return h('span', { class: 'cfg-name' },
        p.roles.map((x, i) => [i ? ' ' : null, h('span', { class: 'r' }, x.sep ? h('span', { class: 'sep', text: `${x.sep} ` }) : null, x.model, x.level ? h('span', { class: 'lvl', text: ` ${x.level}` }) : null)]),
        tail && p.tail ? h('span', { class: 'lvl', text: ` · ${p.tail}` }) : null,
        mixed ? h('span', { class: 'harness', text: `in ${harness(e)}` }) : null);
    }
    /** The dot of an outcome: filled in its colour when the interval excludes zero, a ring when it does not. */
    const differs = (status) => status === 'fav' || status === 'unfav';
    /** A value as nodes: its bracketed interval never breaks across lines. */
    const valueNodes = (text) => { const i = text.indexOf(' ['), j = text.indexOf(']', i); return i < 0 || j < 0 ? text : [text.slice(0, i), ' ', h('span', { class: 'nw', text: text.slice(i + 1, j + 1) }), text.slice(j + 1)]; };
    /** The class of a mark: the outcome's colour for a counted comparison, grey (filled when the interval excludes zero) for the others. */
    const markClass = (status, counted = true) => (!differs(status) ? 'nd' : counted ? status : 'nc');
    const statusDot = (status, counted = true, size = 10) => (status === 'tie'
      ? s('svg', { class: 'dot', viewBox: '0 0 10 10', width: size, height: size, 'aria-hidden': 'true' }, s('path', { class: 'm-tie', d: 'M2.5 3.5H7.5M2.5 6.5H7.5' }))
      : status === 'none' ? s('svg', { class: 'dot', viewBox: '0 0 10 10', width: size, height: size, 'aria-hidden': 'true' }, s('circle', { class: 'm-one', cx: 5, cy: 5, r: 2.5 }))
      : s('svg', { class: 'dot', viewBox: '0 0 10 10', width: size, height: size, 'aria-hidden': 'true' },
        s('circle', { class: `m-${markClass(status, counted)}`, cx: 5, cy: 5, r: differs(status) ? 4.5 : 3.75 })));

    /** A legend's keys in two groups, what a mark's colour and shape say and then how it is drawn: each wraps whole. */
    const keyGroups = (outcome, drawing) => [outcome, drawing].map((ks) => ks.filter(Boolean)).filter((ks) => ks.length).map((ks) => h('span', { class: 'kg' }, ks));
    /** The key for mark size, the same in the answer and in the chart: size is keyed apart from outcome. */
    const sizeKey = () => h('span', { class: 'k' }, s('svg', { class: 'dot', viewBox: '0 0 20 12', width: 20, height: 12, 'aria-hidden': 'true' },
      s('circle', { class: 'm-size', cx: 5, cy: 6, r: 4.5 }), s('circle', { class: 'm-size', cx: 16, cy: 6, r: 2.75 })), `smaller: fewer than ${SMALL} tasks`);

    // -------------------------------------------------------------- tooltip

    const tip = $('tip');
    let tipOwner = null;
    function placeTip(x, y) {
      const r = tip.getBoundingClientRect();
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      let left = x + 14, top = y + 16;
      if (left + r.width > vw - 8) left = Math.max(8, x - r.width - 14);
      if (top + r.height > vh - 8) top = Math.max(8, y - r.height - 12);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    }
    function showTip(owner, content, x, y) {
      fill(tip, content);
      tip.hidden = false;
      tipOwner = owner;
      placeTip(x, y);
    }
    function hideTip() { tip.hidden = true; tipOwner = null; }
    /** Give a node a tooltip built on demand, on hover and on keyboard focus. */
    function withTip(node, make) {
      node.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') showTip(node, make(), ev.clientX, ev.clientY); });
      node.addEventListener('pointermove', (ev) => { if (tipOwner === node && ev.pointerType !== 'touch') placeTip(ev.clientX, ev.clientY); });
      node.addEventListener('pointerleave', () => { if (tipOwner === node) hideTip(); });
      node.addEventListener('focus', () => { const r = node.getBoundingClientRect(); showTip(node, make(), r.left + Math.min(r.width / 2, 160), r.bottom - 8); });
      node.addEventListener('blur', () => { if (tipOwner === node) hideTip(); });
      // A tap shows it and a second tap hides it. Whether it was open is read before the tap's own focus opens it.
      let wasOpen = false;
      node.addEventListener('pointerdown', () => { wasOpen = tipOwner === node; });
      node.addEventListener('click', (ev) => {
        if (wasOpen) { wasOpen = false; hideTip(); return; }
        const r = node.getBoundingClientRect();
        showTip(node, make(), ev.clientX || r.left, ev.clientY || r.bottom);
      });
      return node;
    }
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') hideTip(); });
    window.addEventListener('scroll', () => { if (!tip.hidden) hideTip(); }, { passive: true });

    // -------------------------------------------------------------- theme

    function initTheme() {
      const root = document.documentElement;
      const dark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
      $('theme-toggle').addEventListener('click', () => {
        const next = dark() ? 'light' : 'dark';
        root.dataset.theme = next;
        try { localStorage.setItem('ob-theme', next); } catch (e) { /* storage may be unavailable */ }
        $('theme-toggle').setAttribute('aria-label', `Switch to the ${next === 'dark' ? 'light' : 'dark'} theme`);
      });
      $('theme-toggle').setAttribute('aria-label', `Switch to the ${dark() ? 'light' : 'dark'} theme`);
    }

    // -------------------------------------------------------------- level cells
    // The three measures of one configuration, drawn the same way in the opening example and in every table.

    // The width of a track: wider in the opening example than in the tables, narrower on a phone.
    let trackW = 120;
    const TRACK_W = () => trackW;
    const setTrack = (w) => { trackW = PHONE.matches ? Math.min(96, window.innerWidth - 232) : NARROW.matches ? Math.max(180, Math.min(520, window.innerWidth - 420)) : COMPACT.matches ? Math.round(w * 0.68) : w; };
    /** Tick labels over a track: "0 50 100". */
    const trackTicks = (labels) => h('span', { class: 'ticks', 'aria-hidden': 'true', style: { width: `${TRACK_W()}px` } }, labels.map((t) => h('span', { text: t })));
    /** A dot on a 0-to-`max` track, with its 95% interval when there is one. */
    function track(value, ci, max, cls) {
      const W = TRACK_W(), H = 16, y = H / 2, pad = 6;
      const X = (v) => px(pad + (Math.min(Math.max(v, 0), max) / max) * (W - 2 * pad));
      return s('svg', { class: 'track', viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' },
        s('path', { class: 't-rail', d: `M${pad} ${y}H${W - pad}` }),
        [0, 0.5, 1].map((q) => s('path', { class: 't-tick', d: `M${X(q * max)} ${y - 3}V${y + 3}` })),
        ci ? s('path', { class: `t-ci ${cls}`, d: `M${X(ci[0])} ${y}H${X(ci[1])}` }) : null,
        s('circle', { class: `t-dot ${cls}`, cx: X(value), cy: y, r: 4.25 }));
    }
    function resolvedCell(e) {
      const r = e.resolved_rate_tasks;
      return h('span', { class: 'cell', 'data-label': 'Tasks resolved' },
        h('span', { class: 'num' }, h('b', { text: pct(r.value) }), h('small', { text: pctRange(r.ci95) })),
        track(r.value, r.ci95, 1, e.mode));
    }
    // Under a judge score: its number of judged sets, led by the round's name where rounds are told apart. A long
    // name leaves "sets" to the row's detail, so the column keeps its width.
    const judgeCaption = (j, rounds) => { const r = rounds?.get(j.unit); return !r ? plural(j.sets, 'set') : r.length > 3 ? `${r} · ${j.sets}` : `${r} · ${plural(j.sets, 'set')}`; };
    function judgeCell(e, rounds) {
      if (!e.judged) return h('span', { class: 'cell', 'data-label': 'Judge score' }, h('span', { class: 'num none', text: '—' }), h('span', { class: 'sr', text: 'not judged' }), h('span', { class: 'ticks', style: { width: `${TRACK_W()}px` } }));
      return h('span', { class: 'cell', 'data-label': 'Judge score' }, h('span', { class: 'num' }, h('b', { text: e.judged.mean.toFixed(2) }), h('small', { title: rounds?.has(e.judged.unit) ? `${unitShort(e.judged.unit)} · ${plural(e.judged.sets, 'set')}` : null, text: judgeCaption(e.judged, rounds) })), track(e.judged.mean, null, 10, e.mode));
    }
    /** Cost as a bar against `max`, the end of its suite's cost scale, split by who spent it; cut there when longer. */
    function costCell(e, max) {
      const segs = costSegments(e.cost_split);
      const bar = costBar(e.mean_cost_usd, max);
      const w = Math.max(2, bar.share * 100);
      return h('span', { class: 'cell', 'data-label': 'Cost per run' },
        h('span', { class: 'num' }, h('b', { text: usd(e.mean_cost_usd) })),
        h('span', { class: 'bar-rail', style: { width: `${TRACK_W() - 12}px` }, 'aria-hidden': 'true' },
          h('span', { class: `bar-fill${bar.cut ? ' cut' : ''}`, style: { width: `${w.toFixed(1)}%` } },
            (segs.length ? segs : [{ key: 'solo', share: 1 }]).map((p) => h('span', { class: `seg seg-${p.key}`, style: { 'flex-grow': String(p.share) } })))));
    }
    /** What the marks of a level table mean; the cost split only where a pair is shown. */
    const levelLegend = ({ ci, pair, scout, cut, rounds }) => [
      !ci ? null : h('span', { class: 'k' }, s('svg', { viewBox: '0 0 30 10', width: 30, height: 10, 'aria-hidden': 'true' }, s('path', { class: 't-ci single', d: 'M3 5H27' }), s('circle', { class: 't-dot single', cx: 15, cy: 5, r: 4 })), '95% interval'),
      pair ? h('span', { class: 'k' }, 'cost per run:', scout ? [h('span', { class: 'key seg-scout' }), 'scout'] : null, h('span', { class: 'key seg-planner' }), 'planner', h('span', { class: 'key seg-executor' }), 'executor') : null,
      cut ? h('span', { class: 'k' }, h('span', { class: 'key key-cut bar-fill cut' }, h('span', { class: 'seg seg-solo', style: { 'flex-grow': '1' } })), 'longer than the scale') : null,
      rounds.length ? h('span', { class: 'k', text: rounds.length > 1 ? `${rounds.join(', ')}: separate judging rounds` : `${rounds[0]}: a separate judging round` }) : null,
    ];
    const levelHead = (title, ticks) => h('span', { class: 'cell head' }, h('span', { class: 'num', text: title }), ticks ? trackTicks(ticks) : h('span', { class: 'ticks', style: { width: `${TRACK_W()}px` } }));

    // -------------------------------------------------------------- opening

    function renderOpening() {
      const T = DATA.totals;
      fill($('meta-line'), `Orchestrator-Bench v${DATA.version} · runs through ${DATA.latest_run_date}`);
      const A = answerParts(DATA);
      // The answer: a line of words, then the counts as marks. The sentences behind the marks are read out in their place.
      const mark = (st, small) => { const d = statusDot(st, true, small ? 8 : 13); if (small) d.classList.add('sm'); return d; };
      const TL = tally(DATA);
      fill($('answer'), A.lead ? h('strong', { class: 'lead', text: A.lead }) : null);
      fill($('tally'),
        h('p', { class: 'sr', text: A.sentences.map((sn) => sn.map((x) => (typeof x === 'string' ? x : x.b)).join('')).join(' ') }),
        h('div', { class: 'tl', 'aria-hidden': 'true' },
          h('span', { class: 'tl-h tl-lead', text: 'A pair against' }), MEASURES.map((m) => h('span', { class: 'tl-h' }, h('b', { text: m.title }), h('small', { text: m.what }))),
          TL.map((r) => [
            h('span', { class: 'tl-role' }, h('span', { class: 'tl-pre', text: 'A pair against ' }), `its ${r.role}`),
            r.cells.map((c) => h('span', { class: 'tl-cell', 'data-label': MEASURES.find((m) => m.key === c.key).title },
              c.n ? h('span', { class: 'tl-marks' }, c.marks.map((st, i) => [i && c.small[i] && !c.small[i - 1] ? h('span', { class: 'tl-gap' }) : null, mark(st, c.small[i])])) : null,
              h('span', { class: 'tl-said' }, !c.n ? MEASURES.find((m) => m.key === c.key).none : c.said.length ? c.said.map((x, i) => [i ? ' · ' : null, h('b', { text: String(x.k) }), ` of ${c.n} ${x.w}`]) : `none of ${c.n} differ`))),
          ])),
        h('p', { class: 'legend tl-legend', 'aria-hidden': 'true' },
          keyGroups([
            h('span', { class: 'k' }, statusDot('fav'), 'favours the pair'), h('span', { class: 'k' }, statusDot('unfav'), 'against the pair'), h('span', { class: 'k' }, statusDot('nd'), 'not distinguishable'),
            TL.some((r) => r.cells.some((c) => c.tie)) ? h('span', { class: 'k' }, statusDot('tie'), 'identical on every task') : null,
          ], [TL.some((r) => r.cells.some((c) => c.small.some(Boolean))) ? sizeKey() : null])));
      fill($('answer-note'), A.note, ' ', h('a', { href: '#known-limitations', text: 'Limitations' }));

      // The worked example: the levels of one pair and of each of its models alone, and under each single model the
      // pair's difference from it with the mark the answer and the chart use.
      const ex = exemplar(DATA);
      $('exhibit').hidden = !ex;
      if (ex) {
        const cp = ex.cmp.planner, ce = ex.cmp.executor;
        const level = { resolved: (d) => pct(d), judged: (d) => d.toFixed(2), cost: (d) => usd(d) };
        const of = (c, key) => (key === 'resolved' ? c.resolved_rate : key === 'judged' ? c.judged?.[0] : c.cost_usd);
        const cellOf = (c, side, m) => {
          const d = of(c, m.key), e = side === 'baseline' ? effect(m.key, c) : null;
          return h('td', { 'data-label': m.key === 'cost' ? 'Cost per task' : m.title },
            h('b', { class: 'ex-num', text: d ? level[m.key](d[side]) : '—' }),
            e ? h('span', { class: 'ex-diff' }, statusDot(e.status), h('span', {}, 'pair ', diffText(m, e))) : null,
            side === 'pair' && m.key === 'cost' ? h('span', { class: 'ex-diff', text: costSegments(ex.pair.cost_split).map((x) => x.word).join(' · ') }) : null);
        };
        // The difference in the units of the level above it: points, score, dollars.
        const diffText = (m, e) => [`${m.fmt(e.v)}${m.key === 'resolved' ? ' pts' : ''}`, e.lo != null ? [' ', h('span', { class: 'nw', text: bracket(e.lo, e.hi, m.fmt) })] : null];
        const row = (role, e, c, side) => h('tr', { class: e.mode },
          h('th', { scope: 'row' }, h('span', { class: 'cfg' }, modeGlyph(e.mode), h('span', {}, h('b', { class: 'role', text: role }), cfgName(e)))),
          MEASURES.map((m) => cellOf(c, side, m)));
        fill($('exhibit-cap'), 'The largest suite: ', h('a', { href: `#suite-${ex.x.id}`, text: shortName(ex.x) }), `, ${plural(ex.pair.tasks, 'task')}`);
        fill($('exhibit-body'), h('table', { class: 'ex' },
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, h('span', { class: 'sr', text: 'Configuration' })),
            MEASURES.map((m) => h('th', { scope: 'col', text: m.key === 'cost' ? 'Cost per task' : m.title })))),
          h('tbody', {}, row('Pair', ex.pair, cp, 'pair'), row('Its planner alone', ex.planner, cp, 'baseline'), row('Its executor alone', ex.executor, ce, 'baseline'))));
      }

      fill($('stats'), [[T.counted_runs, 'runs'], [T.distinct_configurations, 'configurations'], [T.suites - T.posthoc_subsets, 'suites'], T.posthoc_subsets ? [T.posthoc_subsets, T.posthoc_subsets === 1 ? 'post-hoc subset' : 'post-hoc subsets'] : null, [T.tasks, 'tasks'], [T.judgements, 'blind judgements']]
        .filter(Boolean).map(([n, label], i) => [i ? ' · ' : null, h('span', { class: 'nw', text: `${n.toLocaleString('en')} ${label}` })]));
      $('gh-link').href = REPO;
      $('repo-link').href = REPO;
      $('licence-link').href = blob('LICENSE');
      $('cite-link').href = blob('CITATION.cff');
      fill($('generated'), `Generated by ${DATA.generated_by} from the records. No request leaves this page.`);
    }

    // -------------------------------------------------------------- forest

    const state = { role: ROLES[0], scope: 'counted', measure: 'resolved', suite: SUITES[0].id, partial: false, open: new Set() };

    const segmented = (label, options, value, onpick) => h('div', { class: 'seg-ctl', role: 'group', 'aria-label': label },
      options.map(([v, text]) => h('button', { type: 'button', class: v === value ? 'on' : '', 'aria-pressed': String(v === value), dataset: { fk: `${label}:${v}` }, onclick: () => onpick(v), text })));
    /** Re-render and put keyboard focus back on the control that had it. */
    function rerender(fn) {
      const fk = document.activeElement?.dataset?.fk;
      fn();
      if (fk) document.querySelector(`[data-fk="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true });
    }

    function renderForestControls() {
      const n = (role, scope) => forestRows(DATA, { role, scope }).length;
      // The checkbox counts what it adds to the baseline shown.
      const all = n(state.role, 'all'), counted = n(state.role, 'counted');
      const any = ROLES.some((r) => n(r, 'all') > n(r, 'counted'));
      fill($('forest-controls'),
        h('div', { class: 'ctl' }, h('span', { class: 'label', text: 'Pair compared with' }),
          segmented('Pair compared with', ROLES.map((r) => [r, `its ${r} · ${n(r, state.scope)}`]), state.role, (v) => rerender(() => { state.role = v; renderForestAll(); }))),
        PHONE.matches ? h('div', { class: 'ctl' }, h('span', { class: 'label', text: 'Measure' }),
          segmented('Measure', MEASURES.map((m) => [m.key, m.title]), state.measure, (v) => rerender(() => { state.measure = v; renderForestAll(); }))) : null,
        any ? h('label', { class: 'check' },
          h('input', { type: 'checkbox', checked: state.scope === 'all', dataset: { fk: 'scope' }, onchange: (ev) => rerender(() => { state.scope = ev.target.checked ? 'all' : 'counted'; renderForestAll(); }) }),
          `Also show ${all - counted} not counted`) : null);
    }

    function renderForestAll() { renderForestControls(); renderForest(); renderForestTable(); }

    function renderForest() {
      const host = $('forest');
      const groups = forestGroups(DATA, state);
      const rows = groups.flatMap((g) => g.rows);
      fill($('cmp-sub'), `Each row is one pair against its ${state.role}, on the tasks both ran.`);
      if (!rows.length) { fill(host, h('p', { class: 'empty', text: 'No comparison matches.' })); fill($('forest-legend')); return; }

      const W = host.clientWidth || 960;
      const phone = PHONE.matches;
      const panels = phone ? MEASURES.filter((m) => m.key === state.measure) : MEASURES;
      const stacked = NARROW.matches;
      const labelW = stacked ? 0 : Math.round(Math.min(340, Math.max(270, W * 0.3)));
      const gap = phone ? 0 : 20;
      const pw = Math.floor((W - labelW) / panels.length) - gap;
      const pad = 26, ROW = 34, ARROW = 15;
      const lines = (sc) => s('svg', { class: 'f-lines', viewBox: `0 0 ${pw} 10`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
        sc.ticks.map((t) => s('path', { class: t === sc.zero ? 'f-zero' : 'f-grid', d: `M${px(sc.x(t))} 0V10` })));
      // Fitted to the counted comparisons with this baseline: showing the uncounted ones moves no mark.
      const scales = forestScales(forestRows(DATA, { role: state.role, scope: 'counted' }), pw, pad, SMALL);
      // Dollars per task differ tenfold between suites, so each suite has its own cost scale, printed on its heading row.
      const scaleOf = (m, list) => (m.perSuite ? suiteScale(m.key, list, pw, pad) : scales[m.key]);
      let anyCut = false, anyTie = false, anyGrey = false, anyOne = false, anySmall = false;
      const drawn = new Set();

      /** One cell of a panel: its gridlines, and a mark when the row has a value there. */
      const cell = (m, sc, e, height, { ticks = false, counted = true, small = false } = {}) => {
        const svg = s('svg', { class: 'f-cell', viewBox: `0 0 ${pw} ${height}`, width: pw, height, 'aria-hidden': 'true' });
        const box = h('span', { class: 'f-c', style: { width: `${pw}px` } }, ticks ? null : lines(sc), svg);
        if (ticks) for (const t of labelledTicks(sc, m.gap)) svg.append(s('text', { class: 'f-tick', x: px(sc.x(t)), y: height - 5, 'text-anchor': 'middle' }, m.tick(t)));
        if (!e) return box;
        const g = markGeom(e, sc), y = height / 2;
        if (e.status === 'tie') {
          // Identical on every common task: there is no spread to draw, so an equals sign stands on the reference line.
          anyTie = true;
          svg.append(s('rect', { class: 'f-tie-bg', x: px(g.zero) - 8, y: y - 6, width: 16, height: 12 }), s('path', { class: 'f-tie', d: `M${px(g.zero) - 5} ${y - 2.5}h10M${px(g.zero) - 5} ${y + 2.5}h10` }));
          return box;
        }
        const cls = markClass(e.status, counted);
        // As in the answer: a comparison on fewer than `SMALL` tasks wears a smaller mark and a thinner interval.
        if (small && e.status !== 'none') anySmall = true;
        const thin = small ? ' sm' : '';
        if (cls === 'nc') anyGrey = true;
        else if (e.status !== 'none') drawn.add(cls);
        if (g.ci && g.ci[1] > g.ci[0]) {
          // A cut interval runs on past the axis to its arrow. Every arrow sits at one distance from the axis, far
          // enough to stand clear of a mark at the very edge.
          svg.append(s('path', { class: `f-ci m-${cls}${thin}`, d: `M${px(g.ci[0] - (g.cutL ? ARROW - 7 : 0))} ${y}H${px(g.ci[1] + (g.cutR ? ARROW - 7 : 0))}` }));
          if (g.cutL) { anyCut = true; svg.append(s('path', { class: `f-arrow m-${cls}`, d: `M${px(g.ci[0] - ARROW)} ${y}l7 -4.5v9z` })); }
          if (g.cutR) { anyCut = true; svg.append(s('path', { class: `f-arrow m-${cls}`, d: `M${px(g.ci[1] + ARROW)} ${y}l-7 -4.5v9z` })); }
        }
        if (g.off) {
          // The estimate lies beyond the axis: its value is written at the edge it left by.
          anyCut = true;
          // With no interval to carry one, or an interval that lies wholly past the edge, the arrow is drawn here.
          const bare = !g.ci || g.ci[1] <= g.ci[0];
          if (bare) svg.append(s('path', { class: `f-arrow m-${cls}`, d: g.off === 'l' ? `M${px(g.x - ARROW)} ${y}l7 -4.5v9z` : `M${px(g.x + ARROW)} ${y}l-7 -4.5v9z` }));
          // Above the interval's line where there is one; with none, on the arrow's own line, just inside it.
          svg.append(s('text', { class: 'f-off', x: g.off === 'l' ? px(g.x) + (bare ? 0 : 12) : px(g.x) - (bare ? 0 : 12), y: bare ? y : y - 7, ...(bare ? { 'dominant-baseline': 'central' } : {}), 'text-anchor': g.off === 'l' ? 'start' : 'end' }, m.fmt(e.v)));
        } else {
          // One common task gives an estimate and no interval: a small point, not the ring of "not distinguishable".
          if (e.status === 'none') { anyOne = true; svg.append(s('circle', { class: 'm-one', cx: px(g.x), cy: y, r: 2.25 })); }
          else svg.append(s('circle', { class: `f-dot m-${cls}${thin}`, cx: px(g.x), cy: y, r: small ? (cls === 'nd' ? 3.25 : 4) : cls === 'nd' ? 4.25 : 5 }));
        }
        return box;
      };
      const noneCell = (m, sc, height) => h('span', { class: 'f-c', style: { width: `${pw}px`, 'min-height': `${height}px` } }, lines(sc), h('span', { class: 'f-none-t', text: m.none }));
      const blank = (height) => h('span', { class: 'f-c', style: { width: `${pw}px`, 'min-height': `${height}px` } });
      const cols = { 'grid-template-columns': `${stacked ? '' : `${labelW}px `}${panels.map(() => `${pw}px`).join(' ')}`, 'column-gap': `${gap}px` };

      const head = h('div', { class: 'f-head', style: cols },
        stacked ? null : h('div', { class: 'f-label' }),
        panels.map((m) => h('div', { class: 'f-ph' },
          h('div', { class: 'f-title', text: m.title }), h('div', { class: 'f-unit', text: m.unit }),
          h('div', { class: 'f-dir' }, h('span', { text: `← ${m.dir[0]}` }), h('span', { text: `${m.dir[1]} →` })),
          // Stacked, every group carries its own ticks; so does a measure scaled per suite, at any width.
          m.perSuite ? h('span', { class: 'f-c f-own', style: { width: `${pw}px`, 'min-height': `${stacked ? 23 : 20}px` }, text: 'one scale per group' })
            : stacked ? (panels.some((o) => o.perSuite) ? blank(23) : null) : cell(m, scales[m.key], null, 20, { ticks: true }))));

      const body = groups.map(({ x, g, title, rows: list }) => {
        const mixed = mixedHarness(list.map((r) => r.pair));
        const sc = new Map(panels.map((m) => [m, scaleOf(m, list)]));
        return [
          h('div', { class: 'f-group', style: cols },
            h('div', { class: 'f-label' }, h('b', { text: title }), h('span', { class: 'muted', text: ` · ${plural(g.tasks, 'task')}` })),
            // Stacked, the axis is far above: each group repeats its ticks.
            panels.map((m) => (stacked ? cell(m, sc.get(m), null, 18, { ticks: true }) : m.perSuite ? cell(m, sc.get(m), null, 30, { ticks: true }) : cell(m, sc.get(m), null, 30)))),
          list.map((r) => {
            const tags = caveats(r.c, g.tasks);
            const sub = [cfgParts(r.pair).tail, mixed ? `in ${harness(r.pair)}` : '', ...tags.map((t) => t.tag)].filter(Boolean);
            const effects = MEASURES.map((m) => effect(m.key, r.c));
            const aria = `${cfgText(r.pair)} against ${baseText(r.x, r.base)} alone, ${title}, ${plural(r.c.common_tasks, 'common task')}: `
              + forestTipRows(r).map((t) => `${t.title} ${t.value}${t.word ? `, ${t.word}` : ''}`).join('; ');
            const row = h('div', { class: 'f-row', style: cols, tabindex: '0', role: 'group', 'aria-label': aria },
              h('div', { class: 'f-label' }, cfgName(r.pair, { tail: false }), sub.length ? h('span', { class: 'f-sub', text: sub.join(' · ') }) : null),
              panels.map((m) => { const e = effects[MEASURES.indexOf(m)]; return e ? cell(m, sc.get(m), e, ROW, { counted: isCounted(r.c), small: evidence(m.key, r.c) < SMALL }) : noneCell(m, sc.get(m), ROW); }));
            return withTip(row, () => forestTip(r, title, tags));
          }),
        ];
      });

      const foot = stacked ? null : h('div', { class: 'f-foot', style: cols }, h('div', { class: 'f-label' }), panels.map((m) => (m.perSuite ? blank(22) : cell(m, scales[m.key], null, 22, { ticks: true }))));
      fill(host, h('div', { class: `forest${stacked ? ' stacked' : ''}` }, head, body, foot));

      const k = (status, text, counted = true) => h('span', { class: 'k' }, statusDot(status, counted), text);
      fill($('forest-legend'), keyGroups([
        drawn.has('fav') ? k('fav', 'favours the pair') : null, drawn.has('unfav') ? k('unfav', 'against the pair') : null, drawn.has('nd') ? k('nd', 'not distinguishable') : null,
        anyTie ? k('tie', 'identical on every task') : null,
        anyGrey ? k('fav', 'differs, not counted', false) : null,
      ], [
        anySmall ? sizeKey() : null,
        anyOne ? k('none', 'one task, no interval') : null,
        anyCut ? h('span', { class: 'k' }, s('svg', { class: 'dot', viewBox: '0 0 14 10', width: 14, height: 10, 'aria-hidden': 'true' }, s('path', { class: 'f-ci m-nd', d: 'M5 5H14' }), s('path', { class: 'f-arrow m-nd', d: 'M0 5l7 -4.5v9z' })), 'continues past the axis') : null,
      ]));
    }

    function forestTip(r, title, tags) {
      return [
        h('div', { class: 'tip-h' }, cfgText(r.pair)),
        h('div', { class: 'tip-s' }, `against ${baseText(r.x, r.base)} alone · ${title} · ${plural(r.c.common_tasks, 'common task')}`),
        h('table', { class: 'tip-t' }, forestTipRows(r).map((t) => h('tr', {},
          h('th', { scope: 'row' }, t.status ? statusDot(t.status, isCounted(r.c)) : null, t.title),
          h('td', {}, h('b', {}, valueNodes(t.value)), t.levels ? h('small', { text: t.levels }) : null)))),
        tags.length ? h('div', { class: 'tip-s', text: cap(tags.map((t) => t.text).join('; ')) }) : null,
      ];
    }

    function renderForestTable() {
      const rows = forestGroups(DATA, state).flatMap((g) => g.rows.map((r) => ({ ...r, g, title: g.title })));
      const val = (m, r) => {
        const e = effect(m.key, r.c);
        if (!e) return h('td', { class: 'muted', text: m.none });
        return h('td', {}, h('span', { class: 'v' }, statusDot(e.status, isCounted(r.c)), h('span', {}, valueNodes(effectText(m, e)))), h('small', { text: `${STATUS_WORD[e.status]}${differs(e.status) && !isCounted(r.c) ? ', not counted' : ''}` }));
      };
      fill($('forest-table'), h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, ['Suite', 'Pair', 'Single model', 'Tasks', ...MEASURES.map((m) => `${m.title}, ${m.unit}`)].map((t) => h('th', { scope: 'col', text: t })))),
        h('tbody', {}, rows.map((r) => h('tr', {},
          h('td', { text: r.title }), h('th', { scope: 'row', text: labelText(r.pair, true) }),
          h('td', {}, `${cap(r.c.baseline_role)}: ${baseText(r.x, r.base)}`, r.c.posthoc ? h('span', { class: 'tag', text: 'post-hoc' }) : null),
          h('td', { class: 'n', text: String(r.c.common_tasks) }),
          MEASURES.map((m) => val(m, r)))))));

      const missing = SUITES.flatMap((x) => x.comparisons.filter((c) => !c.baseline && c.baseline_role === state.role && (state.scope === 'all' || c.pair_ranked)).map((c) => ({ x, c, pair: x.entries.find((e) => e.entry === c.pair) })));
      $('forest-missing').hidden = !missing.length;
      fill($('forest-missing-sum'), `${plural(missing.length, 'pair')} with no run of ${missing.length === 1 ? 'its' : 'their'} ${state.role}`);
      fill($('forest-missing-list'), missing.map(({ x, c, pair }) => h('li', {}, h('b', { text: shortName(x) }), ` · ${pair ? cfgText(pair) : c.pair} · needs ${c.wanted}`)));
    }

    // -------------------------------------------------------------- suites

    const suiteById = (id) => SUITES.find((x) => x.id === id);
    const suiteFromHash = () => { const m = /^#suite-(.+)$/.exec(location.hash); return m && suiteById(decodeURIComponent(m[1])) ? decodeURIComponent(m[1]) : null; };

    function renderSuiteBar() {
      fill($('suite-bar'), SUITES.map((x) => h('button', {
        type: 'button', role: 'tab', id: `tab-${x.id}`, class: x.id === state.suite ? 'on' : '', 'aria-selected': String(x.id === state.suite), 'aria-controls': 'suite-panel',
        tabindex: x.id === state.suite ? '0' : '-1', dataset: { fk: `suite:${x.id}` },
        onclick: () => setSuite(x.id),
        onkeydown: (ev) => {
          const i = SUITES.indexOf(x);
          const to = ev.key === 'ArrowRight' ? SUITES[(i + 1) % SUITES.length] : ev.key === 'ArrowLeft' ? SUITES[(i - 1 + SUITES.length) % SUITES.length] : null;
          if (to) { ev.preventDefault(); setSuite(to.id); }
        },
      }, h('span', { class: 'tab-name' }, shortName(x), isPosthocSuite(x) ? h('span', { class: 'tag', text: 'post-hoc' }) : null),
      h('span', { class: 'tab-sub', text: plural(x.tasks_in_suite, 'task') }))));
      $('suite-panel').setAttribute('aria-labelledby', `tab-${state.suite}`);
    }
    function setSuite(id, { hash = true } = {}) {
      if (!suiteById(id)) return;
      rerender(() => { state.suite = id; state.open.clear(); renderSuite(); });
      const bar = $('suite-bar'), on = bar.querySelector('.on');
      if (on) bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2 });
      // Picked from the pinned bar, far down a long suite: the new suite starts at its top.
      const top = $('suite-panel').getBoundingClientRect().top, under = bar.getBoundingClientRect().bottom;
      if (top < under - 1) window.scrollBy(0, top - under);
      if (hash) history.replaceState(null, '', `#suite-${id}`);
      $('suite-live').textContent = `${shortName(suiteById(id))} shown`;
    }

    const FLAG_LABEL = {
      trials: `fewer than ${DATA.thresholds.min_trials_per_task} trials per task`, 'unequal-trials': 'unequal trials per task', tasks: `fewer than ${SMALL} tasks`,
      dirty: 'uncommitted harness changes', 'no-commit': 'no harness commit recorded', price: 'a price assumed', judged: `no judge scores, or fewer than ${DATA.thresholds.few_judged_sets} judged sets`,
      mismatch: 'model or level differs from the definition', inferred: 'a field inferred, not recorded', posthoc: 'tasks chosen from earlier results',
    };
    const flagLabel = (code) => FLAG_LABEL[code] ?? code;
    /** A row's own note, in words: the share of runs on uncommitted changes rather than "dirty 53%". */
    const noteText = (f) => (f.code === 'dirty' ? f.short.replace(/^dirty (.+)$/, 'uncommitted changes in $1 of runs') : f.code === 'inferred' ? 'a field inferred' : f.short);

    function renderSuiteHead(x) {
      const src = x.task_source;
      const sa = x.set_aside;
      const aside = [
        [sa.infrastructure_failures, 'infrastructure failure'], [sa.void_runs, 'void run'], [sa.reruns_after_attempt, 'rerun after an attempt', 'reruns after an attempt'],
        [sa.superseded_version_runs, 'run of a superseded version', 'runs of a superseded version'], [sa.regrade_rows, 'regrade row'],
      ].filter(([n]) => n).map(([n, one, many]) => plural(n, one, many));
      const partial = x.task_sets.reduce((n, g) => n + (x.entries.some((e) => e.task_set === g.id && e.ranked) ? otherRows(x, g).length : 0), 0);
      fill($('suite-head'),
        h('div', { class: 'suite-title' },
          h('h3', { text: x.title }),
          h('p', { class: 'muted' }, [x.title.includes(plural(x.tasks_in_suite, 'task')) ? null : plural(x.tasks_in_suite, 'task'), plural(x.counted_runs, 'counted run'), plural(x.entries.length, 'configuration')].filter(Boolean).join(' · '))),
        isPosthocSuite(x) ? h('p', { class: 'callout' }, h('b', { text: 'Post-hoc subset. ' }), `${cap(x.selection)}. Rates describe these tasks, not ${shortName(suiteById(x.posthoc_subset_of))}.`) : null,
        h('div', { class: 'suite-tools' },
          partial ? h('label', { class: 'check' },
            h('input', { type: 'checkbox', checked: state.partial, dataset: { fk: 'partial' }, onchange: (ev) => rerender(() => { state.partial = ev.target.checked; renderSuite(); }) }),
            `Show ${plural(partial, 'configuration')} that ran part of the suite`) : null,
          h('details', { class: 'more inline' }, h('summary', { text: 'About this suite' }),
            h('dl', { class: 'about' },
              h('dt', { text: 'Tasks' }), h('dd', { text: [src.benchmark, src.subset, src.version ? `version ${src.version.slice(0, 7)}` : src.version_note].filter(Boolean).map(plain).join(' · ') }),
              h('dt', { text: 'Grading' }), h('dd', { text: plain(x.grading) }),
              h('dt', { text: 'Ranking' }), h('dd', { text: plain(x.rank_rule) }),
              aside.length ? [h('dt', { text: 'Set aside' }), h('dd', { text: `${aside.join(', ')}. Not counted.` })] : null,
              h('dt', { text: 'Records' }), h('dd', {}, h('a', { href: blob(x.records), text: x.records }))))));
    }

    /** One table: a header that names each column once, with the scale of its track, and a row per configuration. */
    function levelTable(x, rows, { lead, caption, max, rounds, judge = true }) {
      const same = sharedResolved(rows);
      const span = String(4 + (judge ? 1 : 0) + (same ? 0 : 1));
      // A table with a measure fewer gives that room to the tracks it has, not to a gap after the names.
      setTrack(judge && !same ? 100 : 140);
      const hn = harnessNotes(rows);
      const shared = sharedFlags(rows);
      const sets = new Map((x.task_sets.find((g) => g.id === rows[0]?.task_set)?.partial_task_sets ?? []).map((p) => [p.label, p]));
      let lastSet = null;
      const oneSet = new Set(rows.map((e) => e.partial_task_set)).size === 1;
      const said = shared.filter((code) => !STATED_FLAGS.has(code) && !(code === 'posthoc' && isPosthocSuite(x)));
      const headed = (label) => lead === 'set' && sets.size > 0 && !(oneSet && !sets.get(label)?.posthoc);
      // A round with a long name is said once, on the heading of a set whose judged rows all come from it.
      const headRound = new Map();
      for (const label of new Set(rows.map((e) => e.partial_task_set))) {
        const names = new Set(rows.filter((e) => e.partial_task_set === label && e.judged).map((e) => rounds?.get(e.judged.unit)));
        const [name] = names;
        if (headed(label) && names.size === 1 && name?.length > 3) headRound.set(label, name);
      }
      const body = rows.flatMap((e) => {
        const out = [];
        if (e.partial_task_set !== lastSet && headed(e.partial_task_set)) {
          lastSet = e.partial_task_set;
          const p = sets.get(lastSet);
          const [short] = p ? plain(p.description).split('; post-hoc') : [''];
          out.push(h('tr', { class: 'set-row' }, h('th', { colspan: span, scope: 'colgroup' }, h('b', { text: `Set ${lastSet}` }), short ? ` · ${short}` : null, headRound.has(lastSet) ? ` · judging round ${headRound.get(lastSet)}` : null,
            p?.posthoc ? withTip(h('span', { class: 'tag', tabindex: '0', text: 'post-hoc' }), () => [h('div', { class: 'tip-s', text: cap(plain(p.description)) })]) : null)));
        }
        const open = state.open.has(e.entry);
        const notes = [cfgParts(e).tail, hn.of(e)].filter(Boolean).map((t) => h('span', { text: t }))
          .concat(rowFlags(e, shared).filter((f) => !(lead === 'set' && f.code === 'posthoc')).map((f) => h('span', { title: f.text, text: noteText(f) })));
        const id = `detail-${e.entry}`;
        const toggle = () => rerender(() => { if (open) state.open.delete(e.entry); else state.open.add(e.entry); renderSuite(); });
        out.push(h('tr', { class: `row ${e.mode}${open ? ' open' : ''}`, onclick: (ev) => { if (!ev.target.closest('a, button')) toggle(); } },
          h('th', { scope: 'row', class: 'c-cfg' }, h('span', { class: 'cfg' }, modeGlyph(e.mode), h('span', {}, cfgName(e, { tail: false }),
            notes.length ? h('span', { class: 'notes' }, notes) : null))),
          same ? null : h('td', {}, resolvedCell(e)), judge ? h('td', {}, judgeCell(e, headRound.has(e.partial_task_set) ? null : rounds)) : null, h('td', {}, costCell(e, max)),
          h('td', { class: 'c-runs' }, h('b', { text: String(e.runs) }), h('small', { text: `${e.trials_per_task.min === e.trials_per_task.max ? e.trials_per_task.min : `${e.trials_per_task.min}–${e.trials_per_task.max}`} per task` })),
          h('td', { class: 'c-more' },
            h('button', { type: 'button', class: 'expander', 'aria-expanded': String(open), 'aria-controls': id, 'aria-label': `${cfgText(e)}: ${open ? 'hide' : 'show'} the detail`, dataset: { fk: `row:${e.entry}` }, onclick: toggle },
              s('svg', { viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': 'true' }, s('path', { d: 'M3 4.5l3 3 3-3' }))))));
        if (open) out.push(h('tr', { class: 'detail-row', id }, h('td', { colspan: span }, detail(x, e))));
        return out;
      });
      return h('div', { class: 'tbl' },
        h('div', { class: 'tbl-head' }, h('h4', { text: caption }),
          h('p', { class: 'muted tbl-scale', 'aria-hidden': 'true', text: `Scales: ${[same ? null : '0–100%', judge ? '0–10' : null, `$0–${usd(max)}`].filter(Boolean).join(' · ')}` }),
          same ? h('p', { class: 'muted tbl-same' }, 'Each resolved ', h('b', { text: same.value }), ' of tasks, ', h('span', { class: 'nw', text: `95% interval ${same.range}` })) : null,
          said.length || hn.common ? h('p', { class: 'muted' },
            said.length ? `Every row: ${said.map(flagLabel).join(' · ')}. ` : null,
            hn.common ? `Run in ${hn.common} unless noted.` : null) : null),
        h('div', { class: 'table-scroll' }, h('table', { class: 'levels lb' },
          h('thead', {}, h('tr', {},
            h('th', { scope: 'col', class: 'c-cfg', text: 'Configuration' }),
            same ? null : h('th', { scope: 'col' }, levelHead('Tasks resolved', ['0', '50', '100%'])),
            judge ? h('th', { scope: 'col' }, levelHead('Judge score', ['0', '5', '10'])) : null,
            h('th', { scope: 'col' }, levelHead('Cost per run', ['$0', usd(max)])),
            h('th', { scope: 'col', class: 'c-runs', text: 'Runs' }),
            h('th', { scope: 'col', class: 'c-more' }, h('span', { class: 'sr', text: 'Detail' })))),
          h('tbody', {}, body))));
    }

    /** What a row opens to: the figures behind its cells, its notes, and its comparisons with each model alone. */
    function detail(x, e) {
      const r = e.resolved_rate_tasks, rr = e.resolved_rate_runs;
      const segs = costSegments(e.cost_split);
      const dl = (title, pairs) => h('div', { class: 'd-block' }, h('h5', { text: title }), h('dl', {}, pairs.filter(Boolean).map(([k, v]) => [h('dt', { text: k }), h('dd', {}, v)])));
      const cmps = x.comparisons.filter((c) => c.pair === e.entry && c.baseline).map((c) => ({ x, c, pair: e, base: x.entries.find((b) => b.entry === c.baseline) }));
      return h('div', { class: 'detail' },
        dl('Tasks resolved', [
          ['Average over tasks', valueNodes(`${pct(r.value)} [${pctRange(r.ci95)}]`)],
          pct(rr.value) !== pct(r.value) || pctRange(rr.ci95) !== pctRange(r.ci95) ? ['Share of runs', valueNodes(`${pct(rr.value)} [${pctRange(rr.ci95)}]`)] : null,
          ['Resolved runs', `${e.resolved_runs} of ${e.runs}`],
          ['Tasks', e.coverage],
          e.score != null ? ['Mean test score', e.score.toFixed(3)] : null,
          e.wall_clock_s?.median != null ? ['Wall clock, median', minutes(e.wall_clock_s.median)] : null,
        ]),
        dl('Cost, at list prices', [
          ['Mean per run', usd(e.mean_cost_usd)],
          e.median_cost_usd != null ? ['Median per run', usd(e.median_cost_usd)] : null,
          e.total_cost_usd != null ? ['Total', usd(e.total_cost_usd)] : null,
          segs.length > 1 ? ['Spent by', segs.map((p) => p.word).join(' · ')] : null,
        ]),
        dl('Judge score', e.judged_units.length ? e.judged_units.map((u) => [unitShort(u.unit), `${u.mean.toFixed(2)} over ${plural(u.sets, 'set')} · judges ${u.judges.join(', ')}`]) : [['Not judged', '']]),
        dl('Run', [
          ['Models', [e.planner, e.executor, e.scout].filter(Boolean).map((m) => `${m.model}${m.thinking ? ` ${m.thinking}` : ''}`).join(' → ')],
          ['Harness', e.scaffold_display],
          ['Date', e.date],
          ['Entry', h('a', { href: tree(e.path), text: 'in the repository' })],
        ]),
        e.flags.length ? h('div', { class: 'd-block wide' }, h('h5', { text: 'Notes' }), h('ul', { class: 'plain' }, e.flags.map((f) => h('li', { text: cap(f.text) })))) : null,
        cmps.length ? h('div', { class: 'd-block wide' }, h('h5', { text: 'Against each model alone' }),
          h('table', { class: 'data' },
            h('thead', {}, h('tr', {}, ['', ...MEASURES.map((m) => m.title)].map((t) => h('th', { scope: 'col', text: t })))),
            h('tbody', {}, cmps.map((cm) => h('tr', {},
              h('th', { scope: 'row' }, `${cap(cm.c.baseline_role)}: ${baseText(cm.x, cm.base)}`, h('small', { text: plural(cm.c.common_tasks, 'common task') })),
              forestTipRows(cm).map((t) => h('td', { 'data-label': t.title }, h('span', { class: 'v' }, t.status ? statusDot(t.status, isCounted(cm.c)) : null, h('span', {}, valueNodes(t.value))), h('small', { text: t.levels })))))))) : null);
    }

    function renderSuiteTables(x) {
      const posthoc = isPosthocSuite(x);
      const shows = (g) => { const main = mainRows(x, g), rest = otherRows(x, g); return [main, rest.length && (state.partial || posthoc || !main.some((e) => e.ranked)) ? rest : []]; };
      const shown = x.task_sets.flatMap((g) => shows(g).flat());
      // A suite no judge scored has no judge column.
      const judge = shown.some((e) => e.judged);
      setTrack(100);
      // One cost scale per task set, fitted to its first table: a bar of a given length is the same dollars in both
      // tables, and showing the configurations on fewer tasks changes no bar above them.
      const scaleOf = (g) => costScaleMax(shows(g)[0]);
      // The tables of a task set sit under one legend with their tracks in line: their judging rounds are told apart together.
      const roundsOf = (g) => roundLabels(shows(g).flat(), shows(g)[0]);
      const legend = h('p', { class: 'legend lv-legend' }, levelLegend({
        // The interval is drawn on the Tasks resolved track: keyed only where a table shows that column.
        ci: x.task_sets.some((g) => shows(g).some((rows) => rows.length && !sharedResolved(rows))),
        pair: shown.some((e) => e.mode === 'pair'),
        scout: shown.some((e) => costSegments(e.cost_split).some((p) => p.key === 'scout')),
        cut: x.task_sets.some((g) => shows(g)[1].some((e) => costBar(e.mean_cost_usd, scaleOf(g)).cut)),
        rounds: [...new Set(x.task_sets.flatMap((g) => [...roundsOf(g).values()]))].sort(),
      }));
      fill($('suite-tables'), x.task_sets.map((g) => {
        const [main, rest] = shows(g);
        const ranked = main.some((e) => e.ranked);
        const name = g.title ? `${g.title}: ` : '';
        const set = !ranked && rest.length && main[0]?.partial_task_set ? ` (set ${main[0].partial_task_set})` : '';
        const max = scaleOf(g), rounds = roundsOf(g);
        const blocks = [levelTable(x, main, {
          judge, max, rounds, lead: ranked ? 'rank' : 'set',
          caption: ranked ? `${name}${plural(main.length, 'configuration')} ran all ${plural(g.tasks, 'task')}` : `${name}${plural(main.length, 'configuration')} on the same ${plural(main[0]?.tasks ?? g.tasks, 'task')}${set}`,
        })];
        if (rest.length) blocks.push(levelTable(x, rest, { judge, max, rounds, lead: 'set', caption: `${name}${plural(rest.length, 'configuration')} on fewer tasks` }));
        return blocks;
      }));
      if (legend.childElementCount) $('suite-tables').prepend(legend);
    }

    // -------------------------------------------------------------- task grid

    function renderGrid(x) {
      const host = $('suite-grid');
      const W = $('suite-panel').clientWidth || 960;
      const phone = NARROW.matches;
      const figures = x.task_sets.map((g) => {
        const main = mainRows(x, g);
        const rows = [...main, ...(state.partial || !main.some((e) => e.ranked) ? otherRows(x, g) : [])];
        if (!rows.length) return null;
        const order = taskOrder(g, main);
        const hn = harnessNotes(rows);
        const title = g.title ? `${g.title}, task by task` : 'Task by task';
        if (rows.every((e) => e.per_task.length === order.length && e.per_task.every((t) => t[2] === t[1]))) {
          return h('p', { class: 'grid-none' }, h('b', { text: title }), ` · every configuration resolved every task in every trial.`);
        }
        const labelW = phone ? 132 : Math.round(Math.min(order.length > 12 ? 330 : 440, Math.max(220, W * 0.3)));
        const tailW = 52;
        // Narrow: the label sits above its squares, which wrap onto lines of equal length so that no square is left alone.
        const fit = Math.max(1, Math.floor((W - tailW) / 12));
        const perLine = phone ? Math.ceil(order.length / Math.ceil(order.length / fit)) : order.length;
        const cw = phone ? Math.min(22, Math.floor((W - tailW) / perLine)) : Math.max(12, Math.min(22, Math.floor((W - labelW - tailW) / order.length)));
        const cellsW = perLine * cw;
        const size = cw - 3;
        const tipFor = (e, k, t) => () => {
          const task = x.tasks[k];
          return [h('div', { class: 'tip-h', text: task.label }), task.owner ? h('div', { class: 'tip-s', text: task.owner }) : null,
            h('div', { class: 'tip-s', text: cfgText(e) }),
            h('div', { text: t ? `${t[2]} of ${plural(t[1], 'trial')} resolved` : 'not run' })];
        };
        const cellOf = (e, k) => {
          const t = e.per_task.find((p) => p[0] === k);
          const c = cellState(t);
          const svg = s('svg', { class: `g-cell ${c.state}`, viewBox: `0 0 ${cw} ${cw}`, width: cw, height: cw, tabindex: '-1', role: 'img',
            'aria-label': `${x.tasks[k].label}: ${t ? `${t[2]} of ${t[1]} resolved` : 'not run'}` },
          c.state === 'unrun' ? s('circle', { class: 'g-unrun', cx: cw / 2, cy: cw / 2, r: 1 })
            : c.state === 'none' ? s('rect', { class: 'g-miss', x: 1.5, y: 1.5, width: size, height: size, rx: 2 })
              : [s('rect', { class: 'g-ok', x: 1.5, y: 1.5, width: size, height: size, rx: 2 }),
                // Resolved in some trials: half the square, cut on the diagonal.
                c.state === 'some' ? s('path', { class: 'g-miss', d: `M1.5 ${1.5 + size}L${1.5 + size} 1.5V${1.5 + size}z` }) : null]);
          return withTip(svg, tipFor(e, k, t));
        };
        const seen = new Set(rows.flatMap((e) => order.map((k) => cellState(e.per_task.find((p) => p[0] === k)).state)));
        const repeats = seen.has('some');
        return h('figure', { class: 'fig grid-fig' },
          h('figcaption', { class: 'fig-head' },
            h('span', { class: 'fig-title' }, title, h('span', { class: 'fig-sub', text: ` · ${plural(order.length, 'task')}, hardest first` })),
            h('span', { class: 'legend' },
              seen.has('all') ? h('span', { class: 'k' }, s('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, s('rect', { class: 'g-ok', x: 1.5, y: 1.5, width: 11, height: 11, rx: 2 })), repeats ? 'resolved in every trial' : 'resolved') : null,
              repeats ? h('span', { class: 'k' }, s('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, s('rect', { class: 'g-ok', x: 1.5, y: 1.5, width: 11, height: 11, rx: 2 }), s('path', { class: 'g-miss', d: 'M1.5 12.5L12.5 1.5V12.5z' })), 'in some') : null,
              seen.has('none') ? h('span', { class: 'k' }, s('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, s('rect', { class: 'g-miss', x: 1.5, y: 1.5, width: 11, height: 11, rx: 2 })), repeats ? 'in none' : 'not resolved') : null,
              seen.has('unrun') ? h('span', { class: 'k' }, s('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, s('circle', { class: 'g-unrun', cx: 7, cy: 7, r: 1 })), 'not run') : null)),
          h('div', { class: 'table-scroll' },
            h('div', { class: 'grid', role: 'table', 'aria-label': `${shortName(x)}: outcome of each task for each configuration`, style: { 'grid-template-columns': `${phone ? '' : `${labelW}px `}${cellsW}px ${tailW}px` } },
              rows.map((e, i) => [
                i && i === main.length ? h('div', { class: 'g-gap' }) : null,
                h('div', { class: `g-label ${e.mode}`, role: 'rowheader' }, modeGlyph(e.mode),
                  h('span', { class: 'g-name' }, cfgName(e, { tail: false }), h('span', { class: 'g-sub', text: [cfgParts(e).tail, hn.of(e)].filter(Boolean).join(' · ') }))),
                h('div', { class: 'g-cells', role: 'row' }, order.map((k) => cellOf(e, k))),
                h('div', { class: 'g-tail', text: pct(e.resolved_rate_tasks.value) }),
              ]))));
      });
      fill(host, figures);
    }

    function renderSuite() {
      const x = suiteById(state.suite);
      renderSuiteBar();
      renderSuiteHead(x);
      renderSuiteTables(x);
      renderGrid(x);
    }

    // -------------------------------------------------------------- method

    function renderMethod() {
      const L = DATA.limitations, b = DATA.bootstrap;
      const item = (title, body, attrs = {}) => h('details', { class: 'm-item', ...attrs }, h('summary', {}, h('span', { text: title })), h('div', { class: 'm-body' }, body));
      const seen = new Map();
      for (const x of SUITES) for (const e of x.entries) for (const f of e.flags) if (!seen.has(f.code) && !STATED_FLAGS.has(f.code)) seen.set(f.code, noteText(f).replace(/\d+%/, 'N%').replace(/^\d+ runs/, 'N runs'));
      const links = [
        ['docs/leaderboard.md', 'The leaderboard as Markdown, with every comparison'],
        ['analysis/README.md', 'Statistics, defined'],
        ['records/SELECTION.md', 'Which runs count'],
        [L.source, 'Limitations, in full'],
      ];
      fill($('method-list'),
        item('Limitations', h('dl', { class: 'limits' }, L.known.map((k) => [h('dt', { text: plain(k.title) }), h('dd', { text: plain(k.text) })])), { id: 'known-limitations' }),
        item('How to read the results', h('ul', { class: 'plain' }, L.how_to_read.map((t) => h('li', { text: plain(t) })))),
        item('Statistics', h('ul', { class: 'plain' },
          h('li', { text: 'Every run is one attempt (pass@1). Repeats are trials, never best-of-k.' }),
          h('li', { text: 'Tasks resolved: the mean over tasks of each task’s resolved share.' }),
          h('li', { text: `95% intervals: a bootstrap over tasks (${b.resamples.toLocaleString('en')} resamples), or Wilson when every task has one run or all runs agree.` }),
          h('li', { text: 'Pair against single: the mean per-task difference on the tasks both ran, with a paired bootstrap; for a judge score, over the sets both were judged in. Only an exact single-model match is compared.' }),
          h('li', { text: 'Cost of a configuration: the mean over its runs. Cost in a comparison: the mean over tasks, each task counted once. Unequal trial counts make the two differ.' }),
          h('li', { text: 'With very few tasks a bootstrap interval is too narrow: over three tasks it excludes zero whenever all three differ in the same direction.' }),
          h('li', { text: 'Judge scores (0–10, model judges) do not compare across judging rounds.' }))),
        item('Row notes', h('dl', { class: 'limits' }, [...seen].map(([code, short]) => [h('dt', { text: short }), h('dd', { text: cap(flagLabel(code)) })]))),
        item('Records set aside', h('ul', { class: 'plain' }, DATA.excluded.map((x) => h('li', { text: `${x.records}: ${plural(x.rows, 'row')}, ${plural(x.tasks, 'task')}. ${plain(x.reason)}` })))),
        item('Sources', h('ul', { class: 'plain' }, links.map(([path, text]) => h('li', {}, h('a', { href: blob(path), text }))))));
    }
    /** A link to #known-limitations opens that item. */
    function openTarget() {
      const el = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      if (el instanceof HTMLDetailsElement) el.open = true;
    }

    // -------------------------------------------------------------- start

    initTheme();
    renderOpening();
    const initial = suiteFromHash();
    if (initial) state.suite = initial;
    renderForestAll();
    renderSuite();
    renderMethod();
    openTarget();
    if (initial) requestAnimationFrame(() => $('suites').scrollIntoView());
    window.addEventListener('hashchange', () => {
      const id = suiteFromHash();
      if (id) { setSuite(id, { hash: false }); requestAnimationFrame(() => $('suites').scrollIntoView()); }
      openTarget();
    });
    // Print everything: what is closed on screen is opened for paper.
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
        if (w === lastWidth) return;
        lastWidth = w;
        hideTip();
        renderOpening();
        renderForestAll();
        renderSuite();
      }, 150);
    });
  }

  return {
    plural, neg, pct, pctRange, signed, usd, usdSigned, times, bracket, plain,
    modelName, cfgParts, cfgText, harness, mixedHarness, harnessNotes, labelText, baseText, isPosthocSuite, shortName, unitShort, roundLabels,
    isTie, statusOf, STATUS_WORD, headline, answerParts, answerText, exemplar,
    niceStep, symScale, MEASURES, ROLES, effect, forestGroups, forestRows, tally, forestScales, suiteScale, labelledTicks, isCounted, markGeom, effectText, forestTipRows, caveats,
    evidence, sharedResolved, sharedFlags, rowFlags, mainRows, otherRows, costScaleMax, costBar, costSegments, taskOrder, cellState,
    init,
  };
})();

if (typeof document !== 'undefined' && document.getElementById('data')) {
  OBPage.init(JSON.parse(document.getElementById('data').textContent));
}
