// The results page's script, analysis/site/page.js, keeps its arithmetic in a
// pure layer (names, the answer sentences, scales, forest geometry, table and
// task-grid helpers) that never touches the DOM. These tests load the script in
// node:vm, where there is no document and so nothing is drawn, and check that
// layer against the page's data: every coordinate the forest computes is finite
// for every selection the controls allow, every count the answer states is the
// data's, and every tooltip row is plain text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_SOURCES, siteData } from '../lib/site.mjs';

const data = JSON.parse(JSON.stringify(siteData()));
const source = readFileSync(join(BENCH_ROOT, SITE_SOURCES.js), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context, { filename: SITE_SOURCES.js });
const P = context.OBPage;

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const allFinite = (values, what) => {
  for (const v of values) assert.ok(finite(v), `${what}: ${v} is not a finite number`);
};
// Words that claim more than an interval can: the page never uses them.
const OVERCLAIM = /\b(wins?|beats?|better|worse|clearly|significant(ly)?|outperforms)\b/i;
const SELECTIONS = P.ROLES.flatMap((role) => ['counted', 'all'].map((scope) => ({ role, scope })));

test('the script loads without a document and exposes its pure layer', () => {
  assert.equal(typeof P, 'object');
  for (const name of ['modelName', 'cfgText', 'harnessNotes', 'answerParts', 'answerText', 'exemplar', 'symScale', 'suiteScale', 'effect', 'forestGroups',
    'forestScales', 'labelledTicks', 'isCounted', 'tally', 'markGeom', 'forestTipRows', 'caveats', 'sharedFlags', 'rowFlags', 'mainRows', 'otherRows', 'sharedResolved', 'costScaleMax', 'costBar', 'costSegments', 'taskOrder', 'cellState', 'init']) {
    assert.equal(typeof P[name], 'function', name);
  }
});

test('a model id is shown as a short name, and an id of another shape as it is', () => {
  assert.equal(P.modelName('claude-opus-5-5'), 'Opus 5.5');
  assert.equal(P.modelName('claude-sonnet-5-5'), 'Sonnet 5.5');
  assert.equal(P.modelName('gpt-6.2-sol'), 'GPT-6.2 Sol');
  assert.equal(P.modelName('gpt-6-luna'), 'GPT-6 Luna');
  assert.equal(P.modelName('gemini-4-neon'), 'Gemini 4 Neon');
  assert.equal(P.modelName('gemini-flash-worker-agy'), 'gemini-flash-worker-agy');
  // Every configuration has a non-empty line of text; a pair names both of its models.
  for (const x of data.suites) {
    for (const e of x.entries) {
      const text = P.cfgText(e);
      assert.ok(text.length > 0, e.entry);
      assert.equal(text.includes('→'), e.mode === 'pair' && Boolean(e.executor), `${e.entry}: ${text}`);
    }
  }
});

test('the answer states the counts in data.summary and nothing stronger', () => {
  const A = P.answerParts(data);
  const text = P.answerText(A);
  const pl = data.summary.planner_alone, ex = data.summary.executor_alone;
  // The title asks what a pair buys, which no one line answers: the answer is the counts alone.
  assert.equal('lead' in A, false);
  const expected = [
    `resolved more tasks in ${pl.resolved.higher} of ${pl.comparisons} comparisons`,
    `judges preferred the single model in ${pl.judged.single_preferred} of ${pl.judged.comparisons}`,
    `it cost more in ${pl.cost.higher_excluding_zero} of ${pl.comparisons}`,
    `resolved more in ${ex.resolved.higher} of ${ex.comparisons}`,
    `judges preferred the pair in ${ex.judged.pair_preferred} of ${ex.judged.comparisons}`,
    `it cost more in ${ex.cost.higher_excluding_zero} of ${ex.comparisons}`,
  ];
  for (const phrase of expected) assert.ok(text.includes(phrase), `${phrase} — in: ${text}`);
  assert.ok(A.note.includes(`One mark per comparison: ${data.summary.comparisons} in `), A.note);
  // A counted comparison whose single-model side ran part of its suite is owned up to, by number.
  const partial = data.summary.posthoc_or_partial_baseline;
  assert.equal(A.note.includes('against a single model that ran part of its suite'), partial > 0, A.note);
  if (partial) assert.ok(A.note.includes(`, ${partial} of them against`), A.note);
  assert.doesNotMatch(`${text} ${A.note}`, OVERCLAIM);
  assert.ok(text.split(/\s+/).length <= 100, 'the answer stays short');
  // Every count is set in bold as "k of n", and nothing else is.
  for (const sentence of A.sentences) for (const seg of sentence) if (typeof seg !== 'string') assert.match(seg.b, /^\d+ of \d+$/);
});

