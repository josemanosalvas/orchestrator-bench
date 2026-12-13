// The results page's script, analysis/site/page.js, keeps its arithmetic in a
// pure layer (scales, forest and scatter geometry, the findings sentences, key
// labels) that never touches the DOM. These tests load the script in node:vm,
// where there is no document and so nothing is drawn, and check that layer
// against the page's data: every coordinate a chart computes is finite for every
// selection the controls allow, every count a sentence states is the data's, and
// every tooltip row is plain text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_SOURCES, siteData } from '../lib/site.mjs';

const data = JSON.parse(JSON.stringify(siteData()));
const context = vm.createContext({});
vm.runInContext(readFileSync(join(BENCH_ROOT, SITE_SOURCES.js), 'utf8'), context, { filename: SITE_SOURCES.js });
const P = context.OBPage;

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const allFinite = (values, what) => {
  for (const v of values) assert.ok(finite(v), `${what}: ${v} is not a finite number`);
};

test('the script loads without a document and exposes its pure layer', () => {
  assert.equal(typeof P, 'object');
  for (const name of ['linearScale', 'symlogScale', 'forestSelect', 'forestScales', 'forestCoords', 'forestTipRows', 'forestTipHead', 'cmpCaveats', 'costSegments', 'scatterScales', 'findingText', 'keyLabels', 'init']) {
    assert.equal(typeof P[name], 'function', name);
  }
});

test('a zero-width or empty domain gives a finite scale, symmetric around zero', () => {
  for (const [lo, hi] of [[0, 0], [3, 3], [-2, -2], [Infinity, -Infinity], [NaN, NaN]]) {
    const lin = P.linearScale(lo, hi, 200, 10, 5);
    allFinite([...lin.ticks, ...lin.domain, lin.x(0), lin.x(1), lin.x(-1)], `linear [${lo}, ${hi}]`);
    assert.ok(lin.domain[1] > lin.domain[0], `linear [${lo}, ${hi}] has a width`);
    const log = P.symlogScale(lo, hi, 200, 10);
    allFinite([...log.ticks, ...log.grid, ...log.domain, log.x(0), log.x(0.05), log.x(-0.05)], `symlog [${lo}, ${hi}]`);
    assert.ok(log.domain[1] > log.domain[0], `symlog [${lo}, ${hi}] has a width`);
  }
  // Empty observations, as Math.min(0, ...[]) and Math.max(0, ...[]) give them.
  const empty = P.forestScales([], P.PANELS, 210, 14);
  for (const sc of empty) {
    assert.equal(sc.empty, true);
    allFinite([...sc.ticks, sc.x(0)], 'empty panel');
  }
  allFinite([P.niceStep(0), P.niceStep(-1), P.niceStep(NaN)], 'niceStep');
});

test('every coordinate the forest computes is finite, for every suite, scope and baseline selection', () => {
  const suites = ['all', ...data.suites.map((x) => x.id)];
  for (const suite of suites) for (const scope of ['headline', 'all']) for (const role of ['both', 'planner alone', 'executor alone']) {
    const rows = P.forestSelect(data, { suite, scope, role });
    // The full three-panel view, and each panel alone as on a phone.
    for (const panels of [P.PANELS, ...P.PANELS.map((p) => [p])]) {
      const scales = P.forestScales(rows, panels, 210, 14);
      const where = `${suite} / ${scope} / ${role} / ${panels.map((p) => p.key).join('+')}`;
      for (const sc of scales) allFinite([...sc.ticks, ...sc.grid, ...sc.ticks.map(sc.x), ...sc.grid.map(sc.x), sc.x(0)], `${where} ticks`);
      for (const row of P.forestCoords(rows, panels, scales)) {
        for (const k of row) if (k) allFinite([k.x, k.zero, ...(k.ci ?? [])], `${where} mark`);
      }
    }
  }
});

test('the forest selection counts the headline comparisons the summary counts', () => {
  const rows = P.forestSelect(data, { suite: 'all', scope: 'headline', role: 'both' });
  assert.equal(rows.length, data.summary.comparisons);
  for (const [role, key] of [['planner alone', 'planner_alone'], ['executor alone', 'executor_alone']]) {
    assert.equal(rows.filter((r) => r.c.baseline_role === role).length, data.summary[key].comparisons, role);
  }
  assert.equal(P.oddBaselines(data).length, data.summary.posthoc_or_partial_baseline);
  const ties = rows.filter((r) => P.isTie(r.c.resolved_rate));
  assert.equal(ties.length, data.summary.planner_alone.resolved.identical_on_every_task + data.summary.executor_alone.resolved.identical_on_every_task);
  for (const r of ties) assert.equal(P.statusOf(r.c.resolved_rate), 'tie');
});

