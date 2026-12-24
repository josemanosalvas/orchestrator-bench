// The results page's pure layer (analysis/site/parts/): names, formats, scales,
// ordering and the verdict's counts, checked against the page's data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_SOURCES } from '../lib/site.mjs';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const metric = (id) => OB.METRICS.find((m) => m.value === id);
const read = (file) => readFileSync(join(BENCH_ROOT, file), 'utf8');

test('a model id is shown as a short name, and an id of another shape as it is', () => {
  for (const [id, name] of [
    ['claude-opus-5-5', 'Opus 5.5'],
    ['gpt-6.2-sol', 'GPT-6.2 Sol'],
    ['gpt-6-luna', 'GPT-6 Luna'],
    ['gemini-4-neon', 'Gemini 4 Neon'],
    ['some-local-model', 'some-local-model'],
  ])
    assert.equal(OB.modelName(id), name);
});

test("an id that names a harness's role is shown in words without a version, and its tooltip keeps the id", () => {
  for (const id of ['gemini-pro-orchestrator-neon', 'gemini-flash-worker-agy'])
    assert.match(OB.modelName(id), /^Gemini [A-Z][a-z]+ [a-z]+$/);
  for (const s of data.suites)
    for (const e of s.entries) {
      assert.doesNotMatch(OB.label(e), /\b[a-z]+-[a-z]+-/, `${e.entry}: a raw id`);
      assert.equal(
        OB.rawIds(e) !== '',
        [e.planner, e.executor].some((r) => /orchestrator|worker/.test(r?.model ?? '')),
        e.entry,
      );
      if (OB.rawIds(e)) assert.ok(OB.rawIds(e).includes(e.planner.model) && OB.rawIds(e).includes(e.executor.model));
    }
});

test('the provider comes from its field, and from the id where the field names a harness or nothing', () => {
  assert.equal(OB.provider({ provider: 'anthropic', model: 'x' }), 'anthropic');
  assert.equal(OB.provider({ provider: 'openai-codex', model: 'gpt-6-luna' }), 'openai');
  assert.equal(OB.provider({ provider: 'antigravity', model: 'gemini-4-neon' }), 'google');
  assert.equal(OB.provider({ provider: null, model: 'gemini-flash-worker-agy' }), 'google');
  assert.equal(OB.provider({ provider: 'constructor-like', model: 'unknown' }), 'other');
  for (const s of data.suites)
    for (const e of s.entries)
      for (const r of OB.roles(e)) assert.notEqual(r.provider, 'other', `${e.entry} ${r.part}`);
});

test('a label names every model of its configuration, and no two rows of a list read the same', () => {
  for (const s of data.suites) {
    for (const g of OB.groups(s)) {
      const notes = OB.notes(g.entries);
      const list = g.entries.map((e) => `${OB.label(e)} | ${notes.get(e.entry)}`);
      assert.equal(new Set(list).size, list.length, `${g.id}: ${list.join('\n')}`);
    }
    for (const e of s.entries) {
      assert.equal(OB.label(e).includes('→'), e.mode === 'pair', e.entry);
      assert.equal(OB.label(e).includes('scout'), Boolean(e.scout), e.entry);
    }
  }
});

test('no two rows of a list need a date to be told apart, and no label is listed twice', () => {
  for (const s of data.suites)
    for (const g of OB.groups(s)) {
      for (const note of OB.notes(g.entries).values())
        assert.doesNotMatch(note, /[A-Z][a-z]{2} \d+$/, `${g.id}: a date tells no reader what differs`);
    }
});

test('a row that pools batches says so in its flags', () => {
  const pooled = data.suites.flatMap((s) => s.entries.filter((e) => e.batches));
  assert.ok(pooled.some((e) => e.mode === 'pair') && pooled.some((e) => e.mode === 'single'));
  for (const e of pooled) {
    assert.equal(
      e.batches.reduce((n, b) => n + b.runs, 0),
      e.runs,
      e.entry,
    );
    assert.ok(
      e.flags.some((x) => x.code === 'batches' && x.short.startsWith(`${e.batches.length} batches`)),
      e.entry,
    );
  }
});