test('the counts the answer states are the outcomes the forest draws', () => {
  const count = (role, key, status) => P.forestRows(data, { role, scope: 'counted' }).filter(({ c }) => P.effect(key, c)?.status === status).length;
  const n = (role, key) => P.forestRows(data, { role, scope: 'counted' }).filter(({ c }) => P.effect(key, c)).length;
  for (const [role, sm] of [['planner alone', data.summary.planner_alone], ['executor alone', data.summary.executor_alone]]) {
    assert.equal(P.forestRows(data, { role, scope: 'counted' }).length, sm.comparisons, role);
    assert.equal(count(role, 'resolved', 'fav'), sm.resolved.higher, `${role}: resolved higher`);
    assert.equal(count(role, 'resolved', 'unfav'), sm.resolved.lower, `${role}: resolved lower`);
    assert.equal(count(role, 'resolved', 'tie'), sm.resolved.identical_on_every_task, `${role}: identical`);
    assert.equal(n(role, 'judged'), sm.judged.comparisons, `${role}: judged comparisons`);
    assert.equal(count(role, 'judged', 'fav'), sm.judged.pair_preferred, `${role}: pair preferred`);
    assert.equal(count(role, 'judged', 'unfav'), sm.judged.single_preferred, `${role}: single preferred`);
    // A pair that costs more is against the pair; one that costs less favours it.
    assert.equal(count(role, 'cost', 'unfav'), sm.cost.higher_excluding_zero, `${role}: cost higher`);
    assert.equal(count(role, 'cost', 'fav'), sm.cost.lower_excluding_zero, `${role}: cost lower`);
  }
  const counted = P.ROLES.reduce((a, role) => a + P.forestRows(data, { role, scope: 'counted' }).length, 0);
  const all = P.ROLES.reduce((a, role) => a + P.forestRows(data, { role, scope: 'all' }).length, 0);
  assert.equal(counted, data.summary.comparisons);
  assert.equal(all, data.suites.flatMap((x) => x.comparisons).filter((c) => c.baseline).length);
});

test('the answer as marks has one mark per counted comparison, in the order of each axis', () => {
  const T = [...P.tally(data)].filter((r) => !r.study);
  assert.deepEqual(T.map((r) => r.role), [...P.ROLES]);
  for (const r of T) {
    const sm = data.summary[r.role.replace(' ', '_')];
    assert.equal(r.comparisons, sm.comparisons, r.role);
    const [resolved, judged, cost] = r.cells;
    assert.equal(resolved.marks.length, sm.comparisons);
    assert.equal(judged.marks.length, sm.judged.comparisons);
    assert.equal(cost.marks.length, sm.comparisons);
    assert.deepEqual([resolved.fav, resolved.unfav], [sm.resolved.higher, sm.resolved.lower]);
    assert.deepEqual([judged.fav, judged.unfav], [sm.judged.pair_preferred, sm.judged.single_preferred]);
    assert.deepEqual([cost.fav, cost.unfav], [sm.cost.lower_excluding_zero, sm.cost.higher_excluding_zero]);
    // A comparison on fewer tasks than the data's threshold wears a smaller mark, and within one outcome the larger come first.
    const rows = [...P.forestRows(data, { role: r.role, scope: 'counted' })];
    for (const c of r.cells) assert.equal(c.small.length, c.marks.length);
    assert.equal([...resolved.small].filter(Boolean).length, rows.filter(({ c }) => c.common_tasks < data.thresholds.small_task_count).length, r.role);
    // A judge preference's mark is sized by what was judged: the tasks both sides were judged on.
    assert.equal([...judged.small].filter(Boolean).length, rows.filter(({ c }) => c.judged?.[0] && P.evidence('judged', c) < data.thresholds.small_task_count).length, r.role);
    for (const { c } of rows) {
      assert.equal(P.evidence('resolved', c), c.common_tasks);
      if (c.judged?.[0]) assert.equal(P.evidence('judged', c), c.judged[0].tasks);
    }
    // The larger comparisons form one cluster and the smaller follow: no large mark comes after a small one.
    for (const c of r.cells) {
      for (let i = 1; i < c.marks.length; i++) assert.ok(!(c.small[i - 1] && !c.small[i]), `${r.role} ${c.key}: larger suites first`);
    }
    // A comparison identical on every task wears the chart's own mark for it.
    assert.equal(resolved.tie, sm.resolved.identical_on_every_task);
    assert.equal([...resolved.marks].filter((m) => m === 'tie').length, sm.resolved.identical_on_every_task);
    for (const c of r.cells) {
      // Left to right as on the chart below: pair lower or cheaper first.
      const order = c.key === 'cost' ? ['fav', 'nd', 'tie', 'unfav'] : ['unfav', 'nd', 'tie', 'fav'];
      // Within each cluster, that is.
      const ranks = [...c.marks].map((m) => order.indexOf(m));
      assert.ok(ranks.every((v, i) => v >= 0 && (i === 0 || c.small[i - 1] !== c.small[i] || ranks[i - 1] <= v)), `${r.role} ${c.key}: ${[...c.marks].join(' ')}`);
      // The words under the marks name only directions that occur, with their counts.
      const said = [...c.said].map((x) => `${x.k} ${x.w}`).join(', ');
      assert.equal(c.said.length, (c.fav ? 1 : 0) + (c.unfav ? 1 : 0), said);
      assert.doesNotMatch(said, OVERCLAIM);
    }
  }
});

