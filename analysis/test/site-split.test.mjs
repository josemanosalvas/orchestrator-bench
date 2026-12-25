// The split of cost and tokens by role and by type on the results page
// (analysis/lib/site.mjs, analysis/site/parts/split.js), against the records
// and the planner-cost study.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { buildModel } from '../lib/leaderboard.mjs';
import { taskOf } from '../lib/selection.mjs';
import { PLANNER_PHASES_FILE, TOKEN_TYPES, plannerPhaseRows, plannerPhasesOf, tokenUse } from '../lib/site.mjs';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const model = buildModel();
const all = data.suites.flatMap((suite, i) =>
  suite.entries.map((entry, k) => ({ suite, entry, source: model.suites[i].entries[k] })),
);
const csv = readFileSync(join(BENCH_ROOT, PLANNER_PHASES_FILE), 'utf8')
  .trim()
  .split('\n')
  .map((l) => l.split(','));
const near = (a, b, within, message) => assert.ok(Math.abs(a - b) <= within, `${message}: ${a}, ${b}`);

test('tokens are the mean per task over the runs that the cost counts, by type', () => {
  for (const { entry, source } of all) {
    assert.equal(entry.entry, source.id);
    const rows = source.rows,
      t = entry.tokens;
    assert.equal(rows.filter((r) => r.usage.cost_usd_est != null).length, source.stats.cost_usd.runs_with_cost);
    for (const type of TOKEN_TYPES) {
      const reported = rows.every((r) => r.usage.availability[type] === true);
      assert.equal(t[type] === null, !reported, `${entry.entry} ${type}`);
      if (!reported) continue;
      const tasks = [...new Set(rows.map(taskOf))].map((k) => rows.filter((r) => taskOf(r) === k)),
        sum = (list) => list.flatMap((r) => r.usage.by_model_phase).reduce((n, p) => n + p[type], 0);
      near(
        t[type],
        tasks.reduce((n, list) => n + sum(list) / list.length, 0) / tasks.length,
        0.5,
        `${entry.entry} ${type}`,
      );
    }
  }
});

test('a total is the sum of its types and of its roles, and is missing with any of its types', () => {
  for (const { entry } of all) {
    const t = entry.tokens;
    for (const use of [t, ...Object.values(t.by_phase)]) {
      if (TOKEN_TYPES.some((k) => use[k] === null)) {
        assert.equal(use.total, null, entry.entry);
        continue;
      }
      near(
        use.total,
        TOKEN_TYPES.reduce((n, k) => n + use[k], 0),
        2.5,
        `${entry.entry} types`,
      ); // each type is rounded
      if (use.reasoning !== null)
        assert.ok(use.reasoning <= use.output, `${entry.entry}: reasoning is a part of output`);
    }
    if (t.total !== null)
      near(
        t.total,
        Object.values(t.by_phase).reduce((n, p) => n + p.total, 0),
        2,
        `${entry.entry} roles`,
      );
    assert.deepEqual(Object.keys(t.by_phase), Object.keys(entry.cost_split), entry.entry);
  }
  assert.ok(
    all.every(({ entry }) => (entry.tokens.total === null) === (entry.scaffold === 'antigravity')),
    'every Pi run reports all its token types; Antigravity does not report cache writes',
  );
});

test('a type that one run did not report, or reported for some calls only, is null and never zero', () => {
  const run = (availability, over = {}) => ({
    usage: {
      cost_usd_est: 1,
      availability: {
        uncached_input: true,
        cache_read: true,
        cache_write: true,
        output: true,
        reasoning_output: true,
        ...availability,
      },
      by_model_phase: [
        {
          phase: 'solo',
          uncached_input: 10,
          cache_read: 100,
          cache_write: 0,
          output: 20,
          reasoning_output: 5,
          ...over,
        },
      ],
    },
  });
  assert.deepEqual(tokenUse([run({}), run({}, { output: 40 })]).total, 140);
  assert.deepEqual(
    [
      tokenUse([run({})]).cache_write,
      tokenUse([run({}), run({ cache_write: false }, { cache_write: null })]).cache_write,
    ],
    [0, null],
  );
  const partial = tokenUse([run({}), run({ reasoning_output: 'partial' })]);
  assert.deepEqual([partial.reasoning, partial.total], [null, 130]); // reasoning is inside output, so the total stands
  assert.equal(tokenUse([run({ cache_read: false })]).by_phase.solo.total, null);
});