test('scatter coordinates are finite for every suite and task-set choice, on log and linear axes', () => {
  for (const x of data.suites) {
    const sets = (P.scatterSetOptions(x) ?? [['ranked']]).map(([v]) => v);
    for (const set of sets) for (const log of [true, false]) for (const W of [300, 860]) {
      for (const g of x.task_sets) {
        const entries = P.scatterPlotted(x.entries.filter((e) => e.task_set === g.id && P.scatterShows(e, set)), log);
        const sc = P.scatterScales(entries, { log, W, H: 400 });
        const where = `${x.id} / ${set} / ${log ? 'log' : 'linear'} / ${W}`;
        allFinite([...sc.xticks.map(sc.X), ...sc.keptX.map(sc.X), ...sc.yticks.map(sc.Y), sc.yTop], `${where} axes`);
        for (const e of entries) {
          const r = e.resolved_rate_tasks;
          allFinite([sc.X(e.mean_cost_usd), sc.Y(r.value), ...(r.ci95 ?? []).map(sc.Y)], `${where} ${e.entry}`);
          assert.ok(sc.X(e.mean_cost_usd) <= W - sc.M.r + 0.5, `${where}: ${e.entry} is inside the plot`);
        }
        // The rightmost tick label must fit inside the drawing.
        const last = sc.keptX.at(-1);
        if (last != null) assert.ok(sc.X(last) + (P.usdTick(last).length * 7) / 2 <= W, `${where}: last x label fits`);
      }
    }
  }
  const none = P.scatterScales([], { log: true, W: 400, H: 300 });
  allFinite([...none.xticks.map(none.X), ...none.yticks.map(none.Y)], 'empty scatter');
});

test('the opening verdict and tally phrases state the counts in data.summary', () => {
  const F = P.findingText(data);
  const sm = data.summary;
  const P_ = sm.planner_alone, E_ = sm.executor_alone;
  const N = sm.comparisons;
  // One counting basis throughout: differences whose 95% interval excludes zero, over both roles.
  const res = [P_.resolved.higher + E_.resolved.higher, P_.resolved.lower + E_.resolved.lower];
  const cost = [P_.cost.higher_excluding_zero + E_.cost.higher_excluding_zero, P_.cost.lower_excluding_zero + E_.cost.lower_excluding_zero];
  const ways = res[0] === res[1] ? `${res[0]} each way` : `${res[0]} higher, ${res[1]} lower`;
  assert.equal(F.verdict, `Of ${N} pair-versus-single comparisons, ${res[0] + res[1]} show a difference in resolved rate${res[0] + res[1] ? ` (${ways})` : ''} `
    + `and ${cost[0]} show the pair costing more${cost[1] ? ` (${cost[1]} costing less)` : ''}.`);
  assert.doesNotMatch(F.verdict, /\b(wins?|better|worse|clearly|significant)/i);
  assert.ok(F.verdict.split(' ').length <= 30, 'the verdict is one short sentence');
  // The tally phrases use the same basis; the judged one says how many comparisons have no judged scores.
  const J = P_.judged.comparisons + E_.judged.comparisons;
  const judgedX = P_.judged.higher + P_.judged.lower + E_.judged.higher + E_.judged.lower;
  const ties = P_.resolved.identical_on_every_task + E_.resolved.identical_on_every_task;
  assert.equal(F.rows.resolved, `${res[0] + res[1]} of ${N} differ${ties ? ` · ${ties} exact tie${ties === 1 ? '' : 's'}` : ''}`);
  assert.equal(F.rows.judged, `${judgedX} of ${J} differ${J < N ? ` · ${N - J} not judged` : ''}`);
  assert.equal(F.rows.cost, cost[1] ? `${cost[0] + cost[1]} of ${N} differ` : `${cost[0]} of ${N} cost more`);
  assert.equal(F.ties.length, ties);
  // The scope names the rule the counts use (ranked pairs with an exact baseline) and says what it leaves out.
  assert.ok(F.scope.startsWith(`Counted: ${N} of ${sm.all_comparisons} comparisons, the ranked pairs`), F.scope);
  if (sm.posthoc_or_partial_baseline) assert.ok(F.scope.includes(`${sm.posthoc_or_partial_baseline} of the ${N}`));
  const subset = data.suites.filter((x) => x.posthoc_subset_of);
  const left = subset.flatMap((x) => x.comparisons).filter((c) => c.baseline).length;
  assert.equal(sm.posthoc_subset, left);
  if (left) assert.ok(F.scope.includes(`The ${left} comparison${left === 1 ? '' : 's'} of the post-hoc subset`), F.scope);
  // A post-hoc subset shows no comparison under the default scope, and the figure says why instead of "none".
  for (const x of subset) {
    const sel = { suite: x.id, scope: 'headline', role: 'both' };
    assert.equal(P.forestSelect(data, sel).length, 0, x.id);
    assert.match(P.emptyForestText(data, sel), /post-hoc subset has no ranked pair/);
    assert.doesNotMatch(P.emptyForestText(data, { ...sel, scope: 'all' }), /post-hoc/);
  }
  // Tally marks add up to the comparisons of each role and measure.
  for (const role of ['planner_alone', 'executor_alone']) {
    for (const [key, t] of Object.entries(F.counts[role])) {
      assert.equal(t.fav + t.nd + t.tie + t.unfav, t.n, `${role} ${key} marks`);
      assert.ok(t.pos + t.neg <= t.n, `${role} ${key} signs`);
    }
  }
});

