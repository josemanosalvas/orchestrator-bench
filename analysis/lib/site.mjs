// The results page: site/index.html, one self-contained file (no network
// request, no dependency) made of the shell, the parts, the fonts and the
// provider marks in analysis/site/ and the data below. The data is the
// leaderboard's own model, so every number on the page is the one in
// experiments/leaderboard.json; this module only adds what the charts need
// and the JSON leaves out (per-task outcomes, cost per task and its split by
// role, tokens, the judging unit a task set is ranked by, wall clock, the text
// of each flag), where a planner's cost goes
// (analysis/planner-cost/), and the exploratory prompt study that the verdict
// shows as a row of its own (analysis/lib/prompt-study.mjs).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { buildModel, isHeadline, leaderboardJson } from './leaderboard.mjs';
import { listedEntries } from './configurations.mjs';
import { loadJudging } from './judged.mjs';
import { COUNCIL, promptStudy } from './prompt-study.mjs';
import { batchesOf } from './ranking.mjs';
import { taskOf } from './selection.mjs';
import { mean, round } from './stats.mjs';

export const SITE_GENERATOR = 'analysis/scripts/build-site.mjs';
export const SITE_SCHEMA = 'orchestrator-bench/site@1';
export const SITE_FILE = 'site/index.html';
/** The parts of the page, in the order they are concatenated: core first, because the others use its `OB`, and boot last. */
const PARTS = ['core', 'split', 'header', 'suites', 'leaderboard', 'scatter', 'compare', 'tasks', 'results', 'method'];
const part = (name, type) => `analysis/site/parts/${name}.${type}`;
export const SITE_SOURCES = {
  html: 'analysis/site/page.html',
  css: PARTS.map((p) => part(p, 'css')),
  js: [...PARTS, 'boot'].map((p) => part(p, 'js')),
};
/** Embedded fonts: latin subsets, licensed under the SIL OFL 1.1 (analysis/site/fonts/). */
export const SITE_FONTS = [
  { family: 'Newsreader', weight: '400', file: 'analysis/site/fonts/newsreader-latin.woff2' },
  { family: 'Inter', weight: '400 600', file: 'analysis/site/fonts/inter-latin.woff2' },
  { family: 'JetBrains Mono', weight: '400 600', file: 'analysis/site/fonts/jetbrains-mono-latin.woff2' },
];
export const REPOSITORY_URL = 'https://github.com/josemanosalvas/orchestrator-bench';
/** The providers' logos, embedded once and drawn by `OB.mark`. Sources and trademarks: THIRD_PARTY_NOTICES.md. */
export const SITE_MARKS = {
  anthropic: 'analysis/site/marks/anthropic.svg',
  openai: 'analysis/site/marks/openai.svg',
  google: 'analysis/site/marks/google.svg',
};
/** Names short enough for the suite selector or an axis label. A suite without one keeps its title. */
export const SUITE_SHORT = {
  'swebench-pro-hard51': 'HARD-51',
  'swe-rebench': 'SWE-rebench',
  'swe-rebench-hard17': 'SWE-rebench hard',
  'swe-rebench-varying14': 'SWE-rebench varying',
  long: 'Long tasks',
  session: 'Sessions',
  programbench: 'ProgramBench',
  fixtures: 'Fixtures',
};
/** How each suite is graded, in a few words. The full rule is the suite's `grading`. */
const GRADED_BY = {
  'swebench-pro-hard51': 'task tests',
  'swe-rebench': 'task tests',
  'swe-rebench-hard17': 'task tests',
  'swe-rebench-varying14': 'task tests',
  long: 'task tests',
  session: 'hidden checks',
  programbench: 'hidden tests',
  fixtures: 'fixture checks',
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

// In the order the work happens: a scout before the model alone, a planner before its executor.
const PHASES = ['scout', 'solo', 'planner', 'executor'];
const inOrder = (names) => {
  const at = (k) => (PHASES.indexOf(k) < 0 ? PHASES.length : PHASES.indexOf(k));
  return [...names].sort((a, b) => at(a) - at(b) || a.localeCompare(b, 'en'));
};

const priced = (rows) => rows.filter((r) => r.usage?.cost_usd_est != null);
/**
 * A mean per task: the runs of each task are averaged first, then the tasks, as the resolved share and the
 * pair-versus-single costs are. A task run more often than the others then weighs no more than they do.
 */
export function perTaskMean(rows, of) {
  const tasks = new Map();
  for (const r of rows) tasks.set(taskOf(r), [...(tasks.get(taskOf(r)) ?? []), of(r)]);
  return mean([...tasks.values()].map(mean));
}
/** The share of an entry's cost per task spent in each phase (planner, executor, solo, scout). */
function costSplit(rows) {
  const used = priced(rows);
  const names = inOrder(new Set(used.flatMap((r) => (r.usage.by_model_phase ?? []).map((p) => p.phase))));
  const by = names.map((k) =>
    perTaskMean(used, (r) =>
      (r.usage.by_model_phase ?? []).filter((p) => p.phase === k).reduce((n, p) => n + (p.cost_usd_est ?? 0), 0),
    ),
  );
  const total = by.reduce((a, b) => a + b, 0);
  return total ? Object.fromEntries(names.map((k, i) => [k, round(by[i] / total)])) : null;
}

/** The token types that add up to a run's total. Reasoning is a part of output, so it is not one of them. */
export const TOKEN_TYPES = ['uncached_input', 'cache_read', 'cache_write', 'output'];
/**
 * Mean tokens per task, over the runs that `cost_per_task_usd` averages: by type, in total, and the same for each
 * phase in `by_phase`. A type that some run did not report in full is null, never zero, and then there is no total.
 */
export function tokenUse(rows) {
  const used = priced(rows);
  if (!used.length) return null;
  const sumOf = (parts, field) => parts.reduce((n, p) => n + (p[field] ?? 0), 0);
  const over = (pick) => {
    const per = (field) =>
      used.every((r) => r.usage.availability?.[field] === true)
        ? perTaskMean(used, (r) => sumOf(pick(r), field))
        : null;
    const types = TOKEN_TYPES.map((t) => [t, per(t)]);
    const total = types.some(([, v]) => v == null) ? null : types.reduce((n, [, v]) => n + v, 0);
    const whole = (v) => (v == null ? null : Math.round(v));
    return {
      ...Object.fromEntries(types.map(([t, v]) => [t, whole(v)])),
      reasoning: whole(per('reasoning_output')),
      total: whole(total),
    };
  };
  const phases = inOrder(new Set(used.flatMap((r) => r.usage.by_model_phase.map((p) => p.phase))));
  return {
    ...over((r) => r.usage.by_model_phase),
    by_phase: Object.fromEntries(
      phases.map((k) => [k, over((r) => r.usage.by_model_phase.filter((p) => p.phase === k))]),
    ),
  };
}

export const PLANNER_PHASES_FILE = 'analysis/planner-cost/results/phases.csv';
/** The rows of the planner-cost study: one per source and pair, numbers as numbers. */
export function plannerPhaseRows(text = read(PLANNER_PHASES_FILE)) {
  const [head, ...lines] = text
    .trim()
    .split('\n')
    .map((l) => l.split(','));
  return lines.map((l) =>
    Object.fromEntries(head.map((k, i) => [k, ['source', 'planner', 'executor'].includes(k) ? l[i] : Number(l[i])])),
  );
}
/**
 * The study's row about one entry's runs, or null. A row pools every counted Pi run of a suite with the same models and
 * levels, but the study is not repeated for every new batch. So a row belongs to an entry when it has the number of runs
 * and the costs per run of the entry, or of one batch of a pooled entry. A row with fewer runs than an entry of one batch
 * also belongs to it (some runs lack telemetry) when no other entry of the suite has those models and levels. The page
 * states the number of runs wherever it is below the entry's.
 */
export function plannerPhasesOf(entry, entries, study) {
  const settings = (e) => {
    const { scaffold, planner, executor } = e.configuration;
    return scaffold === 'pi-plan-execute' && executor
      ? `${planner.model} ${planner.thinking}, ${executor.model} ${executor.thinking}`
      : null;
  };
  const mine = settings(entry);
  const row = mine && study.find((r) => r.source === entry.suite && `${r.planner}, ${r.executor}` === mine);
  if (!row) return null;
  const reported = (r, phase) =>
    (r.usage?.by_model_phase ?? [])
      .filter((p) => !phase || p.phase === phase)
      .reduce((n, p) => n + (p.reported_cost_usd ?? 0), 0);
  const about = ({ rows }) => {
    const same = (value, phase) => Math.abs(mean(rows.map((r) => reported(r, phase))) - value) < 0.00051;
    return row.runs === rows.length && same(row.usd_per_run) && same(row.planner_usd_per_run, 'planner');
  };
  const only =
    !entry.batches && row.runs < entry.rows.length && entries.filter((e) => settings(e) === mine).length === 1;
  return about(entry) || batchesOf(entry).some(about) || only ? row : null;
}

/**
 * The judging unit in which one task set's scores can be ranked, or null. Units had different judges, so a score compares
 * only inside one: the unit that scored the most ranked rows (all rows where nothing is ranked), then the one that is
 * the published unit of the most of them.
 */
export function judgedUnitOf(entries) {
  const ranked = entries.filter((e) => e.ranked),
    rows = ranked.length ? ranked : entries;
  const scored = (u) => rows.filter((e) => e.stats.judged?.units.some((x) => x.unit === u)).length,
    primary = (u) => rows.filter((e) => e.stats.judged?.primary === u).length;
  const units = [...new Set(rows.flatMap((e) => e.stats.judged?.units.map((u) => u.unit) ?? []))];
  return units.sort((a, b) => scored(b) - scored(a) || primary(b) - primary(a) || a.localeCompare(b, 'en'))[0] ?? null;
}

/** An entry's score in one unit as { unit, sets, mean }, or null where that unit did not judge it. */
const judgedScore = (e, unit) => {
  const u = e.stats.judged?.units.find((x) => x.unit === unit);
  return u ? { unit, sets: u.sets, mean: round(u.mean, 2) } : null;
};

/** Whether a coverage text such as "17/17" names every task of its task set. */
const fullCoverage = (text) => {
  const [a, b] = text.split('/').map(Number);
  return a === b;
};

const role = (r) => (r ? { provider: r.provider ?? null, model: r.model, thinking: r.thinking ?? null } : null);

/** What the pair-versus-single comparisons show, counted the way the README's results block counts them. */
export function comparisonSummary(suites) {
  const all = suites.flatMap((s) => s.comparisons);
  const matched = all.filter(isHeadline);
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
        positive: rows.filter((c) => c.resolved_rate.diff > 0).length,
        negative: rows.filter((c) => c.resolved_rate.diff < 0).length,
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
    scope:
      'a pair against a single-model configuration that matches exactly, where both completed every task of their suite',
    comparisons: matched.length,
    all_comparisons: all.length,
    without_baseline: all.filter((c) => !c.baseline).length,
    // Comparisons with a baseline inside a subset chosen from results: none is counted, whatever its coverage.
    posthoc_subset: suites
      .filter((s) => s.posthoc_subset_of)
      .flatMap((s) => s.comparisons)
      .filter((c) => c.baseline).length,
    planner_alone: one('planner alone'),
    executor_alone: one('executor alone'),
  };
}

