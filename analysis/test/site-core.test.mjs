// The results page's pure layer (analysis/site/parts/): names, formats, scales,
// ordering and filters, checked against the page's data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_SOURCES } from '../lib/site.mjs';
import { parseCsv } from '../lib/compare.mjs';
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
      for (const note of notes.values())
        assert.doesNotMatch(note, /[A-Z][a-z]{2} \d+$/, `${g.id}: a date tells no reader what differs`);
      // A note tells rows apart. How many runs a row has stands in its own column.
      for (const note of notes.values()) assert.doesNotMatch(note, /run|screen|pilot|suite/, g.id);
    }
    for (const e of s.entries) {
      assert.equal(OB.label(e).includes('→'), e.mode === 'pair', e.entry);
      assert.equal(OB.label(e).includes('scout'), Boolean(e.scout), e.entry);
    }
  }
});

test('every style file closes its rules, or it would undo the files after it', () => {
  for (const file of SITE_SOURCES.css) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(css.split('{').length, css.split('}').length, file);
  }
});

test('one tab holds SWE-rebench, with a menu of its task sets, and the page never says post-hoc', () => {
  const suite = (id) => OB.suite(data, id);
  const sets = [
    { value: 'swe-rebench', label: 'All 44' },
    { value: 'swe-rebench-hard17', label: 'Hard 17' },
    { value: 'swe-rebench-varying14', label: 'Varying 14' },
  ];
  for (const { value } of sets) {
    assert.deepEqual(plain(OB.taskSets(data, suite(value))), sets);
    assert.equal(OB.tabOf(data, suite(value)).id, 'swe-rebench');
    // A link made before the tabs were joined still opens its task set.
    assert.equal(OB.parseHash(`#suite=${value}`, data).suite, value);
  }
  assert.deepEqual(plain(OB.taskSets(data, suite('long'))), []);
  for (const s of data.suites) {
    assert.equal(Boolean(s.set_note), s.ranked === false, `${s.id} says why it has no ranks`);
    const shown = [
      s.set_note ?? '',
      s.title,
      s.short,
      ...OB.suiteFacts(data, s),
      ...s.entries.flatMap((e) => e.flags.flatMap((x) => [x.short, x.text])),
    ];
    for (const text of shown) assert.doesNotMatch(text, /post-?hoc/i, s.id);
  }
});

test('the default cost ranking and plot show all three configurations of #83 once', () => {
  const view = OB.view(data, { suite: 'swe-rebench', metric: 'cost' });
  const rows = OB.leaderboard(view, metric('cost'))[0].rows;
  const points = OB.scatterPanels(view)[0].points;
  // Astra and the pair each have 12 pilot runs. The pair also has 68 new screen runs.
  for (const [arm, runs] of [
    ['base-pi-astra63-high', 232],
    ['mix-astra-high-sol-high', 299],
    ['base-pi-sol62-high', 220],
  ]) {
    const matches = rows.filter((r) => r.entry.arm === arm);
    assert.equal(matches.length, 1, arm);
    const [row] = matches;
    assert.equal(row.entry.runs, runs);
    assert.ok(row.rank && row.value > 0);
    assert.deepEqual(plain(points.filter((p) => p.entry.arm === arm).map((p) => p.key)), [row.key]);
  }
});

test('the default SWE-rebench cost ranking and plot include every screen configuration', () => {
  const view = OB.view(data, { suite: 'swe-rebench', metric: 'cost' });
  const screen = (e) => e.screen;
  const rows = OB.leaderboard(view, metric('cost'))[0].rows.filter((r) => screen(r.entry));
  const points = OB.scatterPanels(view)[0].points.filter((p) => screen(p.entry));
  assert.equal(rows.length, 14);
  assert.deepEqual(new Set(points.filter((p) => p.entry.ranked).map((p) => p.key)), new Set(rows.map((r) => r.key)));
  for (const r of rows) {
    assert.ok(r.rank && r.value > 0);
    assert.equal(r.note, '');
    // Two pairs ran in two screens, the second time on part of the tasks. An entry screen (#114, #116) has 68 runs.
    assert.ok(r.entry.batches ? r.entry.runs > 44 : [44, 68].includes(r.entry.runs));
    assert.equal(r.entry.tasks, 44);
  }
  // Sol high → Luna max lacks a matching solo in its screen. Sol low alone is the baseline for both new pairs.
  assert.equal(OB.quadrantPanels(view)[0].points.filter((p) => screen(p.entry)).length, 12);
});