test('the forest tooltip has one plain row per panel, for every comparison', () => {
  for (const r of P.forestSelect(data, { suite: 'all', scope: 'all', role: 'both' })) {
    const rows = P.forestTipRows(r);
    const where = `${r.x.id} ${r.c.pair} vs ${r.c.baseline_role}`;
    assert.equal(rows.length, P.PANELS.length, where);
    rows.forEach((row, i) => {
      assert.equal(row.title, P.PANELS[i].title, where);
      for (const v of [row.title, row.value, row.note]) assert.equal(typeof v, 'string', where);
    });
    const text = JSON.stringify([P.forestTipHead(r), rows]);
    assert.ok(!text.includes('[object'), `${where}: ${text}`);
    assert.ok(!/undefined|NaN/.test(text), `${where}: ${text}`);
  }
});

test('a comparison is tagged partial by coverage and post-hoc by selection, naming the side', () => {
  for (const x of data.suites) for (const c of x.comparisons.filter((k) => k.baseline)) {
    const cv = P.cmpCaveats(c);
    const where = `${x.id} ${c.pair} vs ${c.baseline_role}`;
    assert.deepEqual([...cv.partial.map((p) => p.side)], [['pair', c.pair_full_coverage], ['baseline', c.baseline_full_coverage]].filter(([, full]) => full === false).map(([s]) => s), where);
    assert.deepEqual([...cv.posthoc], [['pair', c.pair_posthoc], ['baseline', c.baseline_posthoc]].filter(([, ph]) => ph === true).map(([s]) => s), where);
    assert.equal(cv.tags.some((t) => t.kind === 'partial'), cv.partial.length > 0, where);
    assert.equal(cv.tags.some((t) => t.kind === 'posthoc'), cv.posthoc.length > 0, where);
    // Full coverage on both sides is never called partial, whatever the ranking says.
    if (c.pair_full_coverage && c.baseline_full_coverage) assert.ok(!/partial/.test(cv.text), `${where}: ${cv.text}`);
  }
});

test('cost-split segments are as wide as their shares, in the order the work happens', () => {
  const order = ['scout', 'solo', 'planner', 'executor'];
  for (const x of data.suites) for (const e of x.entries.filter((k) => k.cost_split)) {
    const segs = P.costSegments(e.cost_split);
    const total = segs.reduce((a, s) => a + s.share, 0);
    for (const s of segs) assert.ok(Math.abs(s.width - (s.share / total) * 100) < 1e-9, `${x.id} ${e.entry} ${s.key}`);
    assert.ok(Math.abs(segs.reduce((a, s) => a + s.width, 0) - 100) < 1e-9, `${x.id} ${e.entry}`);
    // Arrays made inside the vm context are copied out before a deep comparison.
    const known = [...segs.map((s) => s.key).filter((k) => order.includes(k))];
    assert.deepEqual(known, [...known].sort((a, b) => order.indexOf(a) - order.indexOf(b)), `${x.id} ${e.entry}`);
  }
});

test('scatter key labels are unique within a task set and follow the table ranks', () => {
  for (const x of data.suites) {
    for (const g of x.task_sets) {
      const entries = x.entries.filter((e) => e.task_set === g.id);
      const keys = P.keyLabels(entries);
      const labels = [...keys.values()];
      assert.equal(new Set(labels).size, labels.length, `${x.id} ${g.id}: ${labels.join(' ')}`);
      assert.equal(labels.length, entries.length);
      for (const e of entries) {
        const k = keys.get(e.entry);
        if (e.ranked) assert.match(k, new RegExp(`^${e.rank}[a-z]?$`), `${x.id}: ${e.entry}`);
        else assert.match(k, new RegExp(`^${e.partial_task_set}\\d+$`), `${x.id}: ${e.entry}`);
      }
    }
  }
});

test('rows of one suite that share a configuration text are told apart by their scaffold', () => {
  for (const x of data.suites) {
    const shared = P.sharedLabels(x.entries);
    const names = x.entries.map((e) => P.labelText(e, shared));
    const sameScaffold = (a, b) => a.scaffold === b.scaffold && P.cfgText(a) === P.cfgText(b);
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        if (names[i] === names[j]) assert.ok(sameScaffold(x.entries[i], x.entries[j]), `${x.id}: “${names[i]}” names two different rows`);
      }
    }
  }
});
