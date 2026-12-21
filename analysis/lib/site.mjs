// The results page: site/index.html, one self-contained file (no network
// request, no dependency) made of the three sources in analysis/site/ and the
// data below. The data is the leaderboard's own model, so every number on the
// page is the one in experiments/leaderboard.json; this module only adds what
// the charts need and the JSON leaves out (per-task outcomes, the cost split
// by role, wall clock, the text of each flag), and the exploratory prompt
// study that the answer shows as a row of its own (analysis/lib/prompt-study.mjs).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { buildModel, leaderboardJson } from './leaderboard.mjs';
import { loadJudging } from './judged.mjs';
import { COUNCIL, promptStudy } from './prompt-study.mjs';
import { round } from './stats.mjs';

export const SITE_GENERATOR = 'analysis/scripts/build-site.mjs';
export const SITE_SCHEMA = 'orchestrator-bench/site@1';
export const SITE_FILE = 'site/index.html';
export const SITE_SOURCES = { html: 'analysis/site/page.html', css: 'analysis/site/page.css', js: 'analysis/site/page.js' };
export const REPOSITORY_URL = 'https://github.com/josemanosalvas/orchestrator-bench';
/** Names short enough for a tab or an axis label. A suite without one keeps its title. */
export const SUITE_SHORT = {
  'swebench-pro-hard51': 'HARD-51', 'swe-rebench': 'SWE-rebench', 'swe-rebench-hard17': 'SWE-rebench hard 17', 'swe-rebench-varying14': 'SWE-rebench varying 14',
  long: 'Long tasks', session: 'Sessions', programbench: 'ProgramBench', fixtures: 'Fixtures',
};

/** A short label and the upstream owner of a task id, for axis labels and tooltips. */
export function taskLabel(id) {
  const bare = id.replace(/^instance_/, '');
  const cut = bare.indexOf('__');
  const owner = cut < 0 ? null : bare.slice(0, cut);
  const rest = cut < 0 ? bare : bare.slice(cut + 2);
  const sha = /^(.*)-([0-9a-f]{40})(?:-v[0-9a-f]+)?$/.exec(rest);
  return { label: sha ? `${sha[1]}-${sha[2].slice(0, 8)}` : rest, owner };
}

/** The share of an entry's estimated cost spent in each phase (planner, executor, solo, scout), over its counted runs. */
function costSplit(rows) {
  const by = {};
  for (const r of rows) for (const p of r.usage?.by_model_phase ?? []) by[p.phase] = (by[p.phase] ?? 0) + (p.cost_usd_est ?? 0);
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  if (!total) return null;
  // In the order the work happens: a scout before the model alone, a planner before its executor.
  const order = ['scout', 'solo', 'planner', 'executor'];
  const at = (k) => (order.indexOf(k) < 0 ? order.length : order.indexOf(k));
  return Object.fromEntries(Object.entries(by).sort((a, b) => at(a[0]) - at(b[0]) || a[0].localeCompare(b[0], 'en')).map(([k, v]) => [k, round(v / total)]));
}

/** Whether a coverage text such as "17/17" names every task of its task set. */
const fullCoverage = (text) => { const [a, b] = text.split('/').map(Number); return a === b; };

const role = (r) => (r ? { provider: r.provider ?? null, model: r.model, thinking: r.thinking ?? null } : null);

