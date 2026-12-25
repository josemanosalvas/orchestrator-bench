// The results page: regenerating it from records/ and analysis/site/ must give
// exactly the committed site/index.html, its numbers must be the leaderboard's,
// and the file must stay self-contained (it is opened from disk and served as
// one static file, so it may not load anything).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { listedEntries, listedThinking } from '../lib/configurations.mjs';
import { buildModel, leaderboardJson, readmeBlock } from '../lib/leaderboard.mjs';
import {
  SITE_FONTS,
  SITE_GENERATOR,
  SITE_MARKS,
  limitations,
  perTaskMean,
  renderSite,
  siteData,
  taskLabel,
} from '../lib/site.mjs';
import { pct } from '../lib/model.mjs';
import { round } from '../lib/stats.mjs';
import { compareSite } from '../scripts/build-site.mjs';

const model = buildModel();
const data = siteData(model);
const html = renderSite(model);

test('the committed page equals what records/ and analysis/site/ generate (run `npm run build:site` after a change)', () => {
  assert.equal(compareSite(html), 'same');
});

test('the page embeds its data once, as JSON that parses back to the same object', () => {
  const m = [...html.matchAll(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/g)];
  assert.equal(m.length, 1);
  assert.deepEqual(JSON.parse(m[0][1]), JSON.parse(JSON.stringify(data)));
  assert.equal(data.generated_by, SITE_GENERATOR);
  for (const marker of ['/*@fonts*/', '<!--@marks-->', '/*@css*/', '/*@js*/', '/*@data*/'])
    assert.ok(!html.includes(marker), `${marker} was not filled`);
});