test('the prompt study is one more row of the answer, marked as such and counted nowhere else', () => {
  const S = data.prompt_study;
  assert.ok(S.comparisons.length > 0 && S.exploratory === true);
  assert.match(S.report, /^docs\/reports\/.+\.md$/);
  const T = [...P.tally(data)];
  const row = T.at(-1);
  assert.equal(T.filter((r) => r.study).length, 1);
  assert.equal(row.study.report, S.report);
  assert.equal(row.role, 'planner alone');
  assert.equal(row.comparisons, S.comparisons.length);
  // Each mark is the outcome the same rule gives a leaderboard comparison.
  for (const cell of row.cells) {
    const statuses = S.comparisons.map((c) => P.effect(cell.key, c)?.status).filter(Boolean);
    assert.equal(cell.n, statuses.length, cell.key);
    assert.deepEqual([cell.fav, cell.unfav, cell.tie], ['fav', 'unfav', 'tie'].map((k) => statuses.filter((x) => x === k).length), cell.key);
  }
  for (const c of S.comparisons) {
    assert.equal(c.baseline_role, 'planner alone');
    allFinite([c.common_tasks, c.resolved_rate.diff, ...c.resolved_rate.ci95, c.cost_usd.diff, ...c.cost_usd.ci95], c.pair);
    for (const u of c.judged) { allFinite([u.tasks, u.preference.pair, ...u.preference.ci95], c.pair); assert.ok(u.tasks <= c.common_tasks); }
  }
  // The sentence read out in place of the marks states the row's counts, and the note says the row is exploratory.
  const A = P.answerParts(data);
  const [resolved, judged, cost] = row.cells;
  const said = P.answerText(A);
  assert.ok(said.includes(`With a planner that reads less, against its planner alone, it resolved more in ${resolved.fav} of ${resolved.n}`), said);
  assert.ok(said.includes(`judges preferred the single model in ${judged.unfav} of ${judged.n}`), said);
  assert.ok(said.includes(`it cost less in ${cost.fav} of ${cost.n}.`), said);
  assert.ok(A.note.includes(`${S.comparisons.length} exploratory ones in the last row`), A.note);
  // Exploratory comparisons are in no suite: the summary, the chart and the tables do not hold them.
  assert.equal(data.summary.comparisons, P.headline(data).length);
  assert.equal(data.suites.flatMap((x) => x.comparisons).some((c) => S.comparisons.some((k) => k.pair === c.pair)), false);
  // Without a study the answer has the two baselines only.
  const bare = { ...data, prompt_study: undefined };
  assert.deepEqual([...P.tally(bare)].map((r) => r.role), [...P.ROLES]);
  assert.equal(P.studyRow(bare), null);
  assert.equal(P.answerParts(bare).sentences.length, 2);
  assert.equal(P.answerParts(bare).note.includes('exploratory'), false);
});