/** What the pair-versus-single comparisons show, counted the way the README's results block counts them. */
export function comparisonSummary(suites) {
  const all = suites.flatMap((s) => s.comparisons);
  const matched = all.filter((c) => c.pair_ranked && c.baseline);
  const of = (r) => matched.filter((c) => c.baseline_role === r);
  const one = (r) => {
    const rows = of(r);
    const judged = rows.map((c) => c.judged[0]?.preference).filter(Boolean);
    return {
      comparisons: rows.length,
      resolved: {
        higher: rows.filter((c) => c.resolved_rate.excludes_zero && c.resolved_rate.diff > 0).length,
        lower: rows.filter((c) => c.resolved_rate.excludes_zero && c.resolved_rate.diff < 0).length,
        indistinguishable: rows.filter((c) => !c.resolved_rate.excludes_zero).length,
        // Both sides had the same resolved share on every common task. Counted in `indistinguishable`.
        identical_on_every_task: rows.filter((c) => c.resolved_rate.identical_on_every_task).length,
        // The sign of the difference, whatever its interval: what the README's cost count uses.
        positive: rows.filter((c) => c.resolved_rate.diff > 0).length, negative: rows.filter((c) => c.resolved_rate.diff < 0).length,
      },
      judged: {
        comparisons: judged.length,
        // Judges rank the pair's patch above the single model's in more, or fewer, than half of the judgements.
        pair_preferred: judged.filter((p) => p.excludes_half && p.pair > 0.5).length,
        single_preferred: judged.filter((p) => p.excludes_half && p.pair < 0.5).length,
        indistinguishable: judged.filter((p) => !p.excludes_half).length,
      },
      cost: {
        higher: rows.filter((c) => c.cost_usd.diff > 0).length,
        higher_excluding_zero: rows.filter((c) => c.cost_usd.diff > 0 && c.cost_usd.excludes_zero).length,
        lower: rows.filter((c) => c.cost_usd.diff < 0).length,
        lower_excluding_zero: rows.filter((c) => c.cost_usd.diff < 0 && c.cost_usd.excludes_zero).length,
      },
    };
  };
  return {
    scope: 'pairs that completed every task of their suite, against a single-model configuration that matches exactly',
    comparisons: matched.length,
    all_comparisons: all.length,
    without_baseline: all.filter((c) => !c.baseline).length,
    // Comparisons with a baseline inside a subset chosen from results: none is counted, whatever its coverage.
    posthoc_subset: suites.filter((s) => s.posthoc_subset_of).flatMap((s) => s.comparisons).filter((c) => c.baseline).length,
    posthoc_or_partial_baseline: matched.filter((c) => c.posthoc || !c.baseline_ranked).length,
    planner_alone: one('planner alone'),
    executor_alone: one('executor alone'),
  };
}

const r4 = (x) => (x == null ? x : round(x));
const ci4 = (ci) => (ci ? ci.map(r4) : null);

/**
 * The prompt study for the page's answer: each pair under the planner prompt that reads less against its planner
 * alone, in the fields of a leaderboard comparison that the answer's marks read. These runs are exploratory: they
 * are in no suite and no count of `summary`.
 */
export function sitePromptStudy(study = promptStudy()) {
  const comparisons = study.pairs.flatMap((g) => g.settings.filter((s) => s.setting === 'lean').map((s) => ({
    pair: g.pair, baseline: g.single, baseline_role: 'planner alone', common_tasks: s.tasks,
    resolved_rate: { pair: r4(s.resolved_rate.pair), baseline: r4(s.resolved_rate.baseline), diff: r4(s.resolved_rate.diff), ci95: ci4(s.resolved_rate.ci95), excludes_zero: s.resolved_rate.excludes_zero, identical_on_every_task: s.resolved_rate.identical_on_every_task },
    cost_usd: { pair: r4(s.cost_usd.pair), baseline: r4(s.cost_usd.baseline), diff: r4(s.cost_usd.diff), ci95: ci4(s.cost_usd.ci95), excludes_zero: s.cost_usd.excludes_zero, tasks: s.cost_usd.tasks },
    judged: s.judged ? [{ unit: COUNCIL, tasks: s.judged.tasks, preference: { pair: r4(s.judged.share), ci95: ci4(s.judged.ci95), excludes_half: s.judged.excludes_half } }] : [],
  })));
  return { report: study.report, setting: 'lean', exploratory: true, comparisons };
}