test("every planner breakdown is its row of phases.csv, and that row is about the entry's own runs", () => {
  const [head, ...lines] = csv,
    at = (l, k) => l[head.indexOf(k)];
  const attached = all.filter(({ entry }) => entry.planner_phases);
  assert.ok(attached.length);
  for (const { suite, entry, source } of attached) {
    const { planner, executor } = source.configuration,
      p = entry.planner_phases;
    const rows = lines.filter(
      (l) =>
        at(l, 'source') === suite.id &&
        at(l, 'planner') === `${planner.model} ${planner.thinking}` &&
        at(l, 'executor') === `${executor.model} ${executor.thinking}`,
    );
    assert.equal(rows.length, 1, entry.entry);
    for (const k of ['runs', 'reading', 'plan', 'review'])
      assert.equal(p[k], Number(at(rows[0], k)), `${entry.entry} ${k}`);
    near(p.reading + p.plan + p.review, 1, 0.0021, entry.entry);
    assert.equal(source.configuration.scaffold, 'pi-plan-execute');
    assert.ok(p.runs <= entry.runs, entry.entry);
    if (p.runs === entry.runs) {
      near(Number(at(rows[0], 'usd_per_run')), entry.mean_cost_usd, 0.001, `${entry.entry} cost`);
      near(Number(at(rows[0], 'planner_share')), entry.cost_split.planner, 0.002, `${entry.entry} planner share`);
    }
  }
  // No row is used twice.
  const used = attached.map(({ suite, entry }) => `${suite.id} ${OB.label(entry)}`);
  assert.equal(new Set(used).size, used.length);
});

const pooledPair = () =>
  model.suites
    .find((s) => s.suite.id === 'swe-rebench-hard17')
    .entries.find((e) => e.batches && e.configuration.executor);

test("a row that pools two entries, or that is about another study's runs, is attached to none", () => {
  const study = plannerPhaseRows();
  const of = (suite) => model.suites.find((s) => s.suite.id === suite).entries;
  // One row pools the vague requests with the scripted sessions.
  assert.ok(study.some((r) => r.source === 'session'));
  for (const e of of('session')) assert.equal(plannerPhasesOf(e, of('session'), study), null, e.id);
  // Where two entries have a row's models and levels, it belongs to the one with its runs and costs.
  const list = of('swe-rebench-hard17'),
    pooled = pooledPair();
  const twins = pooled.batches.map(({ rows }) => ({ ...pooled, rows, batches: undefined })),
    both = [...list.filter((e) => e !== pooled), ...twins];
  assert.deepEqual(
    twins.map((e) => plannerPhasesOf(e, both, study)?.runs ?? null),
    [17, null],
  );
  // A row with other costs is not this entry's.
  assert.equal(
    plannerPhasesOf(
      twins[0],
      both,
      study.map((r) => ({ ...r, planner_usd_per_run: r.planner_usd_per_run + 0.01 })),
    ),
    null,
  );
});