test("the leaderboard has a column for every measure, and its bars show the suite's own one", () => {
  for (const s of data.suites)
    for (const view of [s, OB.defaultView(s)]) {
      const { main, others } = OB.boardColumns(view);
      assert.deepEqual(
        plain([main, ...others].map((m) => m.value).sort()),
        plain(
          OB.metrics(view)
            .map((m) => m.value)
            .sort(),
        ),
        s.id,
      );
      assert.equal(main.value, { long: 'judge', session: 'judge', programbench: 'score' }[s.id] ?? 'resolved');
      assert.ok(main.max > 0, 'the end of the track');
    }
  // A link that sorted by tokens, which have no column now, opens the suite in its own order.
  assert.equal(OB.parseHash('#suite=swe-rebench&metric=tokens', data).metric, null);
  assert.equal(OB.parseHash('#suite=swe-rebench&metric=cost', data).metric, 'cost');
});

test('a row that did not run in Pi says so, even where most rows of its list did not either', () => {
  const g = OB.groups(OB.suite(data, 'swe-rebench-varying14'))[0];
  const other = g.entries.filter((e) => e.scaffold === 'antigravity');
  for (const list of [g.entries, other]) {
    const notes = OB.notes(list);
    for (const e of list)
      assert.equal(notes.get(e.entry).includes('Antigravity'), e.scaffold === 'antigravity', e.entry);
  }
  assert.equal(other.length, 3);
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
  assert.equal(OB.missingNote(metric('time'), rows), '2 not reported');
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
  assert.deepEqual([y(0), y(0.5), y(1)], [200, 100, 0]);
  assert.deepEqual(plain(OB.niceTicks(0, 1, 5)), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  const x = OB.log([0.01, 10], [0, 300]);
  assert.ok(Math.abs(x(0.1) - 100) < 1e-9);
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
        OB.rows(s).length,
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
        // By the metric, except that no estimate stands above the best measured rows.
        const rows = g.rows.filter((r) => r.value !== null),
          measured = rows.filter((r) => !OB.isEstimated(r.entry)),
          best = measured.filter((r) => r.value === measured[0].value),
          known = rows.filter((r) => !best.includes(r)).map((r) => r.value);
        assert.deepEqual(plain(rows.slice(0, best.length)), plain(best), `${s.id} ${m.value}: measured rows lead`);
        assert.deepEqual(
          plain(known),
          plain(known).sort((a, b) => (m.best === 'low' ? a - b : b - a)),
          `${s.id} ${m.value}`,
        );
        for (const r of [...g.rows, ...g.more])
          assert.equal(r.place?.n ?? null, m.value === 'resolved' ? (r.entry.estimate?.place ?? null) : null, r.key);
        const { main } = OB.boardColumns(s);
        for (const r of [...g.rows, ...g.more])
          assert.ok((main.of(r.entry) ?? 0) <= main.max, `${s.id} ${r.key}: a bar longer than its track`);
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
      plain(board.map((g) => [...g.rows, ...g.more].map((r) => [r.key, r.rank ?? r.place]))),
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
      plain(
        board.map((g) =>
          g.rows.map((r) => (r.rank ?? r.place)?.n ?? null).sort((a, b) => (a ?? Infinity) - (b ?? Infinity)),
        ),
      ),
      s.id,
    );
  }
});

test('sorting the table keeps the partial rows after the ranked ones, and every row', () => {
  for (const s of data.suites) {
    for (const c of OB.columns(s))
      for (const dir of ['asc', 'desc']) {
        for (const g of OB.resultRows(s, { key: c.key, dir })) {
          const flat = g.blocks.flat(),
            leads = (e) => OB.standsFirst(s, e, OB.metric(s, null));
          assert.equal(flat.length, g.entries.length);
          const first = flat.findIndex((e) => !leads(e));
          if (first >= 0)
            assert.ok(
              flat.slice(first).every((e) => !leads(e)),
              `${s.id} ${c.key}`,
            );
        }
      }
  }
});