/** The page's data: experiments/leaderboard.json plus per-task outcomes and the fields the charts need. */
export function siteData(model = buildModel()) {
  const lb = leaderboardJson(model);
  const version = JSON.parse(readFileSync(join(BENCH_ROOT, 'package.json'), 'utf8')).version;
  const runs = new Set(); const tasks = new Set();
  const suites = model.suites.map((s, i) => {
    const out = lb.suites[i];
    if (out.id !== s.suite.id) throw new Error(`site: suite order differs at ${s.suite.id}`);
    // Tasks in the order of the first group that holds them, so a group's tasks sit together in the grid.
    const ids = [...new Set(s.groups.flatMap((g) => [...g.tasks].sort()))];
    for (const e of s.entries) for (const t of e.perTask) if (!ids.includes(t.task)) throw new Error(`site: ${e.id} ran ${t.task}, which is in no task set of ${s.suite.id}`);
    const index = new Map(ids.map((t, k) => [t, k]));
    for (const e of s.entries) { for (const id of e.runIds) runs.add(`${s.suite.records}|${id}`); }
    for (const t of ids) tasks.add(`${s.suite.records}|${t}`);
    const entries = s.entries.map((e, k) => {
      const base = out.entries[k];
      if (base.entry !== e.id) throw new Error(`site: entry order differs at ${e.id}`);
      const c = e.configuration;
      return {
        ...base,
        planner: role(c.planner), executor: role(c.executor), ...(c.scout ? { scout: role(c.scout) } : {}),
        scaffold_display: c.scaffold_display,
        group_title: e.group.title,
        median_cost_usd: e.stats.cost_usd.median_per_run, total_cost_usd: e.stats.cost_usd.total,
        cost_split: costSplit(e.rows),
        wall_clock_s: e.stats.wall_clock_s,
        ...(e.stats.score ? { score: e.stats.score.mean } : {}),
        judged_units: e.stats.judged ? e.stats.judged.units.map((u) => ({ unit: u.unit, sets: u.sets, mean: u.mean, judges: u.judges, reference_fix_shown: u.reference_fix_shown })) : [],
        flags: e.flags.map((f) => ({ code: f.code, short: f.short, text: f.text })),
        // [task index, counted trials, resolved trials], for the tasks this configuration ran
        per_task: e.perTask.map((t) => [index.get(t.task), t.trials, t.resolved]).sort((a, b) => a[0] - b[0]),
      };
    });
    // A comparison is post-hoc when its suite is, or when either side's task set was chosen from outcomes.
    const posthocEntry = new Set(s.entries.filter((e) => e.flags.some((f) => f.code === 'posthoc')).map((e) => e.id));
    return {
      ...out,
      short: SUITE_SHORT[s.suite.id] ?? s.suite.title,
      // Coverage and post-hoc status are separate facts: on a post-hoc subset a side can have run every task and still be unranked.
      comparisons: out.comparisons.map((c) => ({
        ...c,
        posthoc: !!s.suite.posthoc || posthocEntry.has(c.pair) || posthocEntry.has(c.baseline),
        pair_posthoc: !!s.suite.posthoc || posthocEntry.has(c.pair),
        pair_full_coverage: fullCoverage(c.pair_coverage),
        ...(c.baseline ? { baseline_posthoc: !!s.suite.posthoc || posthocEntry.has(c.baseline), baseline_full_coverage: fullCoverage(c.baseline_coverage) } : {}),
      })),
      task_source: s.info.task_source, grading: s.info.grading,
      tasks: ids.map((id) => ({ id, ...taskLabel(id) })),
      task_sets: out.task_sets.map((g, k) => ({ ...g, task_indexes: [...s.groups[k].tasks].map((t) => index.get(t)).sort((a, b) => a - b) })),
      entries,
    };
  });
  const judging = [...loadJudging().values()];
  return {
    schema: SITE_SCHEMA, generated_by: SITE_GENERATOR, version, repository: REPOSITORY_URL,
    latest_run_date: suites.flatMap((s) => s.entries.map((e) => e.date)).sort().at(-1),
    definitions: lb.definitions, bootstrap: lb.bootstrap, thresholds: lb.thresholds,
    totals: {
      suites: suites.length,
      posthoc_subsets: suites.filter((s) => s.posthoc_subset_of).length,
      // A configuration that ran in two suites has a row in each; `configurations` counts rows.
      distinct_configurations: new Set(suites.flatMap((s) => s.entries.map((e) => e.entry.replace(/^\d{8}_/, '')))).size,
      judged_rows: suites.reduce((n, s) => n + s.entries.filter((e) => e.judged).length, 0),
      configurations: suites.reduce((n, s) => n + s.entries.length, 0),
      counted_runs: runs.size,
      tasks: tasks.size,
      comparisons: suites.reduce((n, s) => n + s.comparisons.length, 0),
      judgements: judging.reduce((n, u) => n + u.judgements, 0),
      judging_units: judging.length,
    },
    summary: comparisonSummary(suites),
    prompt_study: sitePromptStudy(),
    limitations: limitations(),
    suites,
    excluded: lb.excluded,
  };
}