const r4 = (x) => (x == null ? x : round(x));
const ci4 = (ci) => (ci ? ci.map(r4) : null);

/**
 * The prompt study for the page's verdict: each pair under the planner prompt that reads less against its planner
 * alone, in the fields of a leaderboard comparison that the verdict counts. These runs are exploratory: they
 * are in no suite and no count of `summary`.
 */
export function sitePromptStudy(study = promptStudy()) {
  const comparisons = study.pairs.flatMap((g) =>
    g.settings
      .filter((s) => s.setting === 'lean')
      .map((s) => ({
        pair: g.pair,
        baseline: g.single,
        baseline_role: 'planner alone',
        common_tasks: s.tasks,
        resolved_rate: {
          pair: r4(s.resolved_rate.pair),
          baseline: r4(s.resolved_rate.baseline),
          diff: r4(s.resolved_rate.diff),
          ci95: ci4(s.resolved_rate.ci95),
          excludes_zero: s.resolved_rate.excludes_zero,
          identical_on_every_task: s.resolved_rate.identical_on_every_task,
        },
        cost_usd: {
          pair: r4(s.cost_usd.pair),
          baseline: r4(s.cost_usd.baseline),
          diff: r4(s.cost_usd.diff),
          ci95: ci4(s.cost_usd.ci95),
          excludes_zero: s.cost_usd.excludes_zero,
          tasks: s.cost_usd.tasks,
        },
        judged: s.judged
          ? [
              {
                unit: COUNCIL,
                tasks: s.judged.tasks,
                preference: {
                  pair: r4(s.judged.share),
                  ci95: ci4(s.judged.ci95),
                  excludes_half: s.judged.excludes_half,
                },
              },
            ]
          : [],
      })),
  );
  return { report: study.report, setting: 'lean', exploratory: true, comparisons };
}