test('a pooled entry takes the row about one of its batches, and no other row of fewer runs', () => {
  const study = plannerPhaseRows(),
    { entries } = model.suites.find((s) => s.suite.id === 'swe-rebench-hard17');
  const pooled = pooledPair(),
    row = plannerPhasesOf(pooled, entries, study);
  assert.ok(pooled.batches.some((b) => b.rows.length === row.runs) && row.runs < pooled.rows.length);
  assert.equal(
    all.find(({ source }) => source === pooled).entry.planner_phases.runs,
    row.runs,
    "the tooltip states this number beside the entry's own",
  );
  assert.equal(
    plannerPhasesOf(
      pooled,
      entries,
      study.map((r) => ({ ...r, usd_per_run: r.usd_per_run + 0.01 })),
    ),
    null,
  );
  assert.equal(
    plannerPhasesOf(
      pooled,
      entries,
      study.map((r) => ({ ...r, runs: r.runs - 1 })),
    ),
    null,
  );
  // No pooled single model has a planner to break down.
  for (const s of model.suites)
    for (const e of s.entries)
      if (e.batches && e.configuration.mode === 'single')
        assert.equal(plannerPhasesOf(e, s.entries, study), null, e.id);
});

test("the parts of a bar add up to its value, solid first, and each has its own model's provider", () => {
  for (const { entry } of all)
    for (const of of ['cost', 'tokens']) {
      const parts = OB.splitParts(entry, of),
        value = of === 'cost' ? entry.cost_per_task_usd : entry.tokens.total;
      if (value === null) {
        assert.equal(parts, null);
        continue;
      }
      near(parts.reduce((n, p) => n + p.value, 0) / value, 1, 0.001, `${entry.entry} ${of}`);
      const order = plain(parts.map((p) => p.part));
      assert.deepEqual(
        order,
        entry.mode === 'pair' ? ['planner', 'executor'] : entry.scout ? ['scout', 'solo'] : ['solo'],
        entry.entry,
      );
      if (entry.mode === 'pair')
        assert.deepEqual(plain(parts.map((p) => p.provider)), [
          OB.provider(entry.planner),
          OB.provider(entry.executor),
        ]);
      for (const p of parts)
        assert.equal(
          p.phases !== null,
          of === 'cost' && p.part === 'planner' && Boolean(entry.planner_phases),
          entry.entry,
        );
    }
  const mix = all.map(({ entry }) => OB.tokenMix(entry)).filter(Boolean);
  for (const m of mix)
    near(
      m.reduce((n, x) => n + x.share, 0),
      1,
      0.001,
      'token mix',
    );
});

test('a bar cut at the end of the track keeps its scale: each part is as long as its value on every row', () => {
  let cut = 0;
  for (const s of data.suites)
    for (const m of OB.metrics(s).filter((x) => x.parts))
      for (const g of OB.leaderboard(s, m)) {
        const max = OB.barMax(m, g.rows, g.more);
        for (const r of [...g.rows, ...g.more]) {
          if (r.value === null) continue;
          // Lengths in shares of the track: the fill's own width times the divided bar's inside it.
          const whole = (Math.min(1, r.value / max) * parseFloat(OB.splitWidth(r.value, max))) / 100;
          for (const p of m.parts(r.entry))
            near(whole * p.share, p.value / max, 1e-3, `${s.id} ${m.value} ${r.key} ${p.part}`);
          cut += r.value > max;
        }
      }
  assert.ok(cut, 'the data has a cut bar');
  assert.deepEqual([OB.splitWidth(1, 2), OB.splitWidth(4, 2)].map(parseFloat), [100, 200]);
});

/** split.js with elements as plain objects, to read what it draws: { tag, class, text, style, children }. */
const drawn = () => {
  const h = (tag, attrs, ...children) => ({
    tag,
    class: '',
    ...attrs,
    children: children.flat(Infinity).filter((c) => c != null),
  });
  const context = vm.createContext({ document: {}, OB: { fmt: OB.fmt, provider: OB.provider, h } });
  vm.runInContext(readFileSync(join(BENCH_ROOT, 'analysis/site/parts/split.js'), 'utf8'), context);
  return context.OB;
};
const nodes = (n, cls) =>
  typeof n === 'string'
    ? []
    : [...((n.class ?? '').split(' ').includes(cls) ? [n] : []), ...n.children.flatMap((c) => nodes(c, cls))];
const words = (n) => (typeof n === 'string' ? n : (n.text ?? n.children.map(words).join('')));