const read = (rel) => readFileSync(join(BENCH_ROOT, rel), 'utf8');

export const LIMITATIONS_FILE = 'docs/limitations.md';
/** Markdown inline text as plain text: links keep their text, code and emphasis lose their marks. */
const plain = (md) => md.replace(/ \(\[[^\]]+\]\([^)]*\)\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();

/**
 * docs/limitations.md as data, so the page carries the caveats it says apply to every row:
 * "How to read the tables" as its bullets, or as the sentences of its paragraphs when it has none,
 * and each known limitation as its bold title and its text.
 */
export function limitations(text = read(LIMITATIONS_FILE)) {
  const section = (heading) => {
    const at = text.indexOf(`\n## ${heading}\n`);
    if (at < 0) throw new Error(`${LIMITATIONS_FILE}: no section "${heading}"`);
    const rest = text.slice(at + heading.length + 5);
    const end = rest.indexOf('\n## ');
    return (end < 0 ? rest : rest.slice(0, end)).split('\n').filter((l) => l.trim());
  };
  const bullets = (lines) => lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
  const known = bullets(section('Known limitations')).map((l) => {
    const m = /^\*\*(.+?)\.\*\* (.+)$/.exec(l);
    if (!m) throw new Error(`${LIMITATIONS_FILE}: a known limitation without a bold title: ${l.slice(0, 40)}`);
    return { title: plain(m[1]), text: plain(m[2]) };
  });
  const reading = section('How to read the tables');
  const howToRead = bullets(reading).length
    ? bullets(reading).map(plain)
    : reading.flatMap((l) => plain(l).split(/(?<=[.?!]) (?=[A-Z])/));
  if (!known.length || !howToRead.length) throw new Error(`${LIMITATIONS_FILE}: an empty section`);
  return { source: LIMITATIONS_FILE, how_to_read: howToRead, known };
}

/** `text` with the one occurrence of `marker` replaced by `value`. Throws when the marker is missing or repeated. */
function fill(text, marker, value) {
  const parts = text.split(marker);
  if (parts.length !== 2) throw new Error(`${SITE_SOURCES.html} must hold ${marker} exactly once`);
  return parts[0] + value + parts[1];
}

/** The page: analysis/site/page.html with its style sheet, its script and the data written into it. */
export function renderSite(model = buildModel()) {
  const data = siteData(model);
  // "<" is escaped so that no string in the data can end the script element.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  let html = read(SITE_SOURCES.html);
  html = fill(html, '/*@css*/', read(SITE_SOURCES.css).trimEnd());
  html = fill(html, '/*@js*/', read(SITE_SOURCES.js).trimEnd());
  html = fill(html, '/*@data*/', json);
  return html;
}