test('the Split column of a row with a scout holds the share of the model it scouts for', () => {
  const e = data.suites.flatMap((s) => s.entries).find((x) => x.cost_split?.scout);
  assert.equal(OB.COLUMNS.find((c) => c.key === 'split').of(e), e.cost_split.solo ?? e.cost_split.planner);
});

test('comparisons name entries of their suite, and each pair has one against its better model', () => {
  for (const s of data.suites) {
    const all = OB.comparisons(s),
      better = OB.betterComparisons(s);
    for (const r of all) assert.ok(r.pair && r.baseline, r.c.pair);
    const sides = (rows) => new Set(rows.map((r) => r.c.pair));
    assert.deepEqual([...sides(better)].sort(), [...sides(all)].sort(), `${s.id}: no pair is lost`);
    assert.equal(better.length, sides(better).size, s.id);
  }
});

test('one switch selects complete runs at listed levels or every configuration across all sections', () => {
  for (const s of data.suites) {
    const state = { suite: s.id, all: false };
    const view = OB.view(data, state);
    assert.equal(OB.view(data, { ...state, all: true }), s);
    assert.equal(OB.view(data, state), view, 'reuse the default view');
    assert.equal(view === s, view.entries.length === s.entries.length, 'hide the switch if it changes nothing');
    const keys = new Set(view.entries.map(OB.key));
    for (const e of s.entries)
      assert.equal(keys.has(e.entry), !!(e.listed && (OB.isPrimary(s, e) || OB.isEstimated(e))), e.entry);
    assert.equal(OB.groups(view).length, OB.groups(s).length, s.id);
    for (const g of OB.leaderboard(view, OB.metric(view, 'resolved'))) {
      for (const r of g.rows.filter((r) => r.entry.ranked)) assert.equal(r.rank.n, r.entry.rank);
      assert.equal(g.more.length, 0);
    }
  }
  const first = data.suites.find((s) => OB.defaultView(s) !== s);
  assert.match(
    OB.suiteFacts(data, first, OB.defaultView(first).entries.length).join(' '),
    / \d+ of \d+ configurations /,
  );
  assert.doesNotMatch(OB.suiteFacts(data, first).join(' '), / of /);
  // Every section that lists rows draws the view and redraws when the switch changes.
  for (const part of ['leaderboard', 'scatter', 'compare', 'tasks', 'results', 'suites']) {
    const js = read(`analysis/site/parts/${part}.js`);
    assert.ok(js.includes('OB.view(') && /\[[^\]]*'all'[^\]]*\]\.some\(\(k\) => changed\.has\(k\)\)/.test(js), part);
  }
});

test('the 157 tasks have no ranks, and every configuration that ran them stands in one list', () => {
  const s = OB.suite(data, 'swe-rebench-157');
  assert.ok(OB.isUnranked(s) && s.entries.every((e) => !e.ranked && e.rank === null && !e.estimate));
  assert.equal(s.comparisons.filter((c) => c.pair_ranked || c.baseline_ranked).length, 0, 'none is in the headline');
  assert.equal(OB.defaultView(s), s);
  assert.equal(OB.scatterPanels(s)[0].points.length, 8);
  const [g] = OB.leaderboard(s, metric('resolved'));
  assert.deepEqual([g.rows.length, g.more.length, g.rows[0].entry.coverage], [8, 0, '156/157']);
  assert.ok(g.rows.every((r) => r.rank === null && r.place === null));
  assert.ok(OB.quadrantPanels(s)[0].points.every((p) => p.primary));
});

test('each task set remains visible when only nonstandard or partial configurations ran', () => {
  const entry = (task_set, ranked, listed) => ({
    task_set,
    ranked,
    listed,
    entry: [task_set, ranked, listed].join('/'),
  });
  const entries = [entry('x', true, false), entry('x', false, true), entry('y', false, true), entry('y', false, false)];
  const suite = { task_sets: [{ id: 'x' }, { id: 'y' }], entries, comparisons: [] };
  assert.deepEqual([...OB.defaultView(suite).entries], [entries[0], entries[2]]);
});