test('partial rows without a value are counted in one line that says why', () => {
  for (const s of data.suites)
    for (const m of OB.metrics(s))
      for (const g of OB.leaderboard(s, m)) {
        const without = g.more.filter((r) => r.value === null),
          note = OB.missingNote(m, g.more);
        assert.equal(
          (note.match(/\d+/g) ?? []).reduce((n, v) => n + Number(v), 0),
          without.length,
          `${g.id} ${m.value}: ${note}`,
        );
        assert.equal(note.includes('other judges'), m.value === 'judge' && without.some((r) => r.entry.judged), g.id);
      }
  const rows = [
    { value: null, entry: {} },
    { value: null, entry: { judged: {} } },
    { value: 3, entry: {} },
  ];
  assert.equal(OB.missingNote(metric('judge'), rows), '1 not judged · 1 by other judges');
  assert.equal(OB.missingNote(metric('tokens'), rows), '2 not reported');
});

test("numbers are formatted without the machine's locale", () => {
  const f = OB.fmt;
  assert.deepEqual(
    [f.int(1234567), f.pct(0.9804), f.pct(1), f.pct(0), f.pct(0.9996), f.pct(null), f.range([0.9542, 1])],
    ['1,234,567', '98.0%', '100%', '0%', '100%', '—', '95–100'],
  );
  assert.deepEqual(
    [f.usd(0.694), f.usd(0.0584), f.usd(9.448), f.usd(0), f.usd(undefined)],
    ['$0.69', '$0.058', '$9.45', '$0.00', '—'],
  );
  assert.deepEqual([f.time(28.4), f.time(224.8), f.time(3725), f.time(7199)], ['28s', '3m 45s', '1h 02m', '2h 00m']);
  assert.deepEqual(
    [f.points(0.0131), f.points(-0.2), f.points(-0.00001), f.signedUsd(-0.1885), f.signedUsd(0.0366)],
    ['+1.3', '−20.0', '0.0', '−$0.19', '+$0.037'],
  );
  assert.deepEqual(
    [f.date('2026-12-02'), f.plural(1, 'task'), f.plural(2, 'task')],
    ['Dec 2, 2026', '1 task', '2 tasks'],
  );
});