/** The page's data: experiments/leaderboard.json plus per-task outcomes and the fields the charts need. */
export function siteData(model = buildModel()) {
  const lb = leaderboardJson(model);
  const study = plannerPhaseRows();
  const version = JSON.parse(readFileSync(join(BENCH_ROOT, 'package.json'), 'utf8')).version;
  const runs = new Set();
  const tasks = new Set();
  const suites = model.suites.map((s, i) => {
    const out = lb.suites[i];
    if (out.id !== s.suite.id) throw new Error(`site: suite order differs at ${s.suite.id}`);
    // Tasks in the order of the first group that holds them, so a group's tasks sit together in the grid.
    const ids = [...new Set(s.groups.flatMap((g) => [...g.tasks].sort()))];
    for (const e of s.entries)
      for (const t of e.perTask)
        if (!ids.includes(t.task))
          throw new Error(`site: ${e.id} ran ${t.task}, which is in no task set of ${s.suite.id}`);
    const index = new Map(ids.map((t, k) => [t, k]));
    for (const e of s.entries) {
      for (const id of e.runIds) runs.add(`${s.suite.records}|${id}`);
    }
    for (const t of ids) tasks.add(`${s.suite.records}|${t}`);
    const judgedUnit = new Map(s.groups.map((g) => [g.id, judgedUnitOf(s.entries.filter((e) => e.group.id === g.id))]));
    const listed = listedEntries(s.entries);
    const entries = s.entries.map((e, k) => {
      const base = out.entries[k];
      if (base.entry !== e.id) throw new Error(`site: entry order differs at ${e.id}`);
      const c = e.configuration;
      const phases = plannerPhasesOf(e, s.entries, study);
      return {
        ...base,
        planner: role(c.planner),
        executor: role(c.executor),
        ...(c.scout ? { scout: role(c.scout) } : {}),
        scaffold_display: c.scaffold_display,
        group_title: e.group.title,
        // False for a row that the page shows only after "Show all".
        listed: listed.has(e),
        // Two decimals more than the leaderboard publishes: rounding 0.2255 again would print 22.6% for 22.549%.
        resolved_rate_tasks: { ...base.resolved_rate_tasks, value: round(e.stats.resolved_rate_tasks.value, 6) },
        // `mean_cost_usd` is the leaderboard's mean per run; the page shows this mean per task.
        cost_per_task_usd: round(perTaskMean(priced(e.rows), (r) => r.usage.cost_usd_est)),
        median_cost_usd: e.stats.cost_usd.median_per_run,
        total_cost_usd: e.stats.cost_usd.total,
        cost_split: costSplit(e.rows),
        ...(phases
          ? { planner_phases: { runs: phases.runs, reading: phases.reading, plan: phases.plan, review: phases.review } }
          : {}),
        tokens: tokenUse(e.rows),
        wall_clock_s: e.stats.wall_clock_s,
        ...(e.stats.score ? { score: e.stats.score.mean } : {}),
        judged_score: judgedScore(e, judgedUnit.get(e.group.id)),
        judged_units: e.stats.judged
          ? e.stats.judged.units.map((u) => ({
              unit: u.unit,
              sets: u.sets,
              mean: u.mean,
              judges: u.judges,
              reference_fix_shown: u.reference_fix_shown,
            }))
          : [],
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
        ...(c.baseline
          ? {
              baseline_posthoc: !!s.suite.posthoc || posthocEntry.has(c.baseline),
              baseline_full_coverage: fullCoverage(c.baseline_coverage),
            }
          : {}),
      })),
      task_source: s.info.task_source,
      grading: s.info.grading,
      graded_by: GRADED_BY[s.suite.id] ?? null,
      tasks: ids.map((id) => ({ id, ...taskLabel(id) })),
      task_sets: out.task_sets.map((g, k) => ({
        ...g,
        judged_unit: judgedUnit.get(g.id),
        task_indexes: [...s.groups[k].tasks].map((t) => index.get(t)).sort((a, b) => a - b),
      })),
      entries,
    };
  });
  const judging = [...loadJudging().values()];
  return {
    schema: SITE_SCHEMA,
    generated_by: SITE_GENERATOR,
    version,
    repository: REPOSITORY_URL,
    latest_run_date: suites
      .flatMap((s) => s.entries.map((e) => e.date))
      .sort()
      .at(-1),
    definitions: lb.definitions,
    bootstrap: lb.bootstrap,
    thresholds: lb.thresholds,
    totals: {
      suites: suites.length,
      posthoc_subsets: suites.filter((s) => s.posthoc_subset_of).length,
      // A configuration that ran in two suites has a row in each; `configurations` counts rows.
      distinct_configurations: new Set(suites.flatMap((s) => s.entries.map((e) => e.entry.replace(/^\d{8}_/, ''))))
        .size,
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
const plain = (md) =>
  md
    .replace(/ \(\[[^\]]+\]\([^)]*\)\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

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

const sources = (files) => files.map((f) => read(f).trimEnd()).join('\n');
const fontFaces = () =>
  SITE_FONTS.map(
    ({ family, weight, file }) =>
      `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${readFileSync(join(BENCH_ROOT, file)).toString('base64')}) format("woff2")}`,
  ).join('\n');

/** Each mark as a <symbol id="mark-provider">, without its title: the page names the model beside it. */
const markSymbols = () =>
  Object.entries(SITE_MARKS)
    .map(([id, file]) => {
      const m = /^<svg[^>]*\sviewBox="([^"]+)"[^>]*>(?:<title>[^<]*<\/title>)?([\s\S]*)<\/svg>\s*$/.exec(read(file));
      if (!m) throw new Error(`${file}: not a plain SVG with a viewBox`);
      return `<symbol id="mark-${id}" viewBox="${m[1]}">${m[2]}</symbol>`;
    })
    .join('');

/** The page: analysis/site/page.html with the fonts, the marks, the parts and the data written into it. */
export function renderSite(model = buildModel()) {
  const data = siteData(model);
  // "<" is escaped so that no string in the data can end the script element.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  let html = read(SITE_SOURCES.html);
  html = fill(html, '/*@fonts*/', fontFaces());
  html = fill(html, '<!--@marks-->', markSymbols());
  html = fill(html, '/*@css*/', sources(SITE_SOURCES.css));
  html = fill(html, '/*@js*/', sources(SITE_SOURCES.js));
  html = fill(html, '/*@data*/', json);
  return html;
}