test('the opening example is a ranked pair of the largest suite with both of its single models', () => {
  const ex = P.exemplar(data);
  assert.ok(ex, 'the data has an example');
  const largest = Math.max(...data.suites.filter((x) => !P.isPosthocSuite(x)).map((x) => x.tasks_in_suite));
  assert.equal(ex.x.tasks_in_suite, largest);
  assert.equal(ex.pair.mode, 'pair');
  for (const e of [ex.pair, ex.planner, ex.executor]) assert.equal(e.ranked, true, e.entry);
  assert.equal(ex.planner.mode, 'single');
  assert.equal(ex.executor.mode, 'single');
  assert.equal(ex.planner.planner.model, ex.pair.planner.model);
  assert.equal(ex.executor.planner.model, ex.pair.executor.model);
  // No data, no example: the page hides the figure instead of drawing an empty one.
  assert.equal(P.exemplar({ suites: [] }), null);
});

test('a zero-width, empty or infinite domain still gives a finite scale', () => {
  for (const half of [0, -3, NaN, Infinity, 7.3, 100]) {
    const sc = P.symScale(half, 240, 16);
    allFinite([...sc.ticks, ...sc.domain, ...sc.ticks.map(sc.x)], `symScale(${half})`);
    assert.ok(sc.domain[1] > sc.domain[0]);
    assert.equal(sc.x(0), 120, 'zero sits in the middle');
  }
  // Ticks are whole multiples of the step: no 0.30000000000000004 reaches a label.
  for (const half of [0.1, 0.2, 0.5, 1, 2, 5, 30]) {
    const sc = P.symScale(half, 240, 16);
    assert.ok(sc.ticks.includes(0));
    for (const tk of sc.ticks) assert.equal(tk, Number(tk.toPrecision(12)), `symScale(${half}): tick ${tk}`);
    assert.deepEqual([...sc.ticks].map((tk) => -tk).reverse().map((v) => v + 0), [...sc.ticks].map((v) => v + 0), 'ticks mirror about zero');
  }
  // Tick labels never sit closer than the gap asked for, at any panel width; the reference is always labelled.
  for (const w of [96, 150, 240, 420]) {
    for (const [sc, gap] of [[P.symScale(40, w, 16), 30], [P.symScale(100, w, 16), 30], [P.symScale(0.2, w, 20), 46], [P.symScale(5, w, 20), 46]]) {
      const labels = [...P.labelledTicks(sc, gap)];
      assert.ok(labels.includes(sc.zero), `the reference ${sc.zero} is labelled`);
      assert.ok(labels.every((t) => sc.ticks.includes(t)));
      for (let i = 1; i < labels.length; i++) assert.ok(sc.x(labels[i]) - sc.x(labels[i - 1]) >= gap, `${w}px: ${labels[i - 1]} and ${labels[i]} collide`);
    }
  }
  // No rows at all, as Math.min(...[]) and Math.max(...[]) give them.
  const empty = P.forestScales([], 240, 16);
  for (const sc of Object.values(empty)) allFinite([...sc.ticks.map(sc.x), ...sc.domain], 'empty forest');
});

test('every mark the forest draws lies on its axis, for every baseline and scope', () => {
  const W = 240, PAD = 16;
  for (const sel of SELECTIONS) {
    const rows = P.forestRows(data, sel);
    const scales = P.forestScales(rows, W, PAD, data.thresholds.small_task_count);
    for (const r of rows) {
      for (const m of P.MEASURES) {
        const e = P.effect(m.key, r.c);
        if (!e) continue;
        const g = P.markGeom(e, scales[m.key]);
        const what = `${sel.role}/${sel.scope} ${r.c.pair} ${m.key}`;
        allFinite([g.x, g.zero, ...(g.ci ?? [])], what);
        for (const v of [g.x, ...(g.ci ?? [])]) assert.ok(v >= PAD - 1e-9 && v <= W - PAD + 1e-9, `${what}: ${v} is off the axis`);
        if (g.ci) assert.ok(g.ci[0] <= g.ci[1], what);
        // An estimate drawn as a dot is on the axis; one beyond it is written as a number at the edge.
        const [a, b] = scales[m.key].domain;
        assert.equal(g.off !== null, e.v < a || e.v > b, what);
      }
    }
  }
});

