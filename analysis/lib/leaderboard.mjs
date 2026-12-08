// Builds the leaderboard model from records/ and renders every generated file:
//   experiments/<suite>/<YYYYMMDD>_<configuration>/{metadata.yaml, README.md, results/results.json}
//   experiments/README.md, experiments/leaderboard.json, docs/leaderboard.md
// Nothing is written here; analysis/scripts/build-leaderboard.mjs writes or
// checks the files, and analysis/test/leaderboard.test.mjs requires the
// committed files to equal what this module produces.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { BASELINE_SCAFFOLD, configurationOf, configurationSlug, loadDefinitions, roleLabel } from './configurations.mjs';
import { judgedSummary, loadJudging, primaryUnit, scoresFor } from './judged.mjs';
import {
  EXCLUDED, SUITES, configKeyOf, isEmptyPatch, isError, isResolved, isTimeout, lastRows, readRows, selectSuite, taskOf,
} from './selection.mjs';
import { BOOTSTRAP_B, BOOTSTRAP_SEED, mean, median, pairedDiff, resolvedRate, round, sum } from './stats.mjs';
import { toYaml } from './yaml.mjs';

export const GENERATOR = 'analysis/scripts/build-leaderboard.mjs';
export const RESULTS_SCHEMA = 'orchestrator-bench/results@1';
export const METADATA_SCHEMA = 'orchestrator-bench/entry-metadata@1';
export const LEADERBOARD_SCHEMA = 'orchestrator-bench/leaderboard@1';

/** Flag thresholds (analysis/README.md, "Flags"). */
export const MIN_TRIALS = 5; // Terminal-Bench's minimum trials per task
export const SMALL_TASKS = 20;
export const FEW_JUDGED_SETS = 10;

const PRICE_FILES = ['harness/config/prices.json', 'harness/swebench/prices.json'];