test('a bar has one plain segment per role, and the key names the roles alone', () => {
  const D = drawn();
  for (const { entry } of all)
    for (const of of ['cost', 'tokens']) {
      const parts = D.splitParts(entry, of),
        bar = parts && D.splitBar(parts);
      if (!bar) continue;
      assert.deepEqual(
        plain(bar.children.map((c) => c.class)),
        plain(parts.filter((p) => p.share > 0).map((p) => `sb-${p.part} p-${p.provider}`)),
        entry.entry,
      );
      assert.ok(
        bar.children.every((c) => !c.children.length),
        entry.entry,
      );
    }
  assert.deepEqual(plain(D.splitKey(['planner', 'executor']).children.map(words)), ['planner', 'executor']);
});

test('the tooltip draws what the planner spent its part on, only where that was measured', () => {
  const D = drawn();
  for (const { entry } of all) {
    const tip = D.costTip(entry),
      p = entry.planner_phases;
    if (entry.mode !== 'pair') {
      assert.equal(tip ? nodes(tip, 'sp-plan').length : 0, 0, entry.entry);
      continue;
    }
    const [plan, ...more] = nodes(tip, 'sp-plan');
    assert.equal(Boolean(plan), Boolean(p), entry.entry);
    assert.equal(more.length, 0);
    if (!plan) continue;
    const spent = OB.PLANNER_PHASES.filter(({ id }) => p[id] > 0);
    assert.deepEqual(
      plain(nodes(plan, 'sp-strip')[0].children.map((c) => [c.class, c.style['flex-grow']])),
      plain(spent.map(({ id }) => [`ph-${id}`, p[id]])),
      entry.entry,
    );
    assert.deepEqual(
      plain(nodes(plan, 'sp-names')[0].children.map(words)),
      plain(spent.map(({ id, label }) => `${label} ${Math.floor((Math.round(1000 * p[id]) + 5) / 10)}%`)),
      entry.entry,
    );
    assert.deepEqual(
      nodes(plan, 'sp-runs').map(words),
      p.runs < entry.runs ? [`${p.runs}/${entry.runs} runs`] : [],
      entry.entry,
    );
  }
  // The strengths are far apart, so the strip reads without a key.
  const css = readFileSync(join(BENCH_ROOT, 'analysis/site/parts/split.css'), 'utf8');
  const strengths = OB.PLANNER_PHASES.map(({ id }) =>
    Number(
      new RegExp(`\\.ph-${id}\\{background:(?:var\\(--c\\)|color-mix\\(in srgb,var\\(--c\\) (\\d+)%)`).exec(css)[1] ??
        100,
    ),
  );
  assert.ok(
    strengths.every((v, i, l) => !i || l[i - 1] - v >= 25),
    String(strengths),
  );
});

test('the key names only the roles its rows have', () => {
  const alone = all.filter(({ entry }) => entry.mode !== 'pair' && !entry.scout).map(({ entry }) => entry),
    pair = all.find(({ entry }) => entry.mode === 'pair').entry,
    scout = all.find(({ entry }) => entry.scout).entry;
  assert.deepEqual(plain(OB.splitRoles(alone)), []);
  assert.deepEqual(plain(OB.splitRoles([alone[0], pair])), ['planner', 'executor']);
  assert.deepEqual(plain(OB.splitRoles([pair, scout])), ['planner', 'executor', 'scout']);
});

test('tokens are written short', () => {
  assert.deepEqual(
    [0, 129, 999.4, 999.6, 5300, 9949, 9951, 143210, 999499, 999500, 1601234, 9994999, 9996000, 23400000, null].map(
      (v) => OB.fmt.tokens(v),
    ),
    [
      '0',
      '129',
      '999',
      '1.0k',
      '5.3k',
      '9.9k',
      '10k',
      '143k',
      '999k',
      '1.00M',
      '1.60M',
      '9.99M',
      '10.0M',
      '23.4M',
      '—',
    ],
  );
});