test('the axes are fitted to the larger suites, so a suite of a few tasks cannot flatten them', () => {
  // As the page fits them: once per baseline, to its counted comparisons.
  const small = data.thresholds.small_task_count;
  for (const role of P.ROLES) {
    const rows = [...P.forestRows(data, { role, scope: 'counted' })];
    const big = rows.filter(({ c }) => c.common_tasks >= small);
    if (!big.length) continue;
    const half = P.forestScales(rows, 240, 16, small).resolved.domain[1];
    const reach = Math.max(...big.flatMap(({ c }) => { const e = P.effect('resolved', c); return [e.v, e.lo, e.hi].filter((v) => v != null).map(Math.abs); }));
    assert.ok(half >= reach, `${role}: every larger suite fits`);
    assert.ok(half <= Math.max(10, reach * 2.5), `${role}: the axis is no wider than the larger suites need (±${half} for ${reach.toFixed(1)})`);
  }
});

test('only comparisons the answer counts are drawn in colour', () => {
  for (const sel of SELECTIONS) {
    for (const { c } of P.forestRows(data, sel)) {
      assert.equal(P.isCounted(c), Boolean(c.baseline && c.pair_ranked));
      if (sel.scope === 'counted') assert.equal(P.isCounted(c), true);
    }
  }
  const all = [...P.ROLES].flatMap((role) => [...P.forestRows(data, { role, scope: 'all' })]);
  assert.equal(all.filter(({ c }) => P.isCounted(c)).length, data.summary.comparisons);
});

test('cost is the dollar difference per task with the interval the records hold for it', () => {
  const cost = P.MEASURES.find((m) => m.key === 'cost');
  let seen = 0;
  for (const sel of SELECTIONS) {
    for (const { c } of P.forestRows(data, sel)) {
      const e = P.effect('cost', c);
      if (!e) continue;
      seen++;
      assert.equal(e.v, c.cost_usd.diff);
      assert.deepEqual([e.lo, e.hi], c.cost_usd.ci95 ? [...c.cost_usd.ci95] : [null, null]);
      assert.equal(e.status === 'fav' || e.status === 'unfav', Boolean(c.cost_usd.excludes_zero), `${c.pair} vs ${c.baseline}`);
      // The pair's outcome on cost is never favourable when it costs more.
      if (e.status === 'fav') assert.ok(e.v < 0);
      if (e.status === 'unfav') assert.ok(e.v > 0);
      const text = P.effectText(cost, e);
      assert.ok(text.startsWith(P.usdSigned(c.cost_usd.diff)), text);
      if (c.cost_usd.ci95) assert.ok(text.includes(`[${P.usdSigned(c.cost_usd.ci95[0])}, ${P.usdSigned(c.cost_usd.ci95[1])}]`), text);
    }
  }
  assert.ok(seen > 0);
  assert.equal(P.usdSigned(0), '$0.000');
});

test('judge preference is the share the records hold, on an axis from 0% to 100% around no preference', () => {
  const m = P.MEASURES.find((x) => x.key === 'judged');
  let seen = 0;
  for (const sel of SELECTIONS) {
    const rows = P.forestRows(data, sel);
    const sc = P.forestScales(rows, 240, 16, data.thresholds.small_task_count).judged;
    assert.deepEqual([...sc.ticks].map(m.tick), ['0%', '25%', '50%', '75%', '100%']);
    for (const { c } of rows) {
      const e = P.effect('judged', c);
      assert.equal(e === null, !c.judged[0]);
      if (!e) continue;
      seen++;
      const p = c.judged[0].preference;
      assert.equal(e.status === 'fav' || e.status === 'unfav', p.excludes_half);
      if (e.status === 'fav') assert.ok(p.pair > 0.5);
      if (e.status === 'unfav') assert.ok(p.pair < 0.5);
      assert.ok(P.effectText(m, e).startsWith(`${(100 * p.pair).toFixed(0)}% [`), P.effectText(m, e));
      const g = P.markGeom(e, sc);
      assert.ok(!g.off && !g.cutL && !g.cutR, `${c.pair}: drawn whole`);
    }
  }
  assert.ok(seen > 0);
});

test('a comparison identical on every task keeps an interval around zero', () => {
  const ties = SELECTIONS.flatMap((sel) => [...P.forestRows(data, sel)]).filter(({ c }) => c.resolved_rate.identical_on_every_task && c.resolved_rate.ci95);
  assert.ok(ties.length > 0);
  for (const { c } of ties) {
    const e = P.effect('resolved', c);
    assert.equal(e.status, 'tie');
    assert.ok(e.v === 0 && e.lo < 0 && e.hi > 0, c.pair);
  }
});