/** What each suite's tasks are and how they are graded (by reference only; no task text). */
const SUITE_INFO = {
  'swebench-pro-hard51': (rows) => ({
    task_source: {
      benchmark: 'SWE-bench Pro V2', repository: 'https://github.com/scaleapi/SWE-bench_Pro-os',
      version: setFile('hard-51').source.commit, subset: `HARD-51: the upstream list ${setFile('hard-51').source.list}, copied to tasks/sets/hard-51.json`,
      records_label: labels(rows),
    },
    tasks_in_suite: setFile('hard-51').tasks.length,
    grading: 'Patch replay: the run\'s patch is applied to a fresh container of the task image and the task\'s own tests/test.sh runs unchanged (local Docker, not Modal). Resolved: reward 1 and not void. harness/swebench/README.md lists the differences from the benchmark\'s locked protocol.',
  }),
  'swe-rebench': (rows) => ({
    task_source: {
      benchmark: 'SWE-rebench', repository: 'swe-rebench-leaderboard, as downloaded through Harbor',
      version: null, version_note: 'the download carries no version; records have benchmark.commit null', records_label: labels(rows),
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading: 'Patch replay in the task image with the task\'s tests, as for SWE-bench Pro. Resolved: reward 1 and not void.',
  }),
  long: (rows) => ({
    task_source: {
      benchmark: 'orchestrator-bench long tasks (this repository, tasks/long/)', repository: 'tasks/long/', version: commits(rows),
      version_note: 'benchmark.commit of the records: the long-tasks repository the tasks were written in', records_label: labels(rows),
      environment: 'each task runs in a SWE-bench Pro V2 task image (task.toml)',
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading: 'Patch replay in the task image with the task\'s own tests (tasks/long/<task>/tests). Resolved: reward 1 and not void.',
  }),
  session: (rows) => ({
    task_source: {
      benchmark: 'orchestrator-bench vague requests and scripted sessions (this repository, tasks/session/)', repository: 'tasks/session/', version: commits(rows),
      version_note: 'benchmark.commit of the records', records_label: labels(rows),
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading: 'End-state grade after the last scripted user turn: the task\'s hidden checks (tasks/session/<task>/tests). Resolved: final reward 1 and not void.',
  }),
  programbench: (rows) => ({
    task_source: {
      benchmark: 'ProgramBench', repository: 'https://github.com/facebookresearch/ProgramBench', version: commits(rows),
      image_tag: [...new Set(rows.map((r) => r.benchmark?.image_tag))].join(', '), records_label: labels(rows),
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading: 'programbench eval on the submitted tree: score is the share of hidden tests passed. Resolved: every hidden test passed (score 1) and not void. harness/programbench/README.md lists the differences from the baseline.',
  }),
  fixtures: (rows) => ({
    task_source: { benchmark: 'orchestrator-bench fixtures (this repository, tasks/fixtures/)', repository: 'tasks/fixtures/', version: null, version_note: 'see docs/reports/2026-11-29-fixture-study/' },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading: 'harness/lib/grade.mjs: a run passes when every primary check of its fixture passes (answer, scope, tests, protocol rules). Void: the run read evaluation internals.',
  }),
};

const setCache = new Map();
function setFile(name) {
  if (!setCache.has(name)) setCache.set(name, JSON.parse(readFileSync(join(BENCH_ROOT, 'tasks', 'sets', `${name}.json`), 'utf8')));
  return setCache.get(name);
}
const labels = (rows) => [...new Set(rows.map((r) => r.benchmark?.name).filter(Boolean))].sort().join(', ') || null;
const commits = (rows) => [...new Set(rows.map((r) => r.benchmark?.commit).filter(Boolean))].sort().join(', ') || null;

function priceTables() {
  const m = new Map();
  for (const f of PRICE_FILES) {
    const p = JSON.parse(readFileSync(join(BENCH_ROOT, f), 'utf8'));
    m.set(p.version, f);
  }
  return m;
}

const ymd = (iso) => iso.slice(0, 10);
const counts = (xs) => {
  const m = new Map();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
};
const pct = (x, dp = 1) => (x == null ? '—' : `${(x * 100).toFixed(dp)}%`);
const ciPct = (ci) => (ci ? `[${(ci[0] * 100).toFixed(1)}, ${(ci[1] * 100).toFixed(1)}]` : '[no interval]');
const usd = (x) => (x == null ? '—' : `$${x.toFixed(3)}`);
const signed = (x, f) => (x == null ? '—' : `${x >= 0 ? '+' : '−'}${f(Math.abs(x))}`);
const ppts = (x) => `${(x * 100).toFixed(1)} pts`;

// --- the model ---------------------------------------------------------------

function entryOf(suite, key, counted, all, voided, superseded, ctx) {
  const rows = counted.filter((r) => configKeyOf(r) === key);
  const arm = rows[0]?.arm ?? all.find((r) => configKeyOf(r) === key).arm;
  const session = rows[0]?.kind ? { kind: rows[0].kind, user: rows[0].user } : null;
  const configuration = configurationOf({ key, arm, rows, defs: ctx.defs, cfg: ctx.cfg, session });
  const date = ymd(rows.map((r) => r.ended_at ?? r.graded_at).sort().at(-1));
  const id = `${date.replace(/-/g, '')}_${configurationSlug(configuration)}`;

  const tasks = new Map();
  for (const r of rows) {
    const t = taskOf(r);
    if (!tasks.has(t)) tasks.set(t, { task: t, trials: 0, resolved: 0, run_ids: [] });
    const o = tasks.get(t); o.trials++; o.run_ids.push(r.run_id); if (isResolved(suite, r)) o.resolved++;
  }
  const perTask = [...tasks.values()].sort((a, b) => a.task.localeCompare(b.task));
  const trials = perTask.map((t) => t.trials);
  const rate = resolvedRate(perTask, `${suite.id}/${key}/resolved`);
  const costs = rows.map((r) => r.usage?.cost_usd_est).filter((x) => x != null);
  const assumedRuns = rows.filter((r) => (r.usage?.by_model_phase ?? []).some((m) => m.price_assumed));
  const aliases = [...new Set(assumedRuns.flatMap((r) => r.usage.by_model_phase.filter((m) => m.price_assumed).map((m) => `${m.model} priced as ${m.price_key}`)))].sort();
  const basisMissing = [...new Set(rows.flatMap((r) => (r.usage?.by_model_phase ?? []).flatMap((m) => m.cost_basis_missing ?? [])))].sort();
  const tables = counts(rows.map((r) => r.usage?.price_table ?? null));
  const dirty = rows.filter((r) => r.versions?.repo?.dirty === true).length;
  const noVersions = rows.filter((r) => !r.versions?.repo).length;
  const repoCommits = counts(rows.filter((r) => r.versions?.repo).map((r) => r.versions.repo.commit)).map(([commit, n]) => ({
    commit, runs: n, dirty_runs: rows.filter((r) => r.versions?.repo?.commit === commit && r.versions.repo.dirty).length,
  }));
  const programs = {};
  for (const p of ['pi', 't3', 'antigravity']) {
    const c = counts(rows.map((r) => r.versions?.[p]).filter(Boolean));
    if (c.length) programs[p] = Object.fromEntries(c);
  }
  const runIds = new Set(rows.map((r) => r.run_id));
  const judged = judgedSummary(ctx.judging, runIds);
  const primary = judged ? judged.units.find((u) => u.unit === judged.primary) : null;
  const allRows = all.filter((r) => configKeyOf(r) === key);
  const voidRows = voided.filter((r) => configKeyOf(r) === key);
  const supRows = superseded.filter((r) => configKeyOf(r) === key);

  const flags = [];
  if (Math.min(...trials) < MIN_TRIALS) flags.push({ code: 'trials', short: `${Math.min(...trials) === Math.max(...trials) ? Math.min(...trials) : `${Math.min(...trials)}–${Math.max(...trials)}`} trial${Math.max(...trials) > 1 ? 's' : ''}/task`, text: Math.min(...trials) === Math.max(...trials) ? `fewer than ${MIN_TRIALS} trials per task: ${trials[0]} on every task` : `fewer than ${MIN_TRIALS} trials per task: ${Math.min(...trials)} to ${Math.max(...trials)} (median ${median(trials)})` });
  if (Math.min(...trials) !== Math.max(...trials)) flags.push({ code: 'unequal-trials', short: 'unequal trials', text: `tasks have different numbers of counted runs (${Math.min(...trials)} to ${Math.max(...trials)}), so the run-level rate weights some tasks more than others; the task-averaged rate is ${pct(rate.macro.value)}` });
  if (perTask.length < SMALL_TASKS) flags.push({ code: 'tasks', short: `${perTask.length} task${perTask.length === 1 ? '' : 's'}`, text: `${perTask.length} task${perTask.length === 1 ? '' : 's'} (fewer than ${SMALL_TASKS})` });
  if (dirty) flags.push({ code: 'dirty', short: `dirty ${Math.round((dirty / rows.length) * 100)}%`, text: `${dirty} of ${rows.length} counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty)` });
  if (noVersions) flags.push({ code: 'no-commit', short: `${noVersions} runs no commit`, text: `${noVersions} of ${rows.length} counted runs record no harness commit (no versions.repo)` });
  if (assumedRuns.length) flags.push({ code: 'price', short: 'price assumed', text: `price assumed for ${assumedRuns.length} of ${rows.length} runs (${aliases.join('; ')})${basisMissing.length ? `; not counted in the cost: ${basisMissing.join(', ')}` : ''}` });
  if (!judged) flags.push({ code: 'judged', short: 'not judged', text: 'no judge scores' });
  else if (primary.sets < FEW_JUDGED_SETS) flags.push({ code: 'judged', short: `judged ${primary.sets} sets`, text: `judged on ${primary.sets} sets (fewer than ${FEW_JUDGED_SETS})` });
  for (const m of configuration.mismatches) flags.push({ code: 'mismatch', short: 'model/level mismatch', text: m });
  if (configuration.inferred.length) flags.push({ code: 'inferred', short: 'inferred field', text: `inferred: ${configuration.inferred.map((i) => i.field).join(', ')}` });

  const st = {
    tasks: perTask.length, runs: rows.length,
    trials_per_task: { min: Math.min(...trials), median: median(trials), max: Math.max(...trials) },
    resolved_runs: rate.resolved,
    resolved_rate_runs: { value: round(rate.micro.value), ci95: rate.micro.ci?.map((x) => round(x)) ?? null, method: rate.micro.method },
    resolved_rate_tasks: { value: round(rate.macro.value), ci95: rate.macro.ci?.map((x) => round(x)) ?? null, method: rate.macro.method },
    cost_usd: {
      mean_per_run: round(mean(costs), 4), median_per_run: round(median(costs), 4), total: round(sum(costs), 2), runs_with_cost: costs.length,
      price_tables: tables.map(([v, n]) => ({ version: v, file: ctx.prices.get(v) ?? null, runs: n })),
      price_assumed_runs: assumedRuns.length,
    },
    wall_clock_s: { median: round(median(rows.map((r) => r.wall_clock_ms / 1000)), 1), mean: round(mean(rows.map((r) => r.wall_clock_ms / 1000)), 1) },
    ...(suite.id === 'programbench' ? { score: { mean: round(mean(rows.map((r) => r.score)), 4), definition: 'share of hidden tests passed, mean over counted runs' } } : {}),
    judged: judged ? {
      rule: 'median overall score across the valid judgements of each set, then the mean over sets',
      primary: judged.primary, sets: primary.sets, mean: round(primary.mean, 2),
      units: judged.units.map((u) => ({ unit: u.unit, file: u.file, sets: u.sets, mean: round(u.mean, 2), judges: u.judges, reference_fix_shown: u.reference_fix_shown })),
    } : null,
  };
  return {
    suite: suite.id, id, dir: `experiments/${suite.id}/${id}`, date, key, configuration, rows, perTask, stats: st, flags,
    allRows, voidRows, supRows, runIds,
    harness: { programs, repoCommits, dirty, noVersions },
    price: { tables, assumedRuns: assumedRuns.length, aliases, basisMissing },
  };
}

function nearMatches(entries, pair, role, scaffold) {
  const want = pair.configuration[role];
  return entries.filter((e) => e.configuration.mode === 'single' && e.configuration.scaffold === scaffold && !e.configuration.scout
    && sameSession(e, pair) && (e.configuration.planner.model === want.model ? e.configuration.planner.thinking !== want.thinking : scaffold !== 'pi'))
    .map((e) => ({ entry: e.id, why: e.configuration.planner.model === want.model ? `same model at ${e.configuration.planner.thinking ?? 'an unset level'}, not ${want.thinking ?? 'the pair\'s level'}` : `another model (${e.configuration.planner.model}) in the same scaffold` }));
}
const sameSession = (a, b) => JSON.stringify(a.configuration.session ?? null) === JSON.stringify(b.configuration.session ?? null);

/** One pair-versus-single comparison, or a statement that there is no proper baseline. */
function compare(suite, entries, pair, role, judging) {
  const want = pair.configuration[role];
  const scaffold = BASELINE_SCAFFOLD[pair.configuration.scaffold];
  const label = role === 'planner' ? 'planner alone' : 'executor alone';
  const base = {
    suite: suite.id, pair: pair.id, pair_arm: pair.configuration.arm, baseline_role: label,
    wanted: `${want.model} at ${want.thinking ?? 'an unrecorded level'}, alone, in ${scaffold}${pair.configuration.session ? `, ${pair.configuration.session.kind} with a ${pair.configuration.session.user} user` : ''}`,
  };
  const found = want.thinking == null ? [] : entries.filter((e) => e.configuration.mode === 'single' && e.configuration.scaffold === scaffold && !e.configuration.scout
    && sameSession(e, pair) && e.configuration.planner.model === want.model && e.configuration.planner.thinking === want.thinking);
  if (found.length > 1) throw new Error(`${suite.id}: ${found.length} baselines for ${pair.id} (${label})`);
  if (!found.length) {
    return {
      ...base, baseline: null,
      reason: want.thinking == null ? `no proper baseline: the ${role}'s thinking level is not set or not recorded, so no single-model configuration can be matched to it` : `no proper baseline: no single-model configuration of ${want.model} at ${want.thinking} in ${scaffold} ran in this suite`,
      near_matches_not_used: nearMatches(entries, pair, role, scaffold),
    };
  }
  const b = found[0];
  const pt = new Map(pair.perTask.map((t) => [t.task, t]));
  const common = b.perTask.filter((t) => pt.has(t.task)).map((t) => t.task).sort();
  const costOf = (e, task) => mean(e.rows.filter((r) => taskOf(r) === task).map((r) => r.usage?.cost_usd_est).filter((x) => x != null));
  const bt = new Map(b.perTask.map((t) => [t.task, t]));
  const id = `${suite.id}/${pair.key}/${role}`;
  const res = pairedDiff(common.map((t) => ({ a: pt.get(t).resolved / pt.get(t).trials, b: bt.get(t).resolved / bt.get(t).trials })), `${id}/resolved`);
  const cost = pairedDiff(common.map((t) => ({ a: costOf(pair, t), b: costOf(b, t) })).filter((p) => p.a != null && p.b != null), `${id}/cost`);
  // Judged: per unit, the sets where both are candidates; the unit with most such sets is shown first.
  const sa = scoresFor(judging, pair.runIds); const sb = scoresFor(judging, b.runIds);
  const units = [];
  for (const [unit, ma] of sa) {
    const mb = sb.get(unit);
    if (!mb) continue;
    const sets = [...ma.keys()].filter((s) => mb.has(s)).sort();
    if (!sets.length) continue;
    const d = pairedDiff(sets.map((s) => ({ a: ma.get(s), b: mb.get(s) })), `${id}/judged/${unit}`);
    units.push({ unit, sets: d.n, pair: round(d.a, 2), baseline: round(d.b, 2), diff: round(d.diff, 2), ci95: d.ci?.map((x) => round(x, 2)) ?? null, excludes_zero: d.excludes_zero });
  }
  const primary = primaryUnit(new Map(units.map((u) => [u.unit, u.sets])));
  units.sort((x, y) => (x.unit === primary ? -1 : y.unit === primary ? 1 : 0));
  const notes = [];
  if (pair.configuration.bash_guard && b.configuration.bash_guard && pair.configuration.bash_guard !== b.configuration.bash_guard) notes.push(`bash guard: pair ${pair.configuration.bash_guard}, baseline ${b.configuration.bash_guard}`);
  if (common.length < 2) notes.push('fewer than two common tasks: no interval');
  return {
    ...base, baseline: b.id, baseline_arm: b.configuration.arm,
    common_tasks: common.length,
    runs_pair: pair.rows.filter((r) => common.includes(taskOf(r))).length,
    runs_baseline: b.rows.filter((r) => common.includes(taskOf(r))).length,
    resolved_rate: { pair: round(res.a), baseline: round(res.b), diff: round(res.diff), ci95: res.ci?.map((x) => round(x)) ?? null, excludes_zero: res.excludes_zero },
    cost_usd: { pair: round(cost.a), baseline: round(cost.b), diff: round(cost.diff), ci95: cost.ci?.map((x) => round(x)) ?? null, excludes_zero: cost.excludes_zero, tasks: cost.n },
    judged: units,
    notes,
  };
}

/** The whole model: suites with entries and comparisons, plus excluded rows. */
export function buildModel() {
  const judging = loadJudging();
  const prices = priceTables();
  const suites = [];
  for (const suite of SUITES) {
    const sel = selectSuite(suite);
    const { cfg, defs } = loadDefinitions(suite);
    const ctx = { cfg, defs, judging, prices };
    const keys = [...new Set(sel.counted.map(configKeyOf))];
    const lastAll = lastRows(sel.rows);
    const uncounted = [...new Set(lastAll.map(configKeyOf))].filter((k) => !keys.includes(k));
    if (uncounted.length) throw new Error(`${suite.id}: configurations with no counted run: ${uncounted.join(', ')}`);
    const entries = keys.map((k) => entryOf(suite, k, sel.counted, lastAll, sel.voided, sel.superseded, ctx));
    const ids = new Set();
    for (const e of entries) { if (ids.has(e.id)) throw new Error(`${suite.id}: two entries named ${e.id}`); ids.add(e.id); }
    entries.sort((a, b) => b.stats.resolved_rate_runs.value - a.stats.resolved_rate_runs.value || a.id.localeCompare(b.id));
    let rank = 0;
    entries.forEach((e, i) => { if (i === 0 || e.stats.resolved_rate_runs.value !== entries[i - 1].stats.resolved_rate_runs.value) rank = i + 1; e.rank = rank; });
    const comparisons = entries.filter((e) => e.configuration.mode === 'pair')
      .flatMap((p) => ['planner', 'executor'].map((role) => compare(suite, entries, p, role, judging)));
    for (const e of entries) e.comparisons = comparisons.filter((c) => c.pair === e.id);
    const info = SUITE_INFO[suite.id](sel.rows);
    suites.push({ suite, sel, entries, comparisons, info, rowsInFile: readRows(suite.records).length });
  }
  const excluded = EXCLUDED.map((x) => {
    const rows = readRows(x.records).filter(x.include);
    return { id: x.id, records: x.records, rows: rows.length, run_ids: new Set(rows.map((r) => r.run_id)).size, tasks: new Set(rows.map(taskOf)).size, arms: [...new Set(rows.map((r) => r.arm))].sort(), reason: x.reason };
  });
  return { suites, excluded };
}

// --- rendering -----------------------------------------------------------------

const thinkingCell = (c) => (c.executor ? `${c.planner.thinking ?? '—'} → ${c.executor.thinking ?? '—'}` : c.planner.thinking ?? '—');
const rateCell = (s) => `${pct(s.resolved_rate_runs.value)} ${ciPct(s.resolved_rate_runs.ci95)}`;
const judgedCell = (s) => (s.judged ? `${s.judged.mean.toFixed(2)} (${s.judged.sets} sets, ${s.judged.primary})` : '—');
const md = (s) => String(s).replace(/\|/g, '\\|');

function entryMetadata(s, e) {
  const c = e.configuration;
  return {
    schema: METADATA_SCHEMA,
    generated_by: GENERATOR,
    name: e.id,
    suite: { id: s.suite.id, title: s.suite.title, ...s.info, records_file: s.suite.records },
    configuration: {
      arm: c.arm, defined_in: c.defined_in, scaffold: c.scaffold, scaffold_display: c.scaffold_display, harness: c.harness, mode: c.mode,
      model: c.model, planner: c.planner, executor: c.executor, ...(c.scout ? { scout: c.scout } : {}), ...(c.session ? { session: c.session } : {}),
      bash_guard: c.bash_guard, ...(c.bash_guard_observed ? { bash_guard_observed: c.bash_guard_observed } : {}), prompt_version: c.prompt_version,
      ...(c.skill_version_defined != null ? { skill_version_defined: c.skill_version_defined, skill_version_observed: c.skill_version_observed } : {}),
      setup: c.setup, inferred: c.inferred, observed: c.observed, mismatches: c.mismatches,
    },
    attempts: 'pass@1: each run is one attempt; repeated runs of a task are independent trials, never best-of-k',
    trials_per_task: e.stats.trials_per_task,
    grading: s.info.grading,
    harness: {
      repo_commits_note: 'versions.repo of the records: the repository that held both the harness and the extension when the run was made',
      repo_commits: e.harness.repoCommits, runs_dirty: e.harness.dirty, runs_without_commit: e.harness.noVersions, runs: e.rows.length,
      program_versions: e.harness.programs,
    },
    price_basis: {
      label: 'estimate at list prices, USD per million tokens',
      tables: e.stats.cost_usd.price_tables,
      price_assumed: e.price.assumedRuns > 0, price_assumed_runs: e.price.assumedRuns, assumed_prices: e.price.aliases, not_counted: e.price.basisMissing,
    },
    date: e.date, date_rule: 'the latest ended_at among the counted runs (UTC)',
    selection: { rule: 'records/SELECTION.md', code: 'analysis/lib/selection.mjs' },
    assets: {
      records: s.suite.records, run_ids: 'results/results.json (completed_ids)',
      judging: e.stats.judged ? [...new Set(e.stats.judged.units.map((u) => u.file))] : [],
      trajectories: 'none published', patches: 'none published; the records carry each patch\'s size and sha256 only',
    },
    flags: e.flags.map((f) => f.text),
  };
}

function entryResults(s, e) {
  const suite = s.suite;
  const counted = e.rows;
  const ids = (rs) => rs.map((r) => r.run_id).sort();
  const unresolved = counted.filter((r) => !isResolved(suite, r));
  const submittedTasks = [...new Set(e.allRows.map(taskOf))].sort();
  return {
    schema: RESULTS_SCHEMA, generated_by: GENERATOR, suite: suite.id, entry: e.id, configuration: e.key,
    selection: {
      rule: 'records/SELECTION.md', code: 'analysis/lib/selection.mjs', records: suite.records,
      run_ids_in_records: e.allRows.length, superseded_by_version: e.supRows.length,
    },
    unit_note: 'A run is one agent session on one task. *_runs count runs and *_ids list run ids; *_instances count tasks. Void runs are left out of completed. Timeouts and empty patches are completed runs graded on their patch: an empty patch is unresolved, a timed-out run whose saved patch passes is resolved.',
    total_instances: s.info.tasks_in_suite,
    submitted_instances: submittedTasks.length,
    completed_instances: e.perTask.length,
    submitted_runs: e.allRows.length,
    completed_runs: counted.length,
    resolved_runs: counted.length - unresolved.length,
    unresolved_runs: unresolved.length,
    void_runs: e.voidRows.length,
    superseded_runs: e.supRows.length,
    timeout_runs: counted.filter(isTimeout).length,
    empty_patch_runs: counted.filter(isEmptyPatch).length,
    error_runs: counted.filter(isError).length,
    submitted_instance_ids: submittedTasks,
    completed_instance_ids: e.perTask.map((t) => t.task),
    submitted_ids: ids(e.allRows),
    completed_ids: ids(counted),
    resolved_ids: ids(counted.filter((r) => isResolved(suite, r))),
    unresolved_ids: ids(unresolved),
    void_ids: ids(e.voidRows),
    superseded_ids: ids(e.supRows),
    timeout_ids: ids(counted.filter(isTimeout)),
    empty_patch_ids: ids(counted.filter(isEmptyPatch)),
    error_ids: ids(counted.filter(isError)),
    per_task: Object.fromEntries(e.perTask.map((t) => [t.task, { trials: t.trials, resolved: t.resolved, run_ids: [...t.run_ids].sort() }])),
    statistics: e.stats,
    flags: e.flags.map((f) => ({ code: f.code, text: f.text })),
    ...(e.configuration.mode === 'pair' ? { paired_comparisons: e.comparisons } : {}),
  };
}

const ciNum = (ci, dp) => (ci ? `[${ci[0].toFixed(dp)}, ${ci[1].toFixed(dp)}]` : '[no interval]');

function comparisonSentence(c) {
  if (!c.baseline) return `Against ${c.baseline_role} (${c.wanted}): ${c.reason}.${c.near_matches_not_used.length ? ` Not substituted: ${c.near_matches_not_used.map((n) => `${n.entry} (${n.why})`).join('; ')}.` : ''}`;
  const r = c.resolved_rate;
  const j = c.judged[0];
  const zero = (x) => (x.ci95 == null ? 'no interval' : x.excludes_zero ? 'the interval excludes zero' : 'the interval includes zero');
  return `Against ${c.baseline_role} ([${c.baseline}](../${c.baseline}/README.md)), on the ${c.common_tasks} task${c.common_tasks === 1 ? '' : 's'} both ran (${c.runs_pair} and ${c.runs_baseline} runs): resolved ${pct(r.pair)} vs ${pct(r.baseline)}, difference ${signed(r.diff, ppts)} ${ciPct(r.ci95)} (${zero(r)}); mean cost ${usd(c.cost_usd.pair)} vs ${usd(c.cost_usd.baseline)}, difference ${signed(c.cost_usd.diff, usd)} ${ciNum(c.cost_usd.ci95, 3)} (${zero(c.cost_usd)})`
    + `${j ? `; judged ${j.pair.toFixed(2)} vs ${j.baseline.toFixed(2)} on ${j.sets} common set${j.sets === 1 ? '' : 's'} of ${j.unit}, difference ${signed(j.diff, (x) => x.toFixed(2))} ${ciNum(j.ci95, 2)} (${zero(j)})` : '; no common judged sets'}.${c.notes.length ? ` Note: ${c.notes.join('; ')}.` : ''}`;
}

function entryReadme(s, e) {
  const c = e.configuration; const st = e.stats;
  const role = (r) => `\`${r.model}\`, thinking ${r.thinking ?? 'not recorded'}`;
  const L = [];
  L.push(`# ${s.suite.title}: ${c.model}${c.executor ? ' (pair)' : ''}`, '');
  L.push(`Generated by \`${GENERATOR}\` from \`${s.suite.records}\`. Do not edit; run \`npm run build:leaderboard\`.`, '');
  L.push('## Configuration', '');
  L.push(`- Scaffold: ${c.scaffold_display} (arm \`${c.arm}\`, defined in \`${c.defined_in}\`).`);
  L.push(`- Mode: ${c.mode}.`);
  L.push(`- ${c.executor ? 'Planner' : 'Model'}: ${role(c.planner)}.`);
  if (c.executor) L.push(`- Executor: ${role(c.executor)}.`);
  if (c.scout) L.push(`- Scout phase first: \`${c.scout.model}\`, thinking ${c.scout.thinking}, at most ${c.scout.timeout_sec} s.`);
  if (c.session) L.push(`- Session kind: ${c.session.kind}; scripted user: ${c.session.user}.`);
  if (c.bash_guard) L.push(`- Bash guard: ${c.bash_guard}.`);
  for (const i of c.inferred) L.push(`- Inferred \`${i.field}\`: ${i.source}.`);
  L.push('');
  L.push('## Results', '');
  L.push(`- Tasks: ${st.tasks} of ${s.info.tasks_in_suite} in the suite. Counted runs: ${st.runs}; ${st.trials_per_task.min === st.trials_per_task.max ? `${st.trials_per_task.min} trial${st.trials_per_task.min === 1 ? '' : 's'} per task` : `trials per task ${st.trials_per_task.min} to ${st.trials_per_task.max} (median ${st.trials_per_task.median})`}.`);
  L.push(`- Resolved: ${st.resolved_runs} of ${st.runs} runs, ${pct(st.resolved_rate_runs.value)} ${ciPct(st.resolved_rate_runs.ci95)} (95%, ${st.resolved_rate_runs.method}); averaged over tasks ${pct(st.resolved_rate_tasks.value)} ${ciPct(st.resolved_rate_tasks.ci95)}.`);
  if (st.score) L.push(`- Mean score (share of hidden tests passed): ${(st.score.mean * 100).toFixed(1)}%.`);
  L.push(`- Mean cost per run: ${usd(st.cost_usd.mean_per_run)} (${st.cost_usd.price_tables.map((t) => `price table ${t.version}${t.file ? `, \`${t.file}\`` : ''}`).join('; ')}${e.price.assumedRuns ? `; price assumed for ${e.price.assumedRuns} of ${st.runs} runs` : ''}).`);
  L.push(`- Wall clock per run: median ${st.wall_clock_s.median} s, mean ${st.wall_clock_s.mean} s.`);
  if (st.judged) L.push(`- Judged: ${st.judged.mean.toFixed(2)} on ${st.judged.sets} sets of ${st.judged.primary} (median across judgements per set, then mean).${st.judged.units.length > 1 ? ` Also: ${st.judged.units.filter((u) => u.unit !== st.judged.primary).map((u) => `${u.mean.toFixed(2)} on ${u.sets} sets of ${u.unit}`).join('; ')}.` : ''}`);
  else L.push('- Judged: no judge scores.');
  if (e.voidRows.length) L.push(`- Void runs left out: ${e.voidRows.length}.`);
  if (e.supRows.length) L.push(`- Runs of a superseded version left out: ${e.supRows.length}.`);
  L.push('');
  L.push('## Facts that limit these numbers', '');
  if (e.flags.length) for (const f of e.flags) L.push(`- ${f.text[0].toUpperCase()}${f.text.slice(1)}.`);
  else L.push('- None of the flagged conditions applies.');
  L.push('');
  if (c.mode === 'pair') {
    L.push('## Against each model alone', '');
    for (const cmp of e.comparisons) L.push(`- ${comparisonSentence(cmp)}`);
    L.push('');
  }
  L.push('## Files', '');
  L.push('- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.');
  L.push('- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.');
  L.push(`- Records: [\`${s.suite.records}\`](${'../'.repeat(3)}${s.suite.records}). Definitions: [analysis/README.md](${'../'.repeat(3)}analysis/README.md#statistics).`);
  L.push('');
  return L.join('\n');
}

function leaderboardJson(model) {
  return {
    schema: LEADERBOARD_SCHEMA, generated_by: GENERATOR,
    definitions: 'analysis/README.md#statistics',
    bootstrap: { resamples: BOOTSTRAP_B, seed: BOOTSTRAP_SEED, level: 0.95 },
    thresholds: { min_trials_per_task: MIN_TRIALS, small_task_count: SMALL_TASKS, few_judged_sets: FEW_JUDGED_SETS },
    suites: model.suites.map((s) => ({
      id: s.suite.id, title: s.suite.title, records: s.suite.records, tasks_in_suite: s.info.tasks_in_suite,
      counted_runs: s.sel.counted.length, void_runs: s.sel.voided.length, superseded_runs: s.sel.superseded.length, earlier_rows: s.sel.earlierRows,
      entries: s.entries.map((e) => ({
        rank: e.rank, entry: e.id, path: e.dir, arm: e.configuration.arm, scaffold: e.configuration.scaffold, mode: e.configuration.mode,
        planner: roleLabel(e.configuration.planner), executor: roleLabel(e.configuration.executor),
        ...(e.configuration.session ? { session: e.configuration.session } : {}),
        tasks: e.stats.tasks, runs: e.stats.runs, trials_per_task: e.stats.trials_per_task,
        resolved_runs: e.stats.resolved_runs, resolved_rate_runs: e.stats.resolved_rate_runs, resolved_rate_tasks: e.stats.resolved_rate_tasks,
        mean_cost_usd: e.stats.cost_usd.mean_per_run, price_tables: e.stats.cost_usd.price_tables.map((t) => t.version), price_assumed: e.price.assumedRuns > 0,
        judged: e.stats.judged ? { mean: e.stats.judged.mean, sets: e.stats.judged.sets, unit: e.stats.judged.primary } : null,
        date: e.date, flags: e.flags.map((f) => f.code),
      })),
      comparisons: s.comparisons,
    })),
    excluded: model.excluded,
  };
}

function leaderboardMd(model) {
  const L = [];
  L.push('# Leaderboard', '');
  L.push(`Generated by \`${GENERATOR}\` (\`npm run build:leaderboard\`) from the published records. Do not edit by hand. Each row links to its entry under [\`experiments/\`](../experiments/README.md); [\`experiments/leaderboard.json\`](../experiments/leaderboard.json) holds the same numbers. The statistics and flags are defined in [analysis/README.md](../analysis/README.md#statistics); which runs count is [records/SELECTION.md](../records/SELECTION.md).`, '');
  L.push('Ranked by the share of counted runs resolved (ties share a rank). The interval is 95%. The task average weights every task equally and differs from the run share when tasks have different numbers of runs. Costs are estimates at list prices. "Judged" is the mean over judged sets of the median judge score per set (0–10), with the number of sets and the judging unit; scores from different units are not on a common scale. Flags state the facts that limit each row.', '');
  for (const s of model.suites) {
    L.push(`## ${s.suite.title}`, '');
    const src = s.info.task_source;
    L.push(`${s.info.tasks_in_suite} tasks; task source: ${src.benchmark}${src.version ? ` (${src.version.length === 40 ? src.version.slice(0, 7) : src.version})` : ''}. ${s.sel.counted.length} counted runs from \`${s.suite.records}\`${s.sel.voided.length ? `; ${s.sel.voided.length} void runs left out` : ''}${s.sel.superseded.length ? `; ${s.sel.superseded.length} runs of superseded versions left out` : ''}${s.sel.earlierRows ? `; ${s.sel.earlierRows} earlier rows of re-graded run ids left out` : ''}.`, '');
    L.push('| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, runs [95%] | % resolved, task average | Mean cost | Judged | Date | Flags |');
    L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const e of s.entries) {
      const c = e.configuration;
      const name = `[${c.planner.model}](../${e.dir}/README.md)`;
      L.push(`| ${e.rank} | ${c.scaffold}${c.session ? ` (${c.session.kind}, ${c.session.user})` : ''}${c.scout ? ' + scout' : ''} | ${c.mode} | ${name} | ${c.executor ? md(c.executor.model) : '—'} | ${thinkingCell(c)} | ${e.stats.tasks} | ${e.stats.runs} | ${rateCell(e.stats)} | ${pct(e.stats.resolved_rate_tasks.value)} | ${usd(e.stats.cost_usd.mean_per_run)}${e.price.assumedRuns ? ' (assumed price)' : ''} | ${judgedCell(e.stats)} | ${e.date} | ${e.flags.map((f) => f.short).join('; ')} |`);
    }
    L.push('');
    if (s.suite.id === 'swebench-pro-hard51') {
      const p = model.excluded.find((x) => x.id === 'swebench-pro-pilot');
      L.push(`Not in this table: ${p.rows} rows (${p.run_ids} run ids) of SWE-bench Pro tasks outside HARD-51, in the same records file. ${p.reason}`, '');
    }
    if (s.suite.id === 'fixtures') {
      const h = model.excluded.find((x) => x.id === 'fixtures-h2h');
      L.push(`Not in this table: \`${h.records}\`, ${h.rows} runs of ${h.arms.map((a) => `\`${a}\``).join(', ')}. ${h.reason}`, '');
    }
  }
  L.push('## Pair versus each model alone', '');
  L.push('For every pair configuration: its planner model alone and its executor model alone, at the same thinking level and in the matching single-model scaffold of the same suite, on the tasks both ran. Differences are pair minus single. Resolved and cost differences are means over common tasks of per-task values, with a paired bootstrap over tasks; the judged difference is over judged sets both appear in. "Excludes zero" names the differences whose 95% interval excludes zero. A missing baseline is stated, never replaced by a near match.', '');
  L.push('| Suite | Pair | Against | Baseline | Common tasks | Runs (pair / single) | Resolved, pair vs single | Δ resolved [95%] | Δ mean cost [95%] | Δ judged [95%] (sets, unit) | Excludes zero |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of model.suites) {
    for (const c of s.comparisons) {
      const pair = s.entries.find((e) => e.id === c.pair);
      const pairCell = `${pair.configuration.scaffold}: [${roleLabel(pair.configuration.planner)} → ${roleLabel(pair.configuration.executor)}](../${pair.dir}/README.md)${pair.configuration.session ? ` (${pair.configuration.session.kind}, ${pair.configuration.session.user})` : ''}`;
      if (!c.baseline) {
        L.push(`| ${s.suite.id} | ${pairCell} | ${c.baseline_role} | none: ${md(c.reason.replace(/^no proper baseline: /, ''))}${c.near_matches_not_used.length ? `; not substituted: ${c.near_matches_not_used.map((n) => `\`${n.entry}\``).join(', ')}` : ''} | — | — | — | — | — | — | — |`);
        continue;
      }
      const base = s.entries.find((e) => e.id === c.baseline);
      const r = c.resolved_rate; const k = c.cost_usd; const j = c.judged[0];
      const ex = [r.excludes_zero ? 'resolved' : null, k.excludes_zero ? 'cost' : null, j?.excludes_zero ? 'judged' : null].filter(Boolean);
      const ci = (x, f) => (x.ci95 ? ` [${f(x.ci95[0])}, ${f(x.ci95[1])}]` : ' [no interval]');
      L.push(`| ${s.suite.id} | ${pairCell} | ${c.baseline_role} | ${base.configuration.scaffold}: [${roleLabel(base.configuration.planner)}](../${base.dir}/README.md) | ${c.common_tasks} | ${c.runs_pair} / ${c.runs_baseline} | ${pct(r.pair)} vs ${pct(r.baseline)} | ${signed(r.diff, ppts)}${ci(r, (x) => (x * 100).toFixed(1))} | ${signed(k.diff, usd)}${ci(k, (x) => x.toFixed(3))} | ${j ? `${signed(j.diff, (x) => x.toFixed(2))}${ci(j, (x) => x.toFixed(2))} (${j.sets}, ${j.unit})` : '—'} | ${ex.length ? ex.join(', ') : 'none'} |`);
    }
  }
  L.push('');
  L.push('## Not in the leaderboard', '');
  for (const x of model.excluded) L.push(`- \`${x.records}\`${x.id === 'swebench-pro-pilot' ? ' (rows with `hard51: false`)' : ''}: ${x.rows} rows, ${x.run_ids} run ids, ${x.tasks} tasks, arms ${x.arms.map((a) => `\`${a}\``).join(', ')}. ${x.reason}`);
  L.push('');
  L.push('## Flags', '');
  L.push(`- \`N trial(s)/task\`: fewer than ${MIN_TRIALS} counted runs per task (Terminal-Bench requires at least ${MIN_TRIALS}).`);
  L.push(`- \`N tasks\`: fewer than ${SMALL_TASKS} tasks.`);
  L.push('- `unequal trials`: tasks have different numbers of counted runs, so the run share and the task average differ.');
  L.push('- `dirty N%`: share of counted runs made from a harness checkout with uncommitted changes (`versions.repo.dirty`); `runs no commit`: runs that record no harness commit.');
  L.push('- `price assumed`: some model in the run has no list price of its own and is priced as another model; Antigravity logs also lack cache-write counts.');
  L.push(`- \`not judged\` / \`judged N sets\`: no judge scores, or fewer than ${FEW_JUDGED_SETS} judged sets in the unit shown.`);
  L.push('- `model/level mismatch`: the records show a model or thinking level other than the definition\'s; `inferred field`: a configuration field no definition states (see the entry).');
  L.push('');
  return L.join('\n');
}