test('the URL stores a single row selection, even for old links with both switches set', () => {
  const first = data.suites[0].id;
  const standard = { suite: first, metric: null, all: false, comparison: null };
  assert.equal(OB.formatHash({ ...standard, hover: 'x' }, data), '');
  const state = { suite: data.suites[1].id, metric: 'cost', all: true, comparison: null };
  assert.deepEqual(plain(OB.parseHash(OB.formatHash(state, data), data)), state);
  for (const hash of ['#suite=nowhere&metric=luck&all=maybe', '#method', '#full=true'])
    assert.deepEqual(plain(OB.parseHash(hash, data)), standard);
  const both = OB.parseHash('#full=true&all=true', data);
  assert.deepEqual(plain(both), { ...standard, all: true });
  assert.equal(OB.formatHash(both, data), '#all=true');
});

test('comparison links preserve both columns, suite and filters independently of entry order', () => {
  for (const suite of data.suites) {
    const [first, last] = [suite.entries[0], suite.entries.at(-1)];
    for (const [a, b] of [
      [first, last],
      [last, first],
    ])
      for (const diff of [false, true]) {
        const state = { suite: suite.id, metric: 'cost', all: diff, comparison: { a: a.entry, b: b.entry, diff } };
        const hash = OB.formatHash(state, data);
        assert.equal(new URLSearchParams(hash.slice(1)).get('suite'), suite.id);
        const reordered = { suites: [{ ...suite, entries: [...suite.entries].reverse() }] };
        assert.deepEqual(plain(OB.parseHash(hash, reordered)), state);
      }
  }
});