test('cost has one dollar scale per suite, fitted to its counted comparisons', () => {
  assert.equal(P.MEASURES.filter((m) => m.perSuite).map((m) => m.key).join(), 'cost');
  const W = 240, PAD = 20;
  for (const role of P.ROLES) {
    const shown = new Map(P.forestGroups(data, { role, scope: 'all' }).map((g) => [g.title, g.rows]));
    for (const g of P.forestGroups(data, { role, scope: 'counted' })) {
      const sc = P.suiteScale('cost', g.rows, W, PAD);
      allFinite([...sc.ticks.map(sc.x), ...sc.domain], `${role} ${g.title}`);
      // A scale that changes from suite to suite has only the gridlines it labels: its two ends and zero.
      assert.deepEqual([...sc.ticks], [sc.domain[0], 0, sc.domain[1]], `${role} ${g.title}`);
      assert.deepEqual([...P.labelledTicks(sc, 46)], [...sc.ticks], `${role} ${g.title}: each is labelled`);
      // Every counted interval of the suite is drawn whole.
      for (const { c } of g.rows) {
        const m = P.markGeom(P.effect('cost', c), sc);
        assert.equal(m.off, null, `${role} ${g.title}: ${c.pair}`);
        assert.ok(!m.cutL && !m.cutR, `${role} ${g.title}: ${c.pair} keeps its interval`);
      }
      // Showing the comparisons that are not counted moves no mark.
      assert.deepEqual([...P.suiteScale('cost', shown.get(g.title), W, PAD).domain], [...sc.domain], `${role} ${g.title}`);
    }
    // A suite with no counted comparison is fitted to the ones it has.
    for (const [title, rows] of shown) allFinite(P.suiteScale('cost', rows, W, PAD).domain, `${role} ${title}`);
  }
  allFinite(P.suiteScale('cost', [], W, PAD).domain, 'no rows');
});

test('forest groups follow the page order, one per task set, and lose no comparison', () => {
  for (const sel of SELECTIONS) {
    const groups = P.forestGroups(data, sel);
    const titles = groups.map((g) => g.title);
    assert.equal(new Set(titles).size, titles.length, `group titles are unique: ${titles.join(', ')}`);
    for (const g of groups) {
      assert.ok(g.rows.length > 0);
      for (const r of g.rows) {
        assert.equal(r.pair.task_set, g.g.id);
        assert.equal(r.c.baseline_role, sel.role);
        assert.ok(r.base, `${r.c.pair} has its baseline row`);
        if (sel.scope === 'counted') assert.equal(r.c.pair_ranked, true);
      }
    }
  }
});

test('the forest tooltip has one plain row per measure, for every comparison', () => {
  for (const r of P.forestRows(data, { role: 'planner alone', scope: 'all' }).concat(P.forestRows(data, { role: 'executor alone', scope: 'all' }))) {
    const rows = P.forestTipRows(r);
    assert.deepEqual([...rows].map((t) => t.title), [...P.MEASURES].map((m) => m.title));
    for (const t of rows) {
      for (const k of ['title', 'value', 'levels', 'word']) assert.equal(typeof t[k], 'string', k);
      assert.doesNotMatch(`${t.value} ${t.levels} ${t.word}`, /<|NaN|undefined|null/);
      assert.doesNotMatch(t.word, OVERCLAIM);
      if (t.status) assert.equal(t.word, P.STATUS_WORD[t.status]);
    }
  }
});

test('a comparison on fewer tasks than its suite, or on tasks chosen afterwards, says so', () => {
  const full = { common_tasks: 51, pair_coverage: '51/51', baseline_coverage: '51/51', posthoc: false };
  assert.deepEqual([...P.caveats(full, 51)].map((t) => t.tag), []);
  assert.deepEqual([...P.caveats({ ...full, common_tasks: 6, pair_coverage: '6/51' }, 51)].map((t) => t.tag), ['6 tasks']);
  assert.deepEqual([...P.caveats({ ...full, posthoc: true }, 51)].map((t) => t.tag), ['post-hoc']);
});