function experimentsReadme(model) {
  const L = [];
  L.push('# Experiments', '');
  L.push(`Generated by \`${GENERATOR}\` (\`npm run build:leaderboard\`). Do not edit by hand.`, '');
  L.push('One directory per configuration per suite, after the layout of SWE-bench\'s `experiments` repository: `<suite>/<YYYYMMDD>_<configuration>/` with `metadata.yaml`, `README.md` and `results/results.json`. The date is that of the last counted run. A configuration is a scaffold, a mode (single or pair), and the planner and executor models with their thinking levels. The ranked tables are in [docs/leaderboard.md](../docs/leaderboard.md) and [`leaderboard.json`](leaderboard.json).', '');
  L.push('| Suite | Entries | Counted runs | Records |');
  L.push('|---|---|---|---|');
  for (const s of model.suites) L.push(`| \`${s.suite.id}\` | ${s.entries.length} | ${s.sel.counted.length} | [\`${s.suite.records}\`](../${s.suite.records}) |`);
  L.push('');
  L.push('Records that have no entry:', '');
  for (const x of model.excluded) L.push(`- \`${x.records}\`${x.id === 'swebench-pro-pilot' ? ' (rows with `hard51: false`)' : ''}: ${x.reason}`);
  L.push('');
  return L.join('\n');
}

/** Every generated file: Map repository-relative path -> text. */
export function renderAll(model = buildModel()) {
  const files = new Map();
  const json = (o) => JSON.stringify(o, null, 2) + '\n';
  for (const s of model.suites) {
    for (const e of s.entries) {
      files.set(`${e.dir}/metadata.yaml`, `# Generated by ${GENERATOR} from records/. Do not edit.\n${toYaml(entryMetadata(s, e))}`);
      files.set(`${e.dir}/README.md`, entryReadme(s, e));
      files.set(`${e.dir}/results/results.json`, json(entryResults(s, e)));
    }
  }
  files.set('experiments/README.md', experimentsReadme(model));
  files.set('experiments/leaderboard.json', json(leaderboardJson(model)));
  files.set('docs/leaderboard.md', leaderboardMd(model));
  return files;
}