test('the page is self-contained: no script, style sheet, image, font or request from another origin', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/i);
  assert.doesNotMatch(html, /<link[^>]*\srel=["']?stylesheet/i);
  assert.doesNotMatch(html, /<(img|iframe|video|audio|source|object|embed)[^>]*\ssrc=["']?(https?:)?\/\//i);
  assert.doesNotMatch(html, /@import|url\(\s*["']?(https?:)?\/\//i);
  assert.equal(html.match(/url\(data:font\/woff2;base64,/g).length, SITE_FONTS.length);
  for (const id of Object.keys(SITE_MARKS))
    assert.equal(html.split(`<symbol id="mark-${id}" viewBox=`).length, 2, `the ${id} mark`);
  assert.doesNotMatch(html, /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/);
});

test('every number of the leaderboard is on the page unchanged', () => {
  const lb = leaderboardJson(model);
  assert.equal(data.suites.length, lb.suites.length);
  for (const [i, s] of lb.suites.entries()) {
    const p = data.suites[i];
    assert.equal(p.id, s.id);
    assert.equal(p.counted_runs, s.counted_runs);
    assert.deepEqual(p.set_aside, s.set_aside);
    // After a suite's own rows come those it borrows from a post-hoc subset, each with an estimate.
    assert.equal(p.entries.length, s.entries.length + (s.estimated_from_subsets?.length ?? 0));
    for (const [k, x] of (s.estimated_from_subsets ?? []).entries()) {
      const q = p.entries[s.entries.length + k],
        own = data.suites.find((o) => o.id === x.from.suite).entries.find((e) => e.entry === x.entry);
      assert.deepEqual([q.entry, q.guest_of, q.coverage, q.estimate], [x.entry, x.from.suite, x.coverage, x.estimate]);
      assert.deepEqual([q.ranked, q.rank], [false, null]);
      for (const f of ['runs', 'tasks', 'resolved_rate_tasks', 'cost_per_task_usd', 'tokens', 'wall_clock_s'])
        assert.deepEqual(q[f], own[f], `${x.entry} ${f}`);
      assert.deepEqual(
        q.per_task.map(([t, ...rest]) => [p.tasks[t].id, ...rest]),
        own.per_task.map(([t, ...rest]) => [data.suites.find((o) => o.id === x.from.suite).tasks[t].id, ...rest]),
      );
    }
    for (const [k, e] of s.entries.entries()) {
      const q = p.entries[k];
      for (const f of [
        'entry',
        'ranked',
        'rank',
        'coverage',
        'task_set',
        'partial_task_set',
        'mode',
        'tasks',
        'runs',
        'resolved_runs',
        'mean_cost_usd',
        'date',
      ])
        assert.deepEqual(q[f], e[f], `${s.id} ${e.entry} ${f}`);
      for (const f of ['trials_per_task', 'resolved_rate_runs', 'judged'])
        assert.deepEqual(q[f], e[f], `${s.id} ${e.entry} ${f}`);
      // The page has two decimals more, so that it prints the percentage that the leaderboard's own table prints.
      const share = model.suites[i].entries[k].stats.resolved_rate_tasks.value;
      assert.deepEqual(
        { ...q.resolved_rate_tasks, value: round(share) },
        e.resolved_rate_tasks,
        `${s.id} ${e.entry} resolved_rate_tasks`,
      );
      assert.equal(pct(q.resolved_rate_tasks.value), pct(share), `${s.id} ${e.entry} printed share`);
      assert.deepEqual(
        q.flags.map((x) => x.code),
        e.flags,
      );
    }
    assert.deepEqual(
      p.comparisons.map(
        ({ posthoc, pair_posthoc, pair_full_coverage, baseline_posthoc, baseline_full_coverage, ...c }) => c,
      ),
      s.comparisons,
    );
    for (const c of p.comparisons) {
      assert.equal(c.posthoc, c.pair_posthoc || !!c.baseline_posthoc, `${s.id} ${c.pair} post-hoc`);
      // A ranked side ran every task; the reverse does not hold on a post-hoc subset.
      if (c.pair_ranked) assert.ok(c.pair_full_coverage && !c.pair_posthoc, `${s.id} ${c.pair}`);
      if (c.baseline_ranked) assert.ok(c.baseline_full_coverage && !c.baseline_posthoc, `${s.id} ${c.pair} baseline`);
    }
  }
});

test('a cost per task is the cost that the pair-versus-single comparisons use', () => {
  let checked = 0,
    unequal = 0;
  for (const s of data.suites)
    for (const c of s.comparisons.filter((x) => x.baseline))
      for (const [id, cost, batch] of [
        [c.pair, c.cost_usd.pair, c.pair_batch],
        [c.baseline, c.cost_usd.baseline, c.baseline_batch],
      ]) {
        const e = s.entries.find((x) => x.entry === id);
        if (c.cost_usd.tasks !== e.tasks) continue; // The comparison rests on the tasks both sides ran.
        if (batch) {
          assert.ok(batch.runs < e.runs && batch.entry_runs === e.runs, id);
          continue;
        } // One batch of the entry's runs.
        assert.ok(Math.abs(e.cost_per_task_usd - cost) < 1.01e-4, `${s.id} ${id}: ${e.cost_per_task_usd}, ${cost}`);
        checked++;
        unequal += e.trials_per_task.min !== e.trials_per_task.max;
      }
  assert.ok(checked && unequal);
  for (const s of data.suites)
    for (const e of s.entries)
      if (e.trials_per_task.min === e.trials_per_task.max)
        assert.ok(Math.abs(e.cost_per_task_usd - e.mean_cost_usd) < 1.01e-4, e.entry);
  // Two cheap runs of one task and one dear run of another: the tasks weigh the same.
  assert.equal(
    perTaskMean(
      [
        { task: 'a', v: 1 },
        { task: 'a', v: 3 },
        { task: 'b', v: 10 },
      ],
      (r) => r.v,
    ),
    6,
  );
});

test('the judge scores of a task set are from one unit, the one that scored most of its ranked rows', () => {
  for (const s of data.suites)
    for (const g of s.task_sets) {
      const rows = s.entries.filter((e) => e.task_set === g.id),
        ranked = rows.filter((e) => e.ranked),
        of = (unit) => ranked.filter((e) => e.judged_units.some((u) => u.unit === unit)).length;
      for (const e of rows) {
        const u = e.judged_units.find((x) => x.unit === g.judged_unit);
        assert.deepEqual(
          e.judged_score,
          u ? { unit: u.unit, sets: u.sets, mean: Number(u.mean.toFixed(2)) } : null,
          e.entry,
        );
        for (const x of e.judged_units) if (e.ranked) assert.ok(of(x.unit) <= of(g.judged_unit), `${g.id}: ${x.unit}`);
      }
    }
});

test("per-task outcomes add up to each entry's counted and resolved runs, and name tasks of the suite", () => {
  for (const s of data.suites) {
    for (const e of s.entries) {
      assert.equal(e.per_task.length, e.tasks, `${s.id} ${e.entry}`);
      assert.equal(
        e.per_task.reduce((n, t) => n + t[1], 0),
        e.runs,
        `${s.id} ${e.entry} runs`,
      );
      assert.equal(
        e.per_task.reduce((n, t) => n + t[2], 0),
        e.resolved_runs,
        `${s.id} ${e.entry} resolved`,
      );
      for (const [k, trials, resolved] of e.per_task) {
        assert.ok(s.tasks[k], `${s.id} ${e.entry} task ${k}`);
        assert.ok(resolved <= trials && trials >= 1);
      }
      if (e.cost_split)
        assert.ok(
          Math.abs(Object.values(e.cost_split).reduce((a, b) => a + b, 0) - 1) < 0.001,
          `${s.id} ${e.entry} cost split`,
        );
    }
    // Ranked rows ran every task of their task set; a post-hoc suite ranks nothing.
    for (const g of s.task_sets) {
      assert.equal(g.task_indexes.length, g.tasks);
      for (const id of g.ranked)
        assert.equal(s.entries.find((e) => e.entry === id && e.task_set === g.id).per_task.length, g.tasks);
    }
    if (s.posthoc_subset_of)
      assert.ok(s.entries.every((e) => !e.ranked) && s.comparisons.every((c) => c.posthoc), s.id);
  }
});

test('the page answers in the words of the README', () => {
  const { answer } = data.headline;
  assert.ok(readmeBlock(model).startsWith(`**${answer.verdict} ${answer.text}**`));
});

test('the page carries docs/limitations.md: every how-to-read sentence and every known limitation, as plain text', () => {
  const md = readFileSync(join(BENCH_ROOT, 'docs/limitations.md'), 'utf8');
  const bullets = md.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(data.limitations.known.length, bullets.filter((l) => l.startsWith('- **')).length);
  assert.ok(data.limitations.how_to_read.length);
  for (const t of data.limitations.how_to_read) assert.doesNotMatch(t, /[\[\]`*]|\(\)/);
  for (const k of data.limitations.known) {
    assert.ok(md.includes(`**${k.title}.**`), k.title);
    assert.doesNotMatch(k.title + k.text, /[\[\]`*]|\(\)/);
  }
  assert.deepEqual(
    limitations(
      '\n## How to read the tables\n\nA [link](x.md) and `code`.\n\n## Known limitations\n\n- **Few trials.** Five\n  ([there](y.md#z)).\n- **Cost.** List prices.\n',
    ),
    {
      source: 'docs/limitations.md',
      how_to_read: ['A link and code.'],
      known: [
        { title: 'Few trials', text: 'Five.' },
        { title: 'Cost', text: 'List prices.' },
      ],
    },
  );
  assert.deepEqual(
    limitations(
      '\n## How to read the tables\n\nUse the [paired difference](x.md#y). A 95% interval says more.\n\n## Known limitations\n\n- **Cost.** List prices.\n',
    ).how_to_read,
    ['Use the paired difference.', 'A 95% interval says more.'],
  );
  assert.throws(() => limitations('\n## Known limitations\n\n- no title\n'), /bold title/);
});

test('totals count distinct runs and tasks, and task labels are short and unique within a suite', () => {
  // SWE-rebench and its post-hoc subset share a records file: a run or task in both counts once.
  const distinct = (ids) => new Set(model.suites.flatMap((s) => ids(s).map((id) => `${s.suite.records}|${id}`))).size;
  assert.equal(
    data.totals.counted_runs,
    distinct((s) => s.entries.flatMap((e) => [...e.runIds])),
  );
  assert.equal(
    data.totals.tasks,
    distinct((s) => s.groups.flatMap((g) => [...g.tasks])),
  );
  assert.equal(
    data.totals.configurations,
    data.suites.reduce((n, s) => n + s.entries.filter((e) => !e.guest_of).length, 0),
  );
  for (const s of data.suites) assert.equal(new Set(s.tasks.map((t) => t.label)).size, s.tasks.length, s.id);
  assert.deepEqual(
    taskLabel(
      'instance_ansible__ansible-40ade1f84b8bb10a63576b0ac320c13f57c87d34-v6382ea168a93d80a64aab1fbd8c4f02dc5ada5bf',
    ),
    { label: 'ansible-40ade1f8', owner: 'ansible' },
  );
  assert.deepEqual(taskLabel('instance_aallan__vera-662_interface'), { label: 'vera-662_interface', owner: 'aallan' });
  assert.deepEqual(taskLabel('bytefmt'), { label: 'bytefmt', owner: null });
});

test('a row is listed when its models run at their listed levels, and the others wait behind "Show all"', () => {
  for (const [id, level] of [
    ['claude-opus-5-6', 'high'],
    ['claude-sonnet-5-6', 'medium'],
    ['claude-fable-5-2', 'medium'],
    ['gpt-6-luna', 'max'],
    ['gpt-6.2-sol', 'high'],
    ['a-new-model', 'high'],
  ])
    assert.equal(listedThinking(id), level);
  const row = (planner, executor = null, group = 'set') => {
    const role = (r) => r && { model: r.split(' ')[0], thinking: r.split(' ')[1] };
    return {
      id: `${planner} > ${executor}`,
      group: { id: group },
      configuration: { planner: role(planner), executor: role(executor) },
    };
  };
  const names = (rows) => [...listedEntries(rows)].map((e) => e.id);

  // The reasoning-effort grid of issue #34: four levels on each side of two pairs, and each model alone at each.
  const levels = ['low', 'medium', 'high', 'xhigh'],
    opus = 'claude-opus-5-6',
    sonnet = 'claude-sonnet-5-6';
  const grid = [
    ...[sonnet, opus].flatMap((x) => levels.flatMap((p) => levels.map((e) => row(`${opus} ${p}`, `${x} ${e}`)))),
    ...[opus, sonnet].flatMap((m) => levels.map((l) => row(`${m} ${l}`))),
  ];
  assert.equal(grid.length, 40);
  assert.deepEqual(names(grid), [
    `${opus} high > ${sonnet} medium`,
    `${opus} high > ${sonnet} high`,
    `${opus} high > ${opus} high`,
    `${opus} high > null`,
    `${sonnet} medium > null`,
    `${sonnet} high > null`,
  ]);

  // A task set that never ran a model at its listed level keeps that model's rows; another task set does not count.
  const long = [
    row(`${opus} high`),
    row(`${opus} medium`),
    row(`${sonnet} high`),
    row(`${opus} high`, `${sonnet} high`),
  ];
  assert.deepEqual(names(long), [long[0].id, long[2].id, long[3].id]);
  assert.deepEqual(names([...long, row(`${sonnet} medium`, null, 'other')]).length, 4);
  // No task set is left empty.
  const crossed = [row(`${opus} medium`, `${sonnet} medium`), row(`${opus} high`, `${sonnet} low`)];
  assert.equal(names(crossed).length, 2);

  // Neon, like Sonnet 5.6 above, was compared at two levels, so both are listed.
  const neon = ['low', 'medium', 'high'].map((l) => row(`gemini-4-neon ${l}`));
  assert.deepEqual(names(neon), [neon[1].id, neon[2].id]);

  for (const s of model.suites) {
    const listed = listedEntries(s.entries);
    for (const e of s.entries) {
      const at = data.suites.find((x) => x.id === s.suite.id).entries.find((x) => x.entry === e.id);
      assert.equal(at.listed, listed.has(e), e.id);
      // Every ranked row of the two full benchmarks is listed.
      if (e.ranked && ['swebench-pro-hard51', 'swe-rebench'].includes(s.suite.id)) assert.ok(listed.has(e), e.id);
    }
  }
});