test('a list names a harness only where its rows differ, and states the common one once', () => {
  const row = (scaffold) => ({ scaffold });
  assert.equal(P.harnessNotes([row('pi'), row('pi')]).common, null);
  assert.equal(P.harnessNotes([row('pi'), row('pi')]).of(row('pi')), '');
  const two = P.harnessNotes([row('pi'), row('t3-skill')]);
  assert.equal(two.common, null);
  assert.equal(two.of(row('pi')), 'in Pi');
  assert.equal(two.of(row('t3-skill')), 'in Claude Code + skill');
  const many = P.harnessNotes([row('pi'), row('pi'), row('pi'), row('antigravity')]);
  assert.equal(many.common, 'Pi');
  assert.equal(many.of(row('pi')), '');
  assert.equal(many.of(row('antigravity')), 'in Antigravity');
});

test('tables lead with the rows that ran every task and never repeat a note every row shares', () => {
  for (const x of data.suites) {
    for (const g of x.task_sets) {
      const main = P.mainRows(x, g), rest = P.otherRows(x, g);
      const all = x.entries.filter((e) => e.task_set === g.id);
      assert.equal(main.length + rest.length, all.length, `${x.id}/${g.id}: every row is in one table`);
      assert.ok(main.length > 0, `${x.id}/${g.id} has a leading table`);
      if (all.some((e) => e.ranked)) {
        assert.ok(main.every((e) => e.ranked) && rest.every((e) => !e.ranked), `${x.id}/${g.id}: ranked rows lead`);
      }
      const shared = P.sharedFlags(main);
      for (const e of main) {
        for (const f of P.rowFlags(e, shared)) {
          assert.ok(!shared.includes(f.code), `${e.entry}: ${f.code} is said once for the table`);
          assert.ok(!['trials', 'tasks', 'judged'].includes(f.code), `${e.entry}: ${f.code} is stated by a column`);
        }
      }
    }
  }
  assert.deepEqual([...P.sharedFlags([{ flags: [{ code: 'dirty' }] }])], [], 'one row shares nothing');
});

test('a tasks-resolved figure every row of a table shares is stated once', () => {
  let shared = 0;
  for (const x of data.suites) {
    for (const g of x.task_sets) {
      for (const rows of [P.mainRows(x, g), P.otherRows(x, g)]) {
        const texts = new Set(rows.map((e) => `${P.pct(e.resolved_rate_tasks.value)} ${P.pctRange(e.resolved_rate_tasks.ci95)}`));
        const same = P.sharedResolved(rows);
        assert.equal(same !== null, rows.length > 1 && texts.size === 1, `${x.id}/${g.id}`);
        if (same) { shared++; assert.equal(`${same.value} ${same.range}`, [...texts][0]); }
      }
    }
  }
  assert.ok(shared > 0, 'the data has such a table');
  const row = (value, ci95) => ({ resolved_rate_tasks: { value, ci95 } });
  assert.equal(P.sharedResolved([row(1, [0.6, 1])]), null, 'one row shares nothing');
  assert.equal(P.sharedResolved([row(1, [0.6, 1]), row(1, [0.5, 1])]), null, 'the intervals differ');
  assert.ok(P.sharedResolved([row(1, [0.6, 1]), row(1, [0.6, 1])]));
});

test('a task set has one cost scale, set by its leading table, and a longer bar is cut at its end', () => {
  for (const x of data.suites) {
    for (const g of x.task_sets) {
      const main = P.mainRows(x, g), rest = P.otherRows(x, g);
      const max = P.costScaleMax(main);
      assert.ok(max > 0, `${x.id}/${g.id}`);
      for (const e of main) { const b = P.costBar(e.mean_cost_usd, max); assert.equal(b.cut, false, e.entry); assert.ok(b.share > 0 && b.share <= 1); }
      for (const e of rest) { const b = P.costBar(e.mean_cost_usd, max); assert.equal(b.cut, e.mean_cost_usd > max, e.entry); assert.ok(b.share <= 1); }
    }
  }
  assert.deepEqual({ ...P.costBar(3, 2) }, { share: 1, cut: true });
  assert.deepEqual({ ...P.costBar(1, 0) }, { share: 0, cut: false });
  assert.equal(P.costScaleMax([]), 0);
});