test('scales map their domain onto their range, and ticks are round values inside it', () => {
  const y = OB.linear([0, 1], [200, 0]);
  assert.deepEqual([y(0), y(0.5), y(1), y.invert(50)], [200, 100, 0, 0.75]);
  assert.deepEqual(plain(y.ticks(5)), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  const x = OB.log([0.01, 10], [0, 300]);
  assert.ok(Math.abs(x(0.1) - 100) < 1e-9 && Math.abs(x.invert(200) - 1) < 1e-9);
  assert.deepEqual(plain(x.ticks(4)), [0.01, 0.1, 1, 10]);
  assert.deepEqual(plain(OB.logTicks(0.04, 0.9)), [0.05, 0.1, 0.2, 0.5]);
  assert.equal(OB.linear([1, 1], [0, 10])(1), 5);
  for (const [a, b] of [
    [-0.3, 0.45],
    [0, 5.3],
    [-2, -1],
  ])
    for (const t of OB.niceTicks(a, b)) assert.ok(t >= a - 1e-9 && t <= b + 1e-9);
});

test('the leaderboard ranks only ranked rows, puts partial coverage behind them and rows without a value last', () => {
  for (const s of data.suites) {
    for (const m of OB.metrics(s)) {
      const groups = OB.leaderboard(s, m);
      assert.equal(
        groups.reduce((n, g) => n + g.rows.length + g.more.length, 0),
        s.entries.length,
        s.id,
      );
      for (const g of groups) {
        assert.ok(g.rows.length, `${g.id} opens with rows`);
        for (const r of g.more) {
          assert.equal(r.rank, null);
          assert.equal(r.entry.ranked, false);
        }
        for (const r of g.rows) {
          assert.equal(
            r.rank !== null,
            r.entry.ranked && r.value !== null && !(m.value === 'cost' && r.entry.price_assumed),
            `${s.id} ${m.value} ${r.key}`,
          );
          if (m.value === 'resolved' && r.rank) assert.equal(r.rank.n, r.entry.rank, r.key);
        }
        const values = g.rows.map((r) => r.value),
          missing = values.indexOf(null);
        if (missing >= 0)
          assert.ok(
            values.slice(missing).every((v) => v === null),
            `${s.id} ${m.value}`,
          );
        const known = values.filter((v) => v !== null);
        assert.deepEqual(
          plain(known),
          plain(known).sort((a, b) => (m.best === 'low' ? a - b : b - a)),
          `${s.id} ${m.value}`,
        );
        const max = OB.barMax(m, g.rows, g.more),
          top = Math.max(...g.rows.map((r) => r.value ?? 0));
        for (const r of g.rows) assert.ok((r.value ?? 0) <= max, `${s.id} ${m.value}: a bar longer than its track`);
        // Only a partial bar is ever cut, and only one that would flatten the full ones to less than half the track.
        for (const r of g.more) assert.ok((r.value ?? 0) <= max || r.value > 2 * top, `${s.id} ${m.value} ${r.key}`);
        if (m.max == null) assert.ok(max <= 2 * top, `${s.id} ${m.value}`);
      }
    }
  }
});

/** A suite with one ranked row judged in another unit than the rest, a case the Pi rows do not have. */
const mixedUnits = () => {
  const s = plain(data.suites.find((x) => x.id === 'long'));
  s.entries.find((e) => e.ranked && e.judged_score).judged_score = null;
  return s;
};
/** A suite with one ranked row on an assumed price, a case the Pi rows do not have. */
const assumedPrice = () => {
  const s = plain(data.suites.find((x) => x.id === 'long'));
  const e = s.entries.find((x) => x.ranked);
  e.price_assumed = true;
  e.flags.push({ code: 'price', short: 'price assumed', text: 'price assumed; not counted in the cost: cache_write' });
  return s;
};

test('no list ranks or orders scores of two judging units together', () => {
  const judge = metric('judge');
  let mixed = 0;
  for (const s of [...data.suites, mixedUnits()]) {
    for (const g of OB.leaderboard(s, judge)) {
      const scored = [...g.rows, ...g.more].filter((r) => r.value !== null);
      assert.ok(new Set(scored.map((r) => r.entry.judged_score.unit)).size <= 1, g.id);
      for (const r of scored)
        assert.deepEqual([r.entry.judged_score.unit, r.value], [g.judgedUnit, r.entry.judged_score.mean], r.key);
      if ([...g.rows, ...g.more].some((r) => r.entry.judged && !r.entry.judged_score)) {
        mixed++;
        assert.equal(OB.unitNote(OB.groups(s).find((x) => x.id === g.id)), OB.unitName(g.judgedUnit));
      }
    }
    // Without a score for every row of the first view, a suite does not open on the judges.
    if (OB.defaultMetric(s) === 'judge')
      for (const e of s.entries) if (OB.isPrimary(s, e)) assert.ok(e.judged_score, `${s.id} ${e.entry}`);
  }
  assert.ok(mixed);
  // An internal id is not shown.
  assert.deepEqual(['long-vague-session/r2', 'swebench-pro-thinking-screen'].map(OB.unitName), ['round 2', '']);
});

test('an assumed price is marked, explained and never ranked', () => {
  const cost = metric('cost');
  const suites = [...data.suites, assumedPrice()];
  const rows = suites.flatMap((s) => OB.leaderboard(s, cost).flatMap((g) => [...g.rows, ...g.more]));
  const assumed = rows.filter((r) => r.entry.price_assumed);
  assert.ok(assumed.some((r) => r.entry.ranked));
  for (const r of rows) {
    assert.equal(OB.valueText(cost, r.entry), `${r.entry.price_assumed ? '~' : ''}${OB.fmt.usd(r.value)}`);
    assert.equal(OB.priceNote(r.entry) !== '', r.entry.price_assumed, r.key);
  }
  for (const r of assumed) {
    assert.equal(r.rank, null);
    assert.equal(OB.priceNote(r.entry), 'Assumed price, cache write not counted');
  }
  // The other rows are ranked as if it were not there.
  for (const s of suites)
    for (const g of OB.leaderboard(s, cost))
      assert.deepEqual(
        plain(g.rows.filter((r) => r.rank && !r.rank.tie).map((r) => r.rank.n)),
        g.rows
          .filter((r) => r.rank)
          .map((r, i) => i + 1)
          .filter((n, i) => !g.rows.filter((r) => r.rank)[i].rank.tie),
        g.id,
      );
});

test('each suite opens on a metric that it has and that tells its rows apart', () => {
  for (const s of data.suites) {
    const m = OB.metric(s, null);
    assert.ok(OB.metrics(s).includes(m), s.id);
    const values = new Set(s.entries.map((e) => m.of(e)).filter((v) => v != null));
    if (s.entries.length > 1) assert.ok(values.size > 1, `${s.id}: ${m.value}`);
  }
  // A choice another suite lacks falls back on the suite's own metric, and is kept where it exists.
  const without = data.suites.find((s) => !OB.metrics(s).includes(metric('judge')));
  assert.equal(OB.metric(without, 'judge').value, OB.defaultMetric(without));
  assert.equal(OB.metric(without, 'cost').value, 'cost');
});

test('until it is sorted, the table is the leaderboard: its rows, its order and its ranks', () => {
  for (const s of data.suites) {
    const board = OB.leaderboard(s, OB.metric(s, null)),
      table = OB.resultRows(s),
      { key, dir } = OB.defaultSort(s);
    assert.deepEqual(
      plain(table.map((g) => g.blocks.flat().map((e) => [e.entry, g.ranks.get(e.entry)]))),
      plain(board.map((g) => [...g.rows, ...g.more].map((r) => [r.key, r.rank]))),
      s.id,
    );
    // The arrow on the default column tells the truth about that order.
    assert.deepEqual([key, dir], [OB.metric(s, null).value, OB.metric(s, null).best === 'low' ? 'asc' : 'desc']);
    assert.deepEqual(
      plain(
        OB.resultRows(s, { key: 'rank', dir: 'asc' }).map((g) =>
          g.blocks[0].map((e) => g.ranks.get(e.entry)?.n ?? null),
        ),
      ),
      plain(board.map((g) => g.rows.map((r) => r.rank?.n ?? null))),
      s.id,
    );
  }
});

test('sorting the table keeps the partial rows after the ranked ones, and every row', () => {
  for (const s of data.suites) {
    for (const c of OB.columns(s))
      for (const dir of ['asc', 'desc']) {
        for (const g of OB.resultRows(s, { key: c.key, dir })) {
          const flat = g.blocks.flat();
          assert.equal(flat.length, g.entries.length);
          const first = flat.findIndex((e) => !OB.isPrimary(s, e));
          if (first >= 0)
            assert.ok(
              flat.slice(first).every((e) => !OB.isPrimary(s, e)),
              `${s.id} ${c.key}`,
            );
        }
      }
  }
});

test('the verdict counts what data.summary and the prompt study count', () => {
  const [planner, executor, study] = OB.verdict(data),
    pick = (row) => plain(row.figures.map((x) => [x.id, x.pair, x.single, x.of]));
  for (const [row, sm] of [
    [planner, data.summary.planner_alone],
    [executor, data.summary.executor_alone],
  ])
    assert.deepEqual(pick(row), [
      ['resolved', sm.resolved.higher, sm.resolved.lower, sm.comparisons],
      ['judged', sm.judged.pair_preferred, sm.judged.single_preferred, sm.judged.comparisons],
      // A pair wins on cost where it costs less.
      ['cost', sm.cost.lower_excluding_zero, sm.cost.higher_excluding_zero, sm.comparisons],
    ]);
  const c = data.prompt_study.comparisons,
    n = (test) => c.filter(test).length,
    p = (x) => x.judged[0]?.preference;
  assert.match(study.tag, /exploratory/);
  assert.deepEqual(pick(study), [
    [
      'resolved',
      n((x) => x.resolved_rate.excludes_zero && x.resolved_rate.diff > 0),
      n((x) => x.resolved_rate.excludes_zero && x.resolved_rate.diff < 0),
      c.length,
    ],
    [
      'judged',
      n((x) => p(x)?.excludes_half && p(x).pair > 0.5),
      n((x) => p(x)?.excludes_half && p(x).pair < 0.5),
      n(p),
    ],
    [
      'cost',
      n((x) => x.cost_usd.excludes_zero && x.cost_usd.diff < 0),
      n((x) => x.cost_usd.excludes_zero && x.cost_usd.diff > 0),
      c.length,
    ],
  ]);
  for (const row of [planner, executor, study]) {
    assert.deepEqual(plain(row.figures.map((x) => x.id)), plain(OB.VERDICTS.map((v) => v.id)));
    for (const x of row.figures) assert.ok(x.pair + x.single <= x.of, `${row.id} ${x.id}`);
  }
});

test('comparisons name entries of their suite, and the counted ones are those of data.summary', () => {
  const all = data.suites.flatMap((s) => ['planner', 'executor'].map((vs) => [vs, plain(OB.comparisons(s, vs))]));
  for (const [, rows] of all) for (const r of rows) assert.ok(r.pair && r.baseline, r.c.pair);
  for (const vs of ['planner', 'executor'])
    assert.equal(
      all
        .filter(([v]) => v === vs)
        .flatMap(([, rows]) => rows)
        .filter((r) => r.counted).length,
      data.summary[`${vs}_alone`].comparisons,
    );
});

test('the coverage switch is offered only where it would hide some rows and leave some', () => {
  let offered = 0;
  for (const s of data.suites) {
    const full = s.entries.filter((e) => OB.isPrimary(s, e)).length,
      can = full > 0 && full < s.entries.length;
    assert.equal(OB.canFilter(s), can, s.id);
    assert.deepEqual(
      [false, true].map((v) => OB.onlyFull(s, { full: v })),
      [false, can],
      s.id,
    );
    offered += can;
  }
  assert.ok(offered && offered < data.suites.length);
  const [s] = data.suites,
    none = { ...s, entries: s.entries.map((e) => ({ ...e, ranked: false })), posthoc_subset_of: null };
  assert.equal(OB.canFilter(none), false, 'it would hide everything');
});

test('until the reader asks for all, a suite shows its listed rows and the comparisons between them', () => {
  const at = (suite, all = false) => OB.view(data, { suite: suite.id, all });
  for (const s of data.suites) {
    const view = at(s),
      keys = new Set(view.entries.map(OB.key));
    assert.equal(at(s, true), s, 'every row');
    assert.equal(view.entries.length, s.entries.length - OB.unlisted(s), s.id);
    assert.ok(view.entries.length, `${s.id}: no row left`);
    assert.ok(view.entries.every((e) => e.listed && s.entries.includes(e)));
    assert.equal(at(s), view, 'the same object, so nothing is redrawn for it');
    // A pair and its baselines run the same models at the same levels, so no comparison loses one side.
    for (const c of s.comparisons)
      assert.equal(view.comparisons.includes(c), keys.has(c.pair), `${s.id}: ${c.pair} against ${c.baseline}`);
    for (const g of OB.groups(view)) assert.ok(g.entries.length);
    assert.equal(OB.groups(view).length, OB.groups(s).length, `${s.id}: a task set without rows`);
    // The ranks are the published ones, and a partial row keeps its count of tasks.
    for (const g of OB.leaderboard(view, OB.metric(view, 'resolved'))) {
      for (const r of g.rows.filter((x) => x.entry.ranked)) assert.equal(r.rank.n, r.entry.rank);
      for (const r of g.more) assert.match(r.entry.coverage, /^\d+\/\d+$/);
    }
  }
  assert.ok(data.suites.some((s) => OB.unlisted(s)));
  const [first] = data.suites.filter((s) => OB.unlisted(s));
  assert.match(OB.suiteFacts(data, first, at(first).entries.length).join(' '), / \d+ of \d+ configurations /);
  assert.doesNotMatch(OB.suiteFacts(data, first).join(' '), / of /);
  // Every section that lists rows draws the view and redraws when the switch changes.
  for (const part of ['leaderboard', 'scatter', 'compare', 'tasks', 'results', 'suites']) {
    const js = read(`analysis/site/parts/${part}.js`);
    assert.ok(js.includes('OB.view(') && /\[[^\]]*'all'[^\]]*\]\.some\(\(k\) => changed\.has\(k\)\)/.test(js), part);
  }
});