test('links with missing, stale or identical entries never open a substitute pair', () => {
  const suite = data.suites[0];
  const [a, b] = suite.entries.map(OB.key);
  for (const [id, left, right] of [
    [suite.id, a, a],
    [suite.id, a, 'stale'],
    [suite.id, '', b],
    ['unknown', a, b],
    ['', a, b],
  ]) {
    const params = new URLSearchParams({ suite: id, a: left, b: right, diff: 'true' });
    assert.equal(OB.parseHash('#' + params, data).comparison, null);
  }
  const special = { suites: [{ id: 'suite & set', entries: [{ entry: 'left+one' }, { entry: 'b=&two' }] }] };
  const state = {
    suite: 'suite & set',
    metric: null,
    all: false,
    comparison: { a: 'left+one', b: 'b=&two', diff: false },
  };
  assert.deepEqual(plain(OB.parseHash(OB.formatHash(state, special), special)), state);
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

test('search narrows the leaderboard without changing ranks, task sets or bar scales', () => {
  const suite = data.suites.find((s) => s.id === 'swebench-pro-hard51');
  for (const m of OB.metrics(suite)) {
    const all = OB.boardView(suite, m, '');
    const matched = OB.boardView(suite, m, '  PAIR    openai  ');
    assert.ok(matched.length);
    for (const g of matched) {
      const before = all.find((b) => b.id === g.id);
      assert.equal(g.max, before.max);
      for (const block of ['rows', 'more']) {
        const expected = before[block].filter(
          (r) => OB.isPair(r.entry) && OB.roles(r.entry).some((role) => role.provider === 'openai'),
        );
        assert.deepEqual(plain(g[block]), plain(expected));
      }
    }
  }
  assert.equal(OB.boardView(suite, metric('cost'), 'no-such-model').length, 0);
  const full = OB.boardView(OB.defaultView(suite), metric('resolved'), '');
  assert.ok(full.every((g) => !g.more.length && !g.missing));
  assert.ok(OB.boardView(suite, metric('resolved'), '').some((g) => g.more.length));
});

test('search offers the hidden matches that Show all can reveal without changing the search', () => {
  const suite = data.suites.find((s) => s.id === 'swe-rebench');
  const state = { suite: suite.id, metric: 'resolved', all: false };
  const search = (q, patch = {}) => OB.boardSearch(data, { ...state, ...patch }, q);
  for (const query of ['  SONNET  5.6 ', 'opus', 'pair']) {
    const before = search(query),
      after = search(query, { all: true });
    assert.ok(before.reveal?.count > 0);
    assert.equal(before.reveal.count, after.visible.length - before.visible.length);
    assert.equal(before.reveal.metric, state.metric);
    assert.equal(after.reveal, null);
    assert.deepEqual(plain(before.groups), plain(OB.boardView(OB.defaultView(suite), metric('resolved'), query)));
  }
  for (const query of ['', '   ', 'no-such-model']) assert.equal(search(query).reveal, null);
});

test('when hidden runs have no judge scores, search offers to reveal them by solve rate', () => {
  const state = { suite: 'swe-rebench', metric: 'judge', all: false };
  const query = 'sonnet 5.6 low';
  const result = OB.boardSearch(data, state, query);
  assert.equal(result.visible.length, 0);
  assert.equal(result.reveal.metric, 'resolved');
  const after = OB.boardSearch(data, { ...state, all: true, metric: result.reveal.metric }, query);
  assert.ok(after.visible.length);
  assert.equal(after.visible.length, result.reveal.count);
  assert.equal(after.reveal, null);
});

test('CSV follows the displayed rows and preserves precision, missing values and unranked coverage', () => {
  for (const suite of data.suites) {
    for (const m of OB.metrics(suite)) {
      const groups = OB.boardView(suite, m, '');
      const visible = groups.flatMap((g) => [...g.rows, ...g.more]);
      const { rows } = parseCsv(OB.boardCsv(suite, m, groups));
      assert.equal(rows.length, visible.length);
      for (const [i, row] of rows.entries()) {
        const { entry, rank } = visible[i];
        assert.equal(row.entry, entry.entry);
        assert.equal(row.rank_by, m.value);
        assert.equal(row.rank, String(rank?.n ?? ''));
        assert.equal(row.configuration, OB.label(entry));
        assert.equal(row.task_set, entry.task_set);
        assert.equal(row.tasks_run + '/' + row.tasks_total, entry.coverage);
        assert.equal(row.resolved_rate, String(entry.resolved_rate_tasks.value));
        assert.equal(row.estimated_rate, String(entry.estimate?.value ?? ''));
        assert.equal(row.estimated_ci95_low, String(entry.estimate?.ci95[0] ?? ''));
        assert.equal(row.judge_score, String(entry.judged_score?.mean ?? ''));
        assert.equal(row.cost_per_task_usd, String(entry.cost_per_task_usd ?? ''));
        assert.equal(row.price_assumed, String(Boolean(entry.price_assumed)));
      }
    }
  }
  const suite = data.suites[0],
    m = metric('resolved');
  const groups = OB.boardView(suite, m, 'opus');
  groups[0].rows[0].note = 'two, "quoted"\nlines';
  const { rows } = parseCsv(OB.boardCsv(suite, m, groups));
  assert.equal(rows[0].note, groups[0].rows[0].note);
  assert.ok(rows.every((r) => r.configuration.includes('Opus')));
});

test('highlights keep ties and exclude partial coverage, absent times and assumed prices', () => {
  const row = (ranked, rate, cost, assumed, time) => ({
    entry: {
      ranked,
      resolved_rate_tasks: { value: rate },
      cost_per_task_usd: cost,
      price_assumed: assumed,
      wall_clock_s: { median: time },
    },
  });
  const partial = row(false, 1, 0, false, 1),
    first = row(true, 0.9, 0.1, true, 3),
    second = row(true, 0.9, 0.4, false, null),
    third = row(true, 0.8, 0.4, false, 5);
  const [resolution, cost, time] = OB.highlights([partial, first, second, third]);
  assert.deepEqual([...resolution.winners], [first.entry, second.entry]);
  assert.deepEqual([...cost.winners], [second.entry, third.entry]);
  assert.deepEqual([...time.winners], [first.entry]);
  assert.ok(OB.highlights([partial]).every((m) => m.winners.length === 0));
});

test('head to head weights shared tasks equally, uses mutually priced tasks and keeps unshared outcomes', () => {
  const suite = { tasks: ['one', 'two', 'three', 'four', 'neither'], resolution_intervals: [] };
  const a = {
    entry: 'a',
    per_task: [
      [0, 3, 3, 0.1, [1000, 3000, 6000]],
      [1, 1, 0, 0.9, [5000]],
      [2, 1, 1, 10, [9000]],
    ],
  };
  const b = {
    entry: 'b',
    per_task: [
      [0, 1, 1, 0.3, [3000]],
      [1, 2, 2, null, [5000, 1000]],
      [3, 1, 1, 12, [8000]],
    ],
  };
  const summary = OB.headToHead(suite, a, b);
  assert.equal(summary.shared, 2);
  assert.equal(summary.priced, 1);
  assert.equal(summary.ci, null);
  assert.deepEqual(plain(summary.left), { resolved: 0.5, cost: 0.1, time: 4, runs: 4 });
  assert.deepEqual(plain(summary.right), { resolved: 1, cost: 0.3, time: 3, runs: 3 });
  assert.deepEqual(plain(summary.tasks.map((t) => [t.task, t.diff])), [
    ['two', -1],
    ['one', 0],
    ['three', null],
    ['four', null],
  ]);
  const disjoint = OB.headToHead(suite, a, { ...b, per_task: b.per_task.slice(-1) });
  assert.equal(disjoint.shared, 0);
  assert.deepEqual(plain(disjoint.left), { resolved: null, cost: null, time: null, runs: 0 });
  assert.equal(disjoint.tasks.length, 4);
});

test('ranked matchups reproduce full rows and paired intervals in both directions within a task set', () => {
  for (const suite of data.suites) {
    const ranked = suite.entries.filter((e) => e.ranked);
    let pairs = 0;
    for (const [i, a] of ranked.entries())
      for (const b of ranked.slice(i + 1)) {
        if (a.task_set !== b.task_set) {
          assert.equal(OB.resolutionGap(suite, a, b), null);
          continue;
        }
        pairs++;
        const summary = OB.headToHead(suite, a, b);
        assert.equal(summary.shared, a.tasks);
        assert.ok(summary.ci);
        assert.deepEqual(plain(OB.resolutionGap(suite, b, a)), plain([-summary.ci[1], -summary.ci[0]]));
        for (const [side, e] of [
          [summary.left, a],
          [summary.right, b],
        ]) {
          assert.equal(side.runs, e.runs);
          assert.equal(side.time, e.wall_clock_s.median);
          assert.ok(Math.abs(side.resolved - e.resolved_rate_tasks.value) < 0.000051);
          if (summary.priced === summary.shared) assert.ok(Math.abs(side.cost - e.cost_per_task_usd) < 0.000051);
        }
        const published = suite.comparisons.find(
          (c) =>
            !c.pair_batch &&
            !c.baseline_batch &&
            c.common_tasks === a.tasks &&
            c.pair === a.entry &&
            c.baseline === b.entry,
        );
        if (published) assert.deepEqual(plain(summary.ci), published.resolved_rate.ci95);
      }
    assert.equal(suite.resolution_intervals.length, pairs);
  }
  for (const ci of [
    [0, 0.2],
    [-0.1, 0],
    [-0.1, 0.2],
  ])
    assert.ok(OB.uncertain(ci));
  for (const ci of [
    [0.01, 0.2],
    [-0.1, -0.01],
  ])
    assert.ok(!OB.uncertain(ci));
});

test('the short answer only gives a cost direction when the interval supports it', () => {
  assert.equal(OB.costSummary({ ratio: 1.14, excludes_one: false }), 'Cost difference uncertain.');
  assert.equal(OB.costSummary({ ratio: 0.95, excludes_one: true }), 'Pairs cost 5% less.');
  assert.equal(OB.costSummary({ ratio: 1.147, excludes_one: true }), 'Pairs cost 15% more.');
  assert.equal(OB.costSummary({ ratio: 1.004, excludes_one: true }), 'Pairs cost 0.4% more.');
});