test('cost-split segments are as wide as their shares, in the order the work happens', () => {
  const segs = [...P.costSegments({ executor: 1, planner: 3 })];
  assert.deepEqual(segs.map((p) => p.key), ['planner', 'executor']);
  assert.deepEqual(segs.map((p) => p.share), [0.75, 0.25]);
  assert.deepEqual(segs.map((p) => p.word), ['planner 75%', 'executor 25%']);
  assert.deepEqual([...P.costSegments(null)], []);
  for (const x of data.suites) {
    for (const e of x.entries) {
      const parts = P.costSegments(e.cost_split);
      if (parts.length) assert.ok(Math.abs(parts.reduce((a, p) => a + p.share, 0) - 1) < 1e-9, e.entry);
    }
  }
});

test('the task grid orders tasks hardest first and fills a square by its unresolved share', () => {
  assert.deepEqual({ ...P.cellState(undefined) }, { state: 'unrun', miss: 0 });
  assert.deepEqual({ ...P.cellState([0, 3, 3]) }, { state: 'all', miss: 0 });
  assert.deepEqual({ ...P.cellState([0, 3, 0]) }, { state: 'none', miss: 1 });
  assert.equal(P.cellState([0, 4, 1]).state, 'some');
  assert.equal(P.cellState([0, 4, 1]).miss, 0.75);
  for (const x of data.suites) {
    for (const g of x.task_sets) {
      const rows = P.mainRows(x, g);
      const order = P.taskOrder(g, rows);
      assert.deepEqual([...order].sort((a, b) => a - b), [...g.task_indexes].sort((a, b) => a - b), `${x.id}/${g.id}: every task once`);
      const share = (k) => {
        let trials = 0, resolved = 0;
        for (const e of rows) { const t = e.per_task.find((p) => p[0] === k); if (t) { trials += t[1]; resolved += t[2]; } }
        return trials ? resolved / trials : 2;
      };
      for (let i = 1; i < order.length; i++) assert.ok(share(order[i - 1]) <= share(order[i]), `${x.id}/${g.id}: hardest first`);
    }
  }
});

test('the page types no result and uses no word that overclaims', () => {
  const html = readFileSync(join(BENCH_ROOT, SITE_SOURCES.html), 'utf8');
  // Comments apart, neither source says a pair wins or that a difference is significant.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, OVERCLAIM);
  assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->/g, ''), OVERCLAIM);
  for (const word of Object.values(P.STATUS_WORD)) assert.doesNotMatch(word, OVERCLAIM);
  // The static page states no figure of its own: its numbers come from the data at load.
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(text, /\d+(\.\d+)?\s?%|\$\d|\b\d+ of \d+\b/);
});

test('rows that share a rank put each pair under the single model that plans for it, and a baseline is named with its harness where it must be', () => {
  let under = 0, named = 0;
  for (const x of data.suites) {
    const planner = new Map(x.comparisons.filter((c) => c.baseline && c.baseline_role === 'planner alone').map((c) => [c.pair, c.baseline]));
    for (const g of x.task_sets) {
      const rows = [...P.mainRows(x, g)];
      const ranked = x.entries.filter((e) => e.task_set === g.id && e.ranked);
      if (!ranked.length) continue;
      assert.deepEqual(rows.map((e) => e.entry).sort(), ranked.map((e) => e.entry).sort(), `${x.id}/${g.id}: the same rows`);
      for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].rank <= rows[i].rank, `${x.id}/${g.id}: in rank order`);
      rows.forEach((e, i) => {
        const base = rows.find((b) => b.entry === planner.get(e.entry));
        if (e.mode !== 'pair' || !base || base.rank !== e.rank) return;
        under++;
        // Between a pair and its planner there are only other pairs of that planner.
        const j = rows.indexOf(base);
        assert.ok(j < i && rows.slice(j + 1, i).every((o) => planner.get(o.entry) === base.entry), `${x.id}/${g.id}: ${e.entry}`);
      });
    }
    for (const c of x.comparisons.filter((k) => k.baseline)) {
      const b = x.entries.find((e) => e.entry === c.baseline);
      const twin = x.entries.some((e) => e !== b && e.task_set === b.task_set && P.cfgText(e) === P.cfgText(b) && P.harness(e) !== P.harness(b));
      assert.equal(P.baseText(x, b), twin ? `${P.cfgText(b)} (in ${P.harness(b)})` : P.cfgText(b));
      if (twin) named++;
    }
  }
  assert.ok(under > 0 && named > 0, 'the data has both cases');
});