test('the URL hash holds the suite, the metric, the baseline and the coverage switch, and drops what it does not know', () => {
  const first = data.suites[0].id,
    other = data.suites[1].id;
  assert.equal(
    OB.formatHash({ suite: first, metric: null, vs: 'planner', full: false, all: false, hover: 'x' }, data),
    '',
  );
  const state = { suite: other, metric: 'cost', vs: 'executor', full: true, all: true };
  assert.deepEqual(plain(OB.parseHash(OB.formatHash(state, data), data)), state);
  assert.deepEqual(plain(OB.parseHash('#suite=nowhere&metric=luck&full=maybe', data)), {
    suite: first,
    metric: null,
    vs: 'planner',
    full: false,
    all: false,
  });
  assert.deepEqual(plain(OB.parseHash('#method', data)), {
    suite: first,
    metric: null,
    vs: 'planner',
    full: false,
    all: false,
  });
  assert.equal(OB.formatHash({ suite: first, metric: null, vs: 'planner', full: false, all: true }, data), '#all=true');
});

test('the page types no result: its shell and its scripts hold no percentage, amount or count', () => {
  const shell = read(SITE_SOURCES.html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(shell, /\d/);
  for (const file of SITE_SOURCES.js) {
    const code = read(file)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const re of [
      /\d\s?%(?!\s*\d)/,
      /\$\d/,
      /\b\d+ of \d+\b/,
      /['"`][^'"`\n]*\b\d+(\.\d+)? (runs|tasks|points|configurations|comparisons)\b/,
    ])
      assert.doesNotMatch(code, re, `${file}: ${re}`);
  }
});
