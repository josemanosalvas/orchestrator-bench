// The results page: regenerating it from records/ and analysis/site/ must give
// exactly the committed site/index.html, its numbers must be the leaderboard's,
// and the file must stay self-contained (it is opened from disk and served as
// one static file, so it may not load anything).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { buildModel, leaderboardJson, readmeBlock } from '../lib/leaderboard.mjs';
import { SITE_FILE, SITE_GENERATOR, SITE_SCHEMA, limitations, renderSite, siteData, taskLabel } from '../lib/site.mjs';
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
  assert.equal(data.schema, SITE_SCHEMA);
  assert.equal(data.generated_by, SITE_GENERATOR);
  for (const marker of ['/*@css*/', '/*@js*/', '/*@data*/']) assert.ok(!html.includes(marker), `${marker} was not filled`);
});

test('the page is self-contained: no script, style sheet, image, font or request from another origin', () => {
  assert.doesNotMatch(html, /<script[^>]*\ssrc=/i);
  assert.doesNotMatch(html, /<link[^>]*\srel=["']?stylesheet/i);
  assert.doesNotMatch(html, /<(img|iframe|video|audio|source|object|embed)[^>]*\ssrc=["']?(https?:)?\/\//i);
  assert.doesNotMatch(html, /@import|url\(\s*["']?(https?:)?\/\//i);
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
    assert.equal(p.entries.length, s.entries.length);
    for (const [k, e] of s.entries.entries()) {
      const q = p.entries[k];
      for (const f of ['entry', 'ranked', 'rank', 'coverage', 'task_set', 'partial_task_set', 'mode', 'tasks', 'runs', 'resolved_runs', 'mean_cost_usd', 'date']) assert.deepEqual(q[f], e[f], `${s.id} ${e.entry} ${f}`);
      for (const f of ['trials_per_task', 'resolved_rate_runs', 'resolved_rate_tasks', 'judged']) assert.deepEqual(q[f], e[f], `${s.id} ${e.entry} ${f}`);
      assert.deepEqual(q.flags.map((x) => x.code), e.flags);
    }
    assert.deepEqual(p.comparisons.map(({ posthoc, pair_posthoc, pair_full_coverage, baseline_posthoc, baseline_full_coverage, ...c }) => c), s.comparisons);
    for (const c of p.comparisons) {
      assert.equal(c.posthoc, c.pair_posthoc || !!c.baseline_posthoc, `${s.id} ${c.pair} post-hoc`);
      // A ranked side ran every task; the reverse does not hold on a post-hoc subset.
      if (c.pair_ranked) assert.ok(c.pair_full_coverage && !c.pair_posthoc, `${s.id} ${c.pair}`);
      if (c.baseline_ranked) assert.ok(c.baseline_full_coverage && !c.baseline_posthoc, `${s.id} ${c.pair} baseline`);
    }
  }
});

test('per-task outcomes add up to each entry\'s counted and resolved runs, and name tasks of the suite', () => {
  for (const s of data.suites) {
    for (const e of s.entries) {
      assert.equal(e.per_task.length, e.tasks, `${s.id} ${e.entry}`);
      assert.equal(e.per_task.reduce((n, t) => n + t[1], 0), e.runs, `${s.id} ${e.entry} runs`);
      assert.equal(e.per_task.reduce((n, t) => n + t[2], 0), e.resolved_runs, `${s.id} ${e.entry} resolved`);
      for (const [k, trials, resolved] of e.per_task) { assert.ok(s.tasks[k], `${s.id} ${e.entry} task ${k}`); assert.ok(resolved <= trials && trials >= 1); }
      if (e.cost_split) assert.ok(Math.abs(Object.values(e.cost_split).reduce((a, b) => a + b, 0) - 1) < 0.001, `${s.id} ${e.entry} cost split`);
    }
    // Ranked rows ran every task of their task set; a post-hoc suite ranks nothing.
    for (const g of s.task_sets) {
      assert.equal(g.task_indexes.length, g.tasks);
      for (const id of g.ranked) assert.equal(s.entries.find((e) => e.entry === id && e.task_set === g.id).per_task.length, g.tasks);
    }
    if (s.posthoc_subset_of) assert.ok(s.entries.every((e) => !e.ranked) && s.comparisons.every((c) => c.posthoc), s.id);
  }
});

test('the findings count what the README\'s results block counts', () => {
  const block = readmeBlock(model);
  const { summary: m } = data;
  assert.ok(block.includes(`${m.comparisons} comparisons: ${m.planner_alone.comparisons} against the planner alone and ${m.executor_alone.comparisons} against the executor alone`), 'comparison counts');
  const ex = (r) => r.resolved.higher + r.resolved.lower;
  assert.ok(block.includes(`excludes zero in ${ex(m.planner_alone)} of ${m.planner_alone.comparisons} against the planner alone and ${ex(m.executor_alone)} of ${m.executor_alone.comparisons} against the executor alone`), 'resolved rate');
  for (const [r, t] of [[m.planner_alone, 'the planner alone'], [m.executor_alone, 'the executor alone']]) {
    assert.ok(block.includes(`of the ${r.judged.comparisons} against ${t} that have judged scores, the pair's score is lower in ${r.judged.lower}, higher in ${r.judged.higher}, and not distinguishable in ${r.judged.indistinguishable}`), `judged, ${t}`);
    assert.ok(block.includes(`in ${r.cost.higher} of ${r.comparisons} against ${t} (the interval excludes zero in ${r.cost.higher_excluding_zero})`), `cost, ${t}`);
  }
  assert.equal(m.all_comparisons, data.suites.reduce((n, s) => n + s.comparisons.length, 0));
});

test('the page carries docs/limitations.md: every how-to-read bullet and every known limitation, as plain text', () => {
  const md = readFileSync(join(BENCH_ROOT, 'docs/limitations.md'), 'utf8');
  const bullets = md.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(data.limitations.how_to_read.length + data.limitations.known.length, bullets.length);
  for (const k of data.limitations.known) { assert.ok(md.includes(`**${k.title}.**`), k.title); assert.doesNotMatch(k.title + k.text, /[\[\]`*]|\(\)/); }
  assert.deepEqual(limitations('\n## How to read the tables\n\n- A [link](x.md) and `code`.\n\n## Known limitations\n\n- **Few trials.** Five ([there](y.md#z)).\n'),
    { source: 'docs/limitations.md', how_to_read: ['A link and code.'], known: [{ title: 'Few trials', text: 'Five.' }] });
  assert.throws(() => limitations('\n## Known limitations\n\n- no title\n'), /no section|bold title/);
});

test('totals count distinct runs and tasks, and task labels are short and unique within a suite', () => {
  // SWE-rebench and its post-hoc subset share a records file: a run or task in both counts once.
  assert.ok(data.totals.counted_runs <= data.suites.reduce((n, s) => n + s.counted_runs, 0));
  assert.equal(data.totals.configurations, data.suites.reduce((n, s) => n + s.entries.length, 0));
  for (const s of data.suites) assert.equal(new Set(s.tasks.map((t) => t.label)).size, s.tasks.length, s.id);
  assert.deepEqual(taskLabel('instance_ansible__ansible-40ade1f84b8bb10a63576b0ac320c13f57c87d34-v6382ea168a93d80a64aab1fbd8c4f02dc5ada5bf'), { label: 'ansible-40ade1f8', owner: 'ansible' });
  assert.deepEqual(taskLabel('instance_aallan__vera-662_interface'), { label: 'vera-662_interface', owner: 'aallan' });
  assert.deepEqual(taskLabel('bytefmt'), { label: 'bytefmt', owner: null });
  assert.equal(readFileSync(join(BENCH_ROOT, SITE_FILE), 'utf8').startsWith('<!DOCTYPE html>') || readFileSync(join(BENCH_ROOT, SITE_FILE), 'utf8').startsWith('<!doctype html>'), true);
});
