// Builds the leaderboard model from records/ and renders every generated file:
//   experiments/<suite>/<YYYYMMDD>_<configuration>/{metadata.yaml, README.md, results/results.json}
//   experiments/README.md, experiments/leaderboard.json, docs/leaderboard.md,
//   and the results block of README.md (between its two leaderboard comments)
// Nothing is written here; analysis/scripts/build-leaderboard.mjs writes or
// checks the files, and analysis/test/leaderboard.test.mjs requires the
// committed files to equal what this module produces.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { BASELINE_SCAFFOLD, configurationOf, configurationSlug, loadDefinitions, roleLabel } from './configurations.mjs';
import { judgedSummary, loadJudging, primaryUnit, scoresFor } from './judged.mjs';
import {
  EXCLUDED, PLANNED_RUNS, REBENCH_HARD17, SUITES, configKeyOf, sessionOf, isEmptyPatch, isError, isResolved, isTimeout, planOf, readRows, selectSuite, taskOf,
} from './selection.mjs';
import { BOOTSTRAP_B, BOOTSTRAP_SEED, mean, median, pairedDiff, resolvedRate, round, sum } from './stats.mjs';
import { recordVersions } from '../../harness/swebench/versions.mjs';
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
  'swe-rebench-hard17': (rows) => ({
    task_source: {
      benchmark: 'SWE-rebench', repository: 'swe-rebench-leaderboard, as downloaded through Harbor', version: null,
      version_note: 'the download carries no version; records have benchmark.commit null', records_label: labels(rows),
      subset: `post-hoc hard subset: ${REBENCH_HARD17.selection} (tasks/sets/swe-rebench-hard17.json)`,
    },
    tasks_in_suite: setFileAt(REBENCH_HARD17.tasksFile).tasks.length,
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
const setFileAt = (rel) => JSON.parse(readFileSync(join(BENCH_ROOT, rel), 'utf8'));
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

/**
 * The harness and extension commits of an entry's rows, in either record layout:
 * versions.repo (written while one repository held the harness and the extension)
 * or versions.harness and versions.extension (written after the harness left it).
 */
export function harnessVersions(rows) {
  const harnessOf = (r) => recordVersions(r)?.harness ?? null;
  const dirty = rows.filter((r) => harnessOf(r)?.dirty === true).length;
  const noVersions = rows.filter((r) => !harnessOf(r)?.commit).length;
  const repoCommits = counts(rows.filter((r) => harnessOf(r)?.commit).map((r) => harnessOf(r).commit)).map(([commit, n]) => ({
    commit, runs: n, dirty_runs: rows.filter((r) => harnessOf(r)?.commit === commit && harnessOf(r).dirty === true).length,
  }));
  const split = rows.filter((r) => recordVersions(r)?.layout === 'split');
  const extensionCommits = counts(split.map((r) => recordVersions(r).extension?.commit ?? null)).map(([commit, n]) => ({
    commit, runs: n, dirty_runs: split.filter((r) => recordVersions(r).extension?.commit === commit && recordVersions(r).extension.dirty === true).length,
  }));
  return { dirty, noVersions, repoCommits, split, extensionCommits };
}

function entryOf(suite, key, sel, ctx) {
  const { counted, considered: all, voided, superseded } = sel;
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
  const { dirty, noVersions, repoCommits, split, extensionCommits } = harnessVersions(rows);
  const programs = {};
  for (const p of ['pi', 't3', 'antigravity']) {
    const c = counts(rows.map((r) => r.versions?.[p]).filter(Boolean));
    if (c.length) programs[p] = Object.fromEntries(c);
  }
  const runIds = new Set(rows.map((r) => r.run_id));
  // Judges saw the last row of each run id; a run id whose counted row is an earlier attempt has no judgement of its own.
  const judged = judgedSummary(ctx.judging, new Set([...runIds].filter((id) => sel.judgeable.has(id))));
  const primary = judged ? judged.units.find((u) => u.unit === judged.primary) : null;
  const allRows = all.filter((r) => configKeyOf(r) === key);
  const voidRows = voided.filter((r) => configKeyOf(r) === key);
  const supRows = superseded.filter((r) => configKeyOf(r) === key);
  const mine = (x) => configKeyOf(x.row) === key;
  const setAside = {
    infrastructure: sel.rerunRows.filter((x) => mine(x) && x.kind === 'infrastructure').map((x) => x.row),
    rerunAfterAttempt: sel.rerunRows.filter((x) => mine(x) && x.kind === 'rerun-after-attempt').map((x) => x.row),
    regrades: sel.rerunRows.filter((x) => mine(x) && x.kind === 'regrade').length,
    outcomeDependent: sel.outcomeDependent.filter(mine),
  };

  const flags = [];
  if (Math.min(...trials) < MIN_TRIALS) flags.push({ code: 'trials', short: `${Math.min(...trials) === Math.max(...trials) ? Math.min(...trials) : `${Math.min(...trials)}–${Math.max(...trials)}`} trial${Math.max(...trials) > 1 ? 's' : ''}/task`, text: Math.min(...trials) === Math.max(...trials) ? `fewer than ${MIN_TRIALS} trials per task: ${trials[0]} on every task` : `fewer than ${MIN_TRIALS} trials per task: ${Math.min(...trials)} to ${Math.max(...trials)} (median ${median(trials)})` });
  if (Math.min(...trials) !== Math.max(...trials)) flags.push({ code: 'unequal-trials', short: 'unequal trials', text: `tasks have different numbers of counted runs (${Math.min(...trials)} to ${Math.max(...trials)}), so the run-level rate weights some tasks more than others; the task-averaged rate is ${pct(rate.macro.value)}` });
  if (perTask.length < SMALL_TASKS) flags.push({ code: 'tasks', short: `${perTask.length} task${perTask.length === 1 ? '' : 's'}`, text: `${perTask.length} task${perTask.length === 1 ? '' : 's'} (fewer than ${SMALL_TASKS})` });
  if (dirty) flags.push({ code: 'dirty', short: `dirty ${Math.round((dirty / rows.length) * 100)}%`, text: `${dirty} of ${rows.length} counted runs ran from a harness checkout with uncommitted changes (${split.length === 0 ? 'versions.repo.dirty' : split.length === rows.length ? 'versions.harness.dirty' : 'versions.repo.dirty or versions.harness.dirty'})` });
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
    allRows, voidRows, supRows, runIds, setAside,
    harness: { programs, repoCommits, dirty, noVersions, splitRuns: split.length, extensionCommits },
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

/**
 * Differences in conditions between a pair and its baseline that the model
 * records: scaffold beyond the plan-execute switch, bash guard, model or level
 * mismatches, inferred fields, assumed prices, uncommitted harness changes,
 * and judged units beyond the one shown.
 */
function conditionNotes(pair, b, units) {
  const P = pair.configuration; const B = b.configuration;
  const notes = [];
  // Pi baselines run the same program with the extension loaded and its loop off; any other baseline lacks the pair's addition.
  if (!(P.scaffold === 'pi-plan-execute' && B.scaffold === 'pi')) notes.push(`scaffolds differ: pair ${P.scaffold_display}, single ${B.scaffold_display}`);
  const guard = (c) => c.bash_guard ?? 'none recorded';
  if (guard(P) !== guard(B)) notes.push(`bash guard: pair ${guard(P)}, single ${guard(B)}`);
  for (const [side, c] of [['pair', P], ['single', B]]) {
    for (const m of c.mismatches) notes.push(`${side}: ${m}`);
    for (const i of c.inferred) notes.push(`${side}: ${i.field} inferred, not recorded (source in the entry's metadata.yaml)`);
  }
  for (const [s, e] of [['pair', pair], ['single', b]]) if (e.price.assumedRuns) notes.push(`${s}: price assumed for ${e.price.assumedRuns} of ${e.rows.length} runs`);
  const dirty = (e) => Math.round((100 * e.harness.dirty) / e.rows.length);
  if (dirty(pair) !== dirty(b)) notes.push(`harness checkout with uncommitted changes: pair ${dirty(pair)}% of runs, single ${dirty(b)}%`);
  if (units.length > 1) notes.push(`judged also on ${units.slice(1).map((u) => `${u.sets} set${u.sets === 1 ? '' : 's'} of ${u.unit} (Δ ${signed(u.diff, (x) => x.toFixed(2))})`).join(', ')}`);
  return notes;
}

/**
 * The baseline of a pair when more than one single-model configuration matches
 * it: the one from the pair's own planned run (records/SELECTION.md, rule 4), or,
 * for a pair outside any planned run, the one outside any planned run. The
 * configurations of one planned run ran together under one plan. Returns the
 * matches kept and those passed over.
 */
export function pickBaseline(pair, matched) {
  if (matched.length < 2) return { found: matched, passedOver: [] };
  const plan = planOf(pair.configuration.arm)?.id ?? null;
  const found = matched.filter((e) => (planOf(e.configuration.arm)?.id ?? null) === plan);
  if (!found.length) return { found: matched, passedOver: [] };
  return { found, passedOver: matched.filter((e) => !found.includes(e)) };
}

/** One pair-versus-single comparison, or a statement that there is no proper baseline. */
function compare(suite, entries, pair, role, judging) {
  const want = pair.configuration[role];
  const scaffold = BASELINE_SCAFFOLD[pair.configuration.scaffold];
  const label = role === 'planner' ? 'planner alone' : 'executor alone';
  const base = {
    suite: suite.id, pair: pair.id, pair_arm: pair.configuration.arm, baseline_role: label,
    pair_ranked: pair.ranked, pair_coverage: pair.coverage.text,
    wanted: `${want.model} at ${want.thinking ?? 'an unrecorded level'}, alone, in ${scaffold}${pair.configuration.session ? `, ${pair.configuration.session.kind} with a ${pair.configuration.session.user} user` : ''}`,
  };
  const matched = want.thinking == null ? [] : entries.filter((e) => e.configuration.mode === 'single' && e.configuration.scaffold === scaffold && !e.configuration.scout
    && sameSession(e, pair) && e.configuration.planner.model === want.model && e.configuration.planner.thinking === want.thinking);
  const { found, passedOver } = pickBaseline(pair, matched);
  if (found.length > 1) throw new Error(`${suite.id}: ${found.length} baselines for ${pair.id} (${label})`);
  if (!found.length) {
    return {
      ...base, baseline: null,
      reason: want.thinking == null ? `no proper baseline: the ${role}'s thinking level is not set or not recorded, so no single-model configuration can be matched to it` : `no proper baseline: no single-model configuration of ${want.model} at ${want.thinking} in ${scaffold} ran in this suite`,
      near_matches_not_used: nearMatches(entries, pair, role, scaffold),
      notes: [...pair.configuration.mismatches.map((m) => `pair: ${m}`), ...pair.configuration.inferred.map((i) => `pair: ${i.field} inferred, not recorded (source in the entry\'s metadata.yaml)`)],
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
  const notes = conditionNotes(pair, b, units);
  if (passedOver.length) notes.push(`baseline from ${planOf(pair.configuration.arm) ? `the pair's planned run (${planOf(pair.configuration.arm).id})` : 'outside any planned run, as the pair is'}; also matching, not used: ${passedOver.map((e) => e.id).join(', ')}`);
  if (common.length < 2) notes.push('fewer than two common tasks: no interval');
  // Post-hoc task sets (records/SELECTION.md, "Outcome-dependent runs"): a comparison must never include runs whose outcomes chose its tasks.
  for (const f of pair.group.flagged ?? []) {
    if (!common.length || !common.every((t) => f.tasks.has(t))) continue;
    for (const e of [pair, b]) if (f.selectedBy.includes(e.configuration.arm)) throw new Error(`${pair.id} vs ${b.id}: ${e.configuration.arm} chose the post-hoc set ${f.id}`);
    notes.push(`common tasks are the post-hoc ${f.id} set, chosen from outcomes of ${f.selectedBy.join(' and ')} (neither side)`);
  }
  for (const n of pair.group.posthoc?.nested ?? []) {
    const arms = [pair.configuration.arm, b.configuration.arm];
    if (arms.includes(n.arm) && arms.includes(n.selectedBy)) throw new Error(`${pair.id} vs ${b.id}: ${n.selectedBy} chose the tasks of ${n.arm}`);
    for (const [side, e] of [['pair', pair], ['single', b]]) if (e.configuration.arm === n.arm) notes.push(`${side} ran only the tasks on which ${n.selectedBy} did not resolve its run ${n.rep}`);
  }
  return {
    ...base, baseline: b.id, baseline_arm: b.configuration.arm, baseline_ranked: b.ranked, baseline_coverage: b.coverage.text,
    common_tasks: common.length,
    runs_pair: pair.rows.filter((r) => common.includes(taskOf(r))).length,
    runs_baseline: b.rows.filter((r) => common.includes(taskOf(r))).length,
    resolved_rate: { pair: round(res.a), baseline: round(res.b), diff: round(res.diff), ci95: res.ci?.map((x) => round(x)) ?? null, excludes_zero: res.excludes_zero },
    cost_usd: { pair: round(cost.a), baseline: round(cost.b), diff: round(cost.diff), ci95: cost.ci?.map((x) => round(x)) ?? null, excludes_zero: cost.excludes_zero, tasks: cost.n },
    judged: units,
    notes,
  };
}

/**
 * The task sets a suite is ranked over. HARD-51 is the set file; the session
 * suite is split by session kind, whose task lists do not overlap (the scripted
 * user is a configuration condition, not a task split); every other suite is
 * the tasks that appear in its records.
 */
const SESSION_KIND_TITLES = { vague: 'Vague requests', session: 'Scripted sessions' };
function taskGroups(suite, info, rows, entries) {
  if (suite.id === 'session') {
    const kinds = [...new Set(entries.map((e) => e.configuration.session.kind))].sort((a, b) => b.localeCompare(a));
    const groups = kinds.map((k) => ({
      id: `${suite.id}/${k}`, title: SESSION_KIND_TITLES[k] ?? k, kind: k,
      tasks: new Set(entries.filter((e) => e.configuration.session.kind === k).flatMap((e) => e.allRows.map(taskOf))),
      basis: `the tasks of kind "${k}" in the records`,
    }));
    const all = groups.flatMap((g) => [...g.tasks]);
    if (new Set(all).size !== all.length) throw new Error('session: task lists of different kinds overlap');
    for (const g of groups) g.members = entries.filter((e) => e.configuration.session.kind === g.kind);
    return groups;
  }
  if (suite.posthoc) {
    return [{
      id: suite.id, title: null, tasks: new Set(setFileAt(suite.posthoc.tasksFile).tasks), members: entries, posthoc: suite.posthoc,
      basis: suite.posthoc.tasksFile,
    }];
  }
  const tasks = suite.id === 'swebench-pro-hard51' ? new Set(setFile('hard-51').tasks) : new Set(rows.map(taskOf));
  if (tasks.size !== info.tasks_in_suite) throw new Error(`${suite.id}: task count ${tasks.size} != ${info.tasks_in_suite}`);
  return [{
    id: suite.id, title: null, tasks, members: entries,
    basis: suite.id === 'swebench-pro-hard51' ? 'tasks/sets/hard-51.json' : 'the tasks that appear in the records',
    flagged: (suite.flaggedTaskSets ?? []).map((f) => ({ ...f, tasks: new Set(setFileAt(f.tasksFile).tasks) })),
  }];
}

/**
 * Ranks one task set: entries that completed every task are ranked by the
 * resolved rate averaged over tasks (ties share a rank); the rest are partial
 * coverage, not ranked, ordered by task count then name, and labelled by task set.
 */
function rankGroup(suite, g) {
  for (const e of g.members) {
    const done = e.perTask.map((t) => t.task);
    const outside = done.filter((t) => !g.tasks.has(t));
    if (outside.length) throw new Error(`${e.id}: ${outside.length} tasks outside ${g.id}`);
    e.group = g;
    e.coverage = { tasks_run: done.length, tasks_in_suite: g.tasks.size, text: `${done.length}/${g.tasks.size}` };
    e.ranked = !g.posthoc && done.length === g.tasks.size;
    e.rank = null;
    e.taskSet = null;
  }
  const rate = (e) => e.stats.resolved_rate_tasks.value;
  const ranked = g.members.filter((e) => e.ranked).sort((a, b) => rate(b) - rate(a) || a.id.localeCompare(b.id));
  ranked.forEach((e, i) => { e.rank = i > 0 && rate(e) === rate(ranked[i - 1]) ? ranked[i - 1].rank : i + 1; });
  const partial = g.members.filter((e) => !e.ranked).sort((a, b) => b.coverage.tasks_run - a.coverage.tasks_run || a.id.localeCompare(b.id));
  // Task sets of the partial rows, A, B, ... in table order; equal sets share a label.
  const sets = [];
  for (const e of partial) {
    const key = e.perTask.map((t) => t.task).sort().join('\n');
    let s = sets.find((x) => x.key === key);
    if (!s) { s = { key, label: String.fromCharCode(65 + sets.length), tasks: new Set(key.split('\n')), entries: [] }; sets.push(s); }
    s.entries.push(e.id);
    e.taskSet = s.label;
  }
  // Facts about each set: which larger set holds it, and whether it was chosen from outcomes.
  const same = (a, b) => a.size === b.size && [...a].every((t) => b.has(t));
  const configTasks = (arm) => new Set(g.members.filter((e) => e.configuration.arm === arm).flatMap((e) => e.perTask.map((t) => t.task)));
  for (const s of sets) {
    const within = sets.find((x) => x !== s && x.tasks.size > s.tasks.size && [...s.tasks].every((t) => x.tasks.has(t)));
    // A set is marked when its rows come from the queue that ran on a post-hoc task set (overlap alone can be a coincidence of queue order).
    const flagged = (g.flagged ?? []).find((f) => s.entries.some((id) => f.arms.includes(g.members.find((e) => e.id === id).configuration.arm)));
    const overlap = flagged ? [...s.tasks].filter((t) => flagged.tasks.has(t)).length : 0;
    const nested = (g.posthoc?.nested ?? []).find((n) => s.entries.some((id) => g.members.find((e) => e.id === id).configuration.arm === n.arm) && same(s.tasks, configTasks(n.arm)));
    s.posthoc = Boolean(flagged || nested);
    s.description = [
      `${s.tasks.size} task${s.tasks.size === 1 ? '' : 's'}`,
      within ? `all within set ${within.label}` : null,
      flagged ? `post-hoc: ${same(s.tasks, flagged.tasks) ? 'exactly' : `${overlap} of these ${s.tasks.size} are`} ${flagged.selection} (\`${flagged.tasksFile}\`)` : null,
      nested ? `post-hoc: the tasks on which ${nested.selectedBy} did not resolve its run ${nested.rep}` : null,
    ].filter(Boolean).join('; ');
    delete s.key;
  }
  for (const e of partial) {
    const set = sets.find((x) => x.label === e.taskSet);
    if (g.posthoc || set.posthoc) e.flags.push({ code: 'posthoc', short: 'post-hoc task set', text: g.posthoc ? `on a post-hoc subset: ${g.posthoc.selection}; only runs made after it was chosen count` : `task set chosen from earlier results: ${set.description.replace(/^.*post-hoc: /, '')}` });
  }
  g.ranked = ranked; g.partial = partial;
  g.taskSets = sets.map((s) => ({ label: s.label, tasks: s.tasks.size, posthoc: s.posthoc, description: s.description, entries: s.entries }));
  return [...ranked, ...partial];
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
    const uncounted = [...new Set(sel.considered.map(configKeyOf))].filter((k) => !keys.includes(k));
    if (uncounted.length) throw new Error(`${suite.id}: configurations with no counted run: ${uncounted.join(', ')}`);
    const entries = keys.map((k) => entryOf(suite, k, sel, ctx));
    const ids = new Set();
    for (const e of entries) { if (ids.has(e.id)) throw new Error(`${suite.id}: two entries named ${e.id}`); ids.add(e.id); }
    const info = SUITE_INFO[suite.id](sel.rows);
    const groups = taskGroups(suite, info, sel.considered, entries);
    entries.splice(0, entries.length, ...groups.flatMap((g) => rankGroup(suite, g)));
    const comparisons = entries.filter((e) => e.configuration.mode === 'pair')
      .flatMap((p) => ['planner', 'executor'].map((role) => compare(suite, entries, p, role, judging)));
    // Comparisons where both sides ran every task come first, then those where the pair did; order is otherwise kept.
    const tier = (c) => (!c.pair_ranked ? 2 : c.baseline && c.baseline_ranked ? 0 : 1);
    comparisons.sort((a, b) => tier(a) - tier(b));
    for (const e of entries) e.comparisons = comparisons.filter((c) => c.pair === e.id);
    suites.push({ suite, sel, entries, comparisons, info, groups, rowsInFile: readRows(suite.records).length });
  }
  const excluded = EXCLUDED.map((x) => {
    const rows = readRows(x.records).filter(x.include);
    return { id: x.id, records: x.records, rows: rows.length, run_ids: new Set(rows.map((r) => r.run_id)).size, tasks: new Set(rows.map(taskOf)).size, arms: [...new Set(rows.map((r) => r.arm))].sort(), reason: x.reason };
  });
  return { suites, excluded };
}

// --- rendering -----------------------------------------------------------------

const thinkingCell = (c) => (c.executor ? `${c.planner.thinking ?? '—'} → ${c.executor.thinking ?? '—'}` : c.planner.thinking ?? '—');
const taskRateCell = (s) => `${pct(s.resolved_rate_tasks.value)} ${ciPct(s.resolved_rate_tasks.ci95)}`;
const rateCell = (s) => `${pct(s.resolved_rate_runs.value)} ${ciPct(s.resolved_rate_runs.ci95)}`;
const judgedCell = (s) => (s.judged ? `${s.judged.mean.toFixed(2)} (${s.judged.sets} sets, ${s.judged.primary})` : '—');
const md = (s) => String(s).replace(/\|/g, '\\|');

const RANK_RULE = 'Only configurations that completed every task of the task set are ranked, by the resolved rate averaged over tasks; ties share a rank. Others are listed as partial coverage, not ranked.';

function leaderboardPlace(e) {
  return {
    task_set: e.group.id, task_set_basis: e.group.basis, tasks_in_task_set: e.coverage.tasks_in_suite,
    coverage: e.coverage.text, ranked: e.ranked, rank: e.rank, ranked_configurations: e.group.ranked.length,
    ...(e.ranked ? {} : { partial_task_set: e.taskSet }),
    rule: RANK_RULE,
  };
}

function placeText(e) {
  const g = e.group;
  const where = g.title ? `${g.title.toLowerCase()} (${g.tasks.size} tasks)` : `this suite (${g.tasks.size} tasks)`;
  if (e.ranked) return `ranked ${e.rank} of ${g.ranked.length} configurations that ran every task of ${where}, by the resolved rate averaged over tasks.`;
  return `not ranked: completed ${e.coverage.text} tasks of ${where}. Listed under partial coverage (task set ${e.taskSet}); not comparable with ranked rows, or with other partial rows unless their task sets match.`;
}

function entryMetadata(s, e) {
  const c = e.configuration;
  return {
    schema: METADATA_SCHEMA,
    generated_by: GENERATOR,
    name: e.id,
    suite: { id: s.suite.id, title: s.suite.title, ...s.info, records_file: s.suite.records },
    leaderboard: leaderboardPlace(e),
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
      repo_commits_note: e.harness.splitRuns === 0 ? 'versions.repo of the records: the repository that held both the harness and the extension when the run was made'
        : e.harness.splitRuns === e.rows.length ? 'versions.harness of the records: this repository; the extension\'s commits are under extension_commits (versions.extension)'
          : 'versions.repo of the records written while one repository held both the harness and the extension, versions.harness of the later ones; the later ones\' extension commits are under extension_commits',
      repo_commits: e.harness.repoCommits, runs_dirty: e.harness.dirty, runs_without_commit: e.harness.noVersions, runs: e.rows.length,
      ...(e.harness.splitRuns ? { extension_commits: e.harness.extensionCommits } : {}),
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

const OD_REASONS = {
  'later-run': 'a later run of this configuration on a task it had already run; full-suite statistics use first runs only',
  'on-subset': 'made on the post-hoc subset after it was chosen; counted in that subset\'s suite',
  'chose-subset': 'its outcome was one of those that chose this post-hoc subset',
  'before-subset': 'made on these tasks before the subset was chosen',
};
/** The rows of an entry's configuration that the selection rule set aside, by reason (they stay in records/). */
function setAsideOfEntry(e) {
  const ids = (rs) => rs.map((r) => r.run_id).sort();
  const od = {};
  for (const x of e.setAside.outcomeDependent) (od[x.reason] ??= { reason: OD_REASONS[x.reason], ...(x.subset ? { counted_in: x.subset } : {}), run_ids: [] }).run_ids.push(x.row.run_id);
  for (const v of Object.values(od)) v.run_ids.sort();
  return {
    rule: 'records/SELECTION.md ("Rules shared by every table", rules 1 and 4)',
    earlier_grades_of_counted_attempts: e.setAside.regrades,
    infrastructure_failures: { definition: 'no model output, zero estimated cost, no change; replaced by a later run under the same id', run_ids: ids(e.setAside.infrastructure) },
    reruns_after_a_real_attempt: { definition: 'a second real attempt under a run id; the first attempt counts', run_ids: ids(e.setAside.rerunAfterAttempt) },
    outcome_dependent: Object.values(od),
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
    total_instances: e.coverage.tasks_in_suite,
    task_set: e.group.id,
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
    set_aside: setAsideOfEntry(e),
    per_task: Object.fromEntries(e.perTask.map((t) => [t.task, { trials: t.trials, resolved: t.resolved, run_ids: [...t.run_ids].sort() }])),
    statistics: e.stats,
    flags: e.flags.map((f) => ({ code: f.code, text: f.text })),
    ...(e.configuration.mode === 'pair' ? { paired_comparisons: e.comparisons } : {}),
  };
}

const ciNum = (ci, dp) => (ci ? `[${ci[0].toFixed(dp)}, ${ci[1].toFixed(dp)}]` : '[no interval]');

function comparisonSentence(c) {
  if (!c.baseline) return `Against ${c.baseline_role} (${c.wanted}): ${c.reason}.${c.near_matches_not_used.length ? ` Not substituted: ${c.near_matches_not_used.map((n) => `${n.entry} (${n.why})`).join('; ')}.` : ''}${c.notes.length ? ` Note: ${c.notes.join('; ')}.` : ''}`;
  const r = c.resolved_rate;
  const j = c.judged[0];
  const zero = (x) => (x.ci95 == null ? 'no interval' : x.excludes_zero ? 'the interval excludes zero' : 'the interval includes zero');
  return `Against ${c.baseline_role} ([${c.baseline}](../${c.baseline}/README.md)), on the ${c.common_tasks} task${c.common_tasks === 1 ? '' : 's'} both ran (${c.runs_pair} and ${c.runs_baseline} runs): resolved ${pct(r.pair)} vs ${pct(r.baseline)}, difference ${signed(r.diff, ppts)} ${ciPct(r.ci95)} (${zero(r)}); cost per task (mean over common tasks of each task's mean cost per run) ${usd(c.cost_usd.pair)} vs ${usd(c.cost_usd.baseline)}, difference ${signed(c.cost_usd.diff, usd)} ${ciNum(c.cost_usd.ci95, 3)} (${zero(c.cost_usd)})`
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
  L.push(`- Tasks: ${st.tasks} of ${e.coverage.tasks_in_suite} in ${e.group.title ? `the suite's ${e.group.title.toLowerCase()} (${e.group.id})` : 'the suite'}. Counted runs: ${st.runs}; ${st.trials_per_task.min === st.trials_per_task.max ? `${st.trials_per_task.min} trial${st.trials_per_task.min === 1 ? '' : 's'} per task` : `trials per task ${st.trials_per_task.min} to ${st.trials_per_task.max} (median ${st.trials_per_task.median})`}.`);
  L.push(`- Resolved: ${st.resolved_runs} of ${st.runs} runs, ${pct(st.resolved_rate_runs.value)} ${ciPct(st.resolved_rate_runs.ci95)} (95%, ${st.resolved_rate_runs.method}); averaged over tasks ${pct(st.resolved_rate_tasks.value)} ${ciPct(st.resolved_rate_tasks.ci95)}.`);
  if (st.score) L.push(`- Mean score (share of hidden tests passed): ${(st.score.mean * 100).toFixed(1)}%.`);
  L.push(`- Mean cost per run: ${usd(st.cost_usd.mean_per_run)} (${st.cost_usd.price_tables.map((t) => `price table ${t.version}${t.file ? `, \`${t.file}\`` : ''}`).join('; ')}${e.price.assumedRuns ? `; price assumed for ${e.price.assumedRuns} of ${st.runs} runs` : ''}).`);
  L.push(`- Wall clock per run: median ${st.wall_clock_s.median} s, mean ${st.wall_clock_s.mean} s.`);
  if (st.judged) L.push(`- Judged: ${st.judged.mean.toFixed(2)} on ${st.judged.sets} sets of ${st.judged.primary} (median across judgements per set, then mean).${st.judged.units.length > 1 ? ` Also: ${st.judged.units.filter((u) => u.unit !== st.judged.primary).map((u) => `${u.mean.toFixed(2)} on ${u.sets} sets of ${u.unit}`).join('; ')}.` : ''}`);
  else L.push('- Judged: no judge scores.');
  L.push(`- Leaderboard: ${placeText(e)}`);
  if (e.voidRows.length) L.push(`- Void runs left out: ${e.voidRows.length}.`);
  if (e.supRows.length) L.push(`- Runs of a superseded version left out: ${e.supRows.length}.`);
  const sa = setAsideOfEntry(e);
  if (sa.infrastructure_failures.run_ids.length) L.push(`- Infrastructure failures replaced by a later run under the same id (no model output, zero cost, no change): ${sa.infrastructure_failures.run_ids.length}.`);
  if (sa.reruns_after_a_real_attempt.run_ids.length) L.push(`- Second real attempts under a run id, set aside as outcome-dependent (the first attempt counts): ${sa.reruns_after_a_real_attempt.run_ids.map((x) => `\`${x}\``).join(', ')}.`);
  for (const o of sa.outcome_dependent) L.push(`- Set aside as outcome-dependent, ${o.run_ids.length} run${o.run_ids.length === 1 ? '' : 's'}: ${o.reason}${o.counted_in ? ` (\`${o.counted_in}\`)` : ''}.`);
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

export function leaderboardJson(model) {
  return {
    schema: LEADERBOARD_SCHEMA, generated_by: GENERATOR,
    definitions: 'analysis/README.md#statistics',
    bootstrap: { resamples: BOOTSTRAP_B, seed: BOOTSTRAP_SEED, level: 0.95 },
    thresholds: { min_trials_per_task: MIN_TRIALS, small_task_count: SMALL_TASKS, few_judged_sets: FEW_JUDGED_SETS },
    suites: model.suites.map((s) => ({
      id: s.suite.id, title: s.suite.title, records: s.suite.records, tasks_in_suite: s.info.tasks_in_suite,
      counted_runs: s.sel.counted.length, set_aside: setAsideCounts(s),
      ...(s.suite.posthoc ? { posthoc_subset_of: s.suite.posthoc.parent, selection: s.suite.posthoc.selection, selected_by: s.suite.posthoc.selectedBy, ranked: false } : {}),
      ...(s.suite.firstRunOnly ? { runs_counted: 'first run of each configuration on each task' } : {}),
      ...(s.sel.planned.length ? { planned_runs: plannedRunsOf(s) } : {}),
      rank_rule: RANK_RULE,
      task_sets: s.groups.map((g) => ({
        id: g.id, title: g.title, tasks: g.tasks.size, basis: g.basis,
        ranked: g.ranked.map((e) => e.id), partial: g.partial.map((e) => e.id), partial_task_sets: g.taskSets,
      })),
      entries: s.entries.map((e) => ({
        ranked: e.ranked, rank: e.rank, coverage: e.coverage.text, task_set: e.group.id, ...(e.ranked ? {} : { partial_task_set: e.taskSet }),
        entry: e.id, path: e.dir, arm: e.configuration.arm, scaffold: e.configuration.scaffold, mode: e.configuration.mode,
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

const notesCell = (c) => (c.notes.length ? md(c.notes.join('; ')) : '—');
const pairLabel = (c) => `${roleLabel(c.planner)} → ${roleLabel(c.executor)}`;
/** The pair of a comparison as a table cell: scaffold, models with levels, a link to its entry (`up` leads from the page to the repository root). */
function comparisonPairCell(pair, up) {
  return `${pair.configuration.scaffold}: [${pairLabel(pair.configuration)}](${up}${pair.dir}/README.md)${pair.configuration.session ? ` (${pair.configuration.session.kind}, ${pair.configuration.session.user})` : ''}`;
}
/** The numbers of a comparison that has a baseline, as table cells. */
function comparisonCells(c) {
  const r = c.resolved_rate; const k = c.cost_usd; const j = c.judged[0];
  const ex = [r.excludes_zero ? 'resolved' : null, k.excludes_zero ? 'cost' : null, j?.excludes_zero ? 'judged' : null].filter(Boolean);
  const ci = (x, f) => (x.ci95 ? ` [${f(x.ci95[0])}, ${f(x.ci95[1])}]` : ' [no interval]');
  return {
    resolved: `${pct(r.pair)} vs ${pct(r.baseline)}`,
    dResolved: `${signed(r.diff, ppts)}${ci(r, (x) => (x * 100).toFixed(1))}`,
    dCost: `${signed(k.diff, usd)}${ci(k, (x) => x.toFixed(3))}`,
    dJudged: j ? `${signed(j.diff, (x) => x.toFixed(2))}${ci(j, (x) => x.toFixed(2))} (${j.sets}, ${j.unit})` : '—',
    excludes: ex.length ? ex.join(', ') : 'none',
  };
}

/** What the selection rule set aside in a suite, by reason, as counts (records/SELECTION.md). */
function setAsideCounts(s) {
  const k = (kind) => s.sel.rerunRows.filter((x) => x.kind === kind).length;
  const graded = new Map(s.sel.considered.map((r) => [r.run_id, r]));
  const voidChanged = s.sel.rerunRows.filter((x) => x.kind === 'regrade' && graded.has(x.row.run_id) && sessionOf(graded.get(x.row.run_id)) === sessionOf(x.row) && (x.row.void ?? null) !== (graded.get(x.row.run_id).void ?? null));
  const o = (reason) => s.sel.outcomeDependent.filter((x) => x.reason === reason).length;
  return {
    regrade_rows: k('regrade'), regrade_rows_with_another_void_verdict: voidChanged.length, infrastructure_failures: k('infrastructure'), reruns_after_attempt: k('rerun-after-attempt'),
    outcome_dependent: { later_runs: o('later-run'), on_posthoc_subset: o('on-subset'), chose_the_subset: o('chose-subset'), before_the_subset: o('before-subset') },
    void_runs: s.sel.voided.length, superseded_version_runs: s.sel.superseded.length, never_attempted_run_ids: s.sel.neverAttempted.length,
  };
}

function setAsideText(s) {
  const c = setAsideCounts(s); const od = c.outcome_dependent;
  const sub = s.suite.subsets?.[0]; const ph = s.suite.posthoc;
  const parts = [
    c.regrade_rows ? `${c.regrade_rows} earlier grade${c.regrade_rows === 1 ? '' : 's'} of the same attempt (same session and patch), superseded by the attempt's last grade${c.regrade_rows_with_another_void_verdict ? ` (in ${c.regrade_rows_with_another_void_verdict} of them the void verdict differs from the counted grade's: the transcript rules were re-derived with a revised classifier)` : ''}` : null,
    c.infrastructure_failures ? `${c.infrastructure_failures} infrastructure failure${c.infrastructure_failures === 1 ? '' : 's'} (no model output, zero cost, no change), replaced by a later run under the same id` : null,
    c.reruns_after_attempt ? `${c.reruns_after_attempt} real attempt${c.reruns_after_attempt === 1 ? '' : 's'} made under a run id after its first real attempt; the first attempt counts, the later one is outcome-dependent` : null,
    od.on_posthoc_subset ? `${od.on_posthoc_subset} runs made on the post-hoc subset after it was chosen, counted in \`${sub.id}\` instead` : null,
    od.later_runs ? `${od.later_runs} later runs of a configuration on a task it had already run (full-suite statistics use first runs only)` : null,
    od.chose_the_subset ? `${od.chose_the_subset} runs whose outcomes chose this subset (run ${ph.definingRep} of ${ph.selectedBy.map((x) => `\`${x}\``).join(', ')} on these tasks)` : null,
    od.before_the_subset ? `${od.before_the_subset} runs made on these tasks before the subset was chosen` : null,
    c.void_runs ? `${c.void_runs} void run${c.void_runs === 1 ? '' : 's'}` : null,
    c.superseded_version_runs ? `${c.superseded_version_runs} runs of superseded versions` : null,
    c.never_attempted_run_ids ? `${c.never_attempted_run_ids} run ids with no real attempt` : null,
  ].filter(Boolean);
  return parts.length ? `Set aside (still in the records): ${parts.join('; ')}.` : 'Set aside: nothing.';
}

/** The planned runs counted in a suite (records/SELECTION.md, rule 4), with their counted trials. */
function plannedRunsOf(s) {
  return PLANNED_RUNS.filter((p) => s.sel.planned.some((r) => p.arms.includes(configKeyOf(r)))).map((p) => ({
    id: p.id, plan: p.plan, fixed_at: p.fixedAt, trials_per_task: p.trials, arms: p.arms,
    counted_runs: s.sel.planned.filter((r) => p.arms.includes(configKeyOf(r))).length,
  }));
}
function plannedText(s) {
  const runs = plannedRunsOf(s);
  if (!runs.length) return '';
  return ` Except planned runs, whose trials per task were fixed in public before any of them ran: every planned trial counts here, on all ${s.info.tasks_in_suite} tasks (${runs.map((p) => `${p.arms.map((a) => `\`${a}\``).join(', ')}: ${p.trials_per_task} trials, planned in ${p.plan}`).join('; ')}).`;
}

function leaderboardMd(model) {
  const L = [];
  L.push('# Leaderboard', '');
  L.push(`Generated by \`${GENERATOR}\` (\`npm run build:leaderboard\`) from the published records. Do not edit by hand. Each row links to its entry under [\`experiments/\`](../experiments/README.md); [\`experiments/leaderboard.json\`](../experiments/leaderboard.json) holds the same numbers. The statistics and flags are defined in [analysis/README.md](../analysis/README.md#statistics); which runs count is [records/SELECTION.md](../records/SELECTION.md).`, '');
  L.push('Each suite has a ranked table and a partial-coverage table. Only configurations that completed every task of the suite (or of the task set named in the heading) are ranked, by the resolved rate averaged over tasks, with ties sharing a rank. Configurations that completed fewer tasks are listed below, not ranked: they ran a subset, and are not comparable with the ranked rows or with each other unless their task sets match (the "Task set" column; equal letters mean the same tasks). Intervals are 95%. The task average weights every task equally; the run share differs from it when tasks have different numbers of runs. Costs are estimates at list prices. "Judged" is the mean over judged sets of the median judge score per set (0–10), with the number of sets and the judging unit; scores from different units are not on a common scale. Flags state the facts that limit each row.', '');
  const cells = (e) => {
    const c = e.configuration;
    const name = `[${c.planner.model}](../${e.dir}/README.md)`;
    return `${c.scaffold}${c.session ? ` (${c.session.kind}, ${c.session.user})` : ''}${c.scout ? ' + scout' : ''} | ${c.mode} | ${name} | ${c.executor ? md(c.executor.model) : '—'} | ${thinkingCell(c)} | ${e.coverage.text} | ${e.stats.runs} | ${taskRateCell(e.stats)} | ${rateCell(e.stats)} | ${usd(e.stats.cost_usd.mean_per_run)}${e.price.assumedRuns ? ' (assumed price)' : ''} | ${judgedCell(e.stats)} | ${e.date} | ${e.flags.map((f) => f.short).join('; ')} |`;
  };
  const head = 'Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |';
  const rule = '---|---|---|---|---|---|---|---|---|---|---|---|---|';
  for (const s of model.suites) {
    L.push(`## ${s.suite.title}`, '');
    const src = s.info.task_source;
    L.push(`${s.info.tasks_in_suite} tasks; task source: ${src.benchmark}${src.version ? ` (${src.version.length === 40 ? src.version.slice(0, 7) : src.version})` : ''}. ${s.sel.counted.length} counted runs from \`${s.suite.records}\`.`, '');
    if (s.suite.firstRunOnly) L.push(`Each configuration's first run on each task only. ${s.suite.subsets?.length ? `Runs made later, on the post-hoc subset of ${s.suite.subsets.map((x) => x.selection).join('; ')}, are in the next section, which is not ranked.` : ''}${plannedText(s)}`, '');
    if (s.suite.posthoc) L.push(`Not a suite: a post-hoc subset of \`${s.suite.posthoc.parent}\`, ${s.suite.posthoc.selection} (\`${s.suite.posthoc.tasksFile}\`). Because the tasks were chosen from those outcomes, only runs made after the choice count here: for the configurations whose runs chose it, their later runs only; for every other configuration, all its runs. A configuration with no run after the choice has no row. Nothing here is ranked, and these rates describe tasks selected for being hard, not the suite.`, '');
    L.push(setAsideText(s), '');
    if (s.groups.length > 1) L.push(`Ranked separately by ${s.suite.id === 'session' ? 'session kind' : 'task set'}: ${s.groups.map((g) => `${g.title.toLowerCase()} (${g.tasks.size} tasks)`).join(' and ')}; the task lists do not overlap.`, '');
    for (const g of s.groups) {
      const h = (x) => `### ${g.title ? `${g.title}, ${x.toLowerCase()}` : x}`;
      if (g.ranked.length) {
        L.push(h(`Ranked: completed all ${g.tasks.size} tasks (${g.ranked.length} configuration${g.ranked.length === 1 ? '' : 's'})`), '');
        L.push(`| # | ${head}`, `|---|${rule}`);
        for (const e of g.ranked) L.push(`| ${e.rank} | ${cells(e)}`);
        L.push('');
      } else if (!g.posthoc) {
        L.push(h('Ranked'), '', `No configuration completed all ${g.tasks.size} tasks, so none is ranked.`, '');
      }
      if (g.partial.length && g.posthoc) {
        L.push(h(`Post-hoc subset, not ranked (${g.partial.length} configuration${g.partial.length === 1 ? '' : 's'})`), '');
        L.push(`Rows are comparable with each other only where their task sets match.`, '');
      } else if (g.partial.length) {
        L.push(h(`Partial coverage, not ranked (${g.partial.length} configuration${g.partial.length === 1 ? '' : 's'})`), '');
        L.push(`These completed a subset of the ${g.tasks.size} tasks. They are not comparable with the ranked rows, or with each other unless their task sets match.`, '');
      }
      if (g.partial.length) {
        L.push(`| Task set | ${head}`, `|---|${rule}`);
        for (const e of g.partial) L.push(`| ${e.taskSet} | ${cells(e)}`);
        L.push('');
        L.push(`Task sets: ${g.taskSets.map((t) => `${t.label}, ${t.description}`).join('. ')}.`, '');
      }
    }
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
  L.push('For every pair configuration: its planner model alone and its executor model alone, at the same thinking level and in the matching single-model scaffold of the same suite, on the tasks both ran. Within each suite, comparisons where both sides completed every task come first, then those where the pair did, then the rest; the Coverage column gives tasks completed over tasks in the suite for each side. Differences are pair minus single. Resolved and cost differences are means over common tasks of per-task values (a task\'s resolved share, and its mean cost per run), with a paired bootstrap over tasks, so "Δ cost per task" weights every task equally, unlike the "Mean cost per run" of the tables above; the judged difference is over judged sets both appear in. "Excludes zero" names the differences whose 95% interval excludes zero. A missing baseline is stated, never replaced by a near match. Notes list the differences in conditions between the two sides that the records show (scaffold beyond the plan-execute loop switch, bash guard, model or level mismatches, inferred fields, assumed prices, uncommitted harness changes, other judging units); the same notes are in each pair\'s results.json.', '');
  L.push(outsideSummary(comparisonsOf(model)), '');
  L.push('| Suite | Pair | Against | Baseline | Coverage (pair / single) | Common tasks | Runs (pair / single) | Resolved, pair vs single | Δ resolved [95%] | Δ cost per task [95%] | Δ judged [95%] (sets, unit) | Excludes zero | Notes |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of model.suites) {
    for (const c of s.comparisons) {
      const pair = s.entries.find((e) => e.id === c.pair);
      const pairCell = comparisonPairCell(pair, '../');
      if (!c.baseline) {
        L.push(`| ${s.suite.id} | ${pairCell} | ${c.baseline_role} | none: ${md(c.reason.replace(/^no proper baseline: /, ''))}${c.near_matches_not_used.length ? `; not substituted: ${c.near_matches_not_used.map((n) => `\`${n.entry}\``).join(', ')}` : ''} | ${c.pair_coverage} / — | — | — | — | — | — | — | — | ${notesCell(c)} |`);
        continue;
      }
      const base = s.entries.find((e) => e.id === c.baseline);
      const x = comparisonCells(c);
      L.push(`| ${s.suite.id} | ${pairCell} | ${c.baseline_role} | ${base.configuration.scaffold}: [${roleLabel(base.configuration.planner)}](../${base.dir}/README.md) | ${c.pair_coverage} / ${c.baseline_coverage} | ${c.common_tasks} | ${c.runs_pair} / ${c.runs_baseline} | ${x.resolved} | ${x.dResolved} | ${x.dCost} | ${x.dJudged} | ${x.excludes} | ${notesCell(c)} |`);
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
  L.push('- `dirty N%`: share of counted runs made from a harness checkout with uncommitted changes (`versions.repo.dirty`, or `versions.harness.dirty` in records written after the harness left the extension\'s repository); `runs no commit`: runs that record no harness commit.');
  L.push('- `price assumed`: some model in the run has no list price of its own and is priced as another model; Antigravity logs also lack cache-write counts.');
  L.push(`- \`not judged\` / \`judged N sets\`: no judge scores, or fewer than ${FEW_JUDGED_SETS} judged sets in the unit shown.`);
  L.push('- `model/level mismatch`: the records show a model or thinking level other than the definition\'s; `inferred field`: a configuration field no definition states (see the entry).');
  L.push('- `post-hoc task set`: the row\'s tasks were chosen from earlier results (records/SELECTION.md, "Outcome-dependent runs"); its rates describe those tasks, not the suite.');
  L.push('');
  return L.join('\n');
}

function experimentsReadme(model) {
  const L = [];
  L.push('# Experiments', '');
  L.push(`Generated by \`${GENERATOR}\` (\`npm run build:leaderboard\`). Do not edit by hand.`, '');
  L.push('One directory per configuration per suite, after the layout of SWE-bench\'s `experiments` repository: `<suite>/<YYYYMMDD>_<configuration>/` with `metadata.yaml`, `README.md` and `results/results.json`. The date is that of the last counted run. A configuration is a scaffold, a mode (single or pair), and the planner and executor models with their thinking levels. The ranked and partial-coverage tables are in [docs/leaderboard.md](../docs/leaderboard.md) and [`leaderboard.json`](leaderboard.json).', '');
  L.push('| Suite | Entries | Counted runs | Records |');
  L.push('|---|---|---|---|');
  for (const s of model.suites) L.push(`| \`${s.suite.id}\` | ${s.entries.length} | ${s.sel.counted.length} | [\`${s.suite.records}\`](../${s.suite.records}) |`);
  L.push('');
  L.push('Records that have no entry:', '');
  for (const x of model.excluded) L.push(`- \`${x.records}\`${x.id === 'swebench-pro-pilot' ? ' (rows with `hard51: false`)' : ''}: ${x.reason}`);
  L.push('');
  return L.join('\n');
}

// --- the README's results block ----------------------------------------------
// README.md is written by hand except for the text between two comments. The
// block shows the ranked table of the main suite and the pair-versus-single
// rows of every pair that completed all the tasks of its suite, then counts
// computed from those rows. docs/leaderboard.md has everything else.

export const README_FILE = 'README.md';
export const README_START = '<!-- leaderboard:start (generated by analysis/scripts/build-leaderboard.mjs; do not edit between the markers) -->';
export const README_END = '<!-- leaderboard:end -->';
/** The suite whose ranked table the README shows. */
export const README_SUITE = 'swebench-pro-hard51';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Every pair-versus-single comparison of the model, with its suite and pair entry. */
function comparisonsOf(model) {
  return model.suites.flatMap((s) => s.comparisons.map((c) => ({ s, c, pair: s.entries.find((e) => e.id === c.pair) })));
}

/** The text between the README's markers, as a Markdown fragment. Links are relative to the repository root. */
export function readmeBlock(model) {
  const main = model.suites.find((s) => s.suite.id === README_SUITE);
  if (!main) throw new Error(`README block: no suite ${README_SUITE}`);
  const g = main.groups[0];
  const L = [];
  L.push(`**Ranked: ${main.suite.title}.** ${g.tasks.size} tasks, ${main.sel.counted.length} counted runs. ${plural(g.ranked.length, 'configuration')} completed every task and ${g.ranked.length === 1 ? 'is' : 'are'} ranked, by the resolved rate averaged over tasks. ${plural(g.partial.length, 'other configuration')} completed only some of the tasks and ${g.partial.length === 1 ? 'is' : 'are'} listed, unranked, in [docs/leaderboard.md](docs/leaderboard.md). Intervals are 95%. "Judged" is a 0 to 10 score from blind judges, with the number of judged sets.`, '');
  L.push('| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | Mean cost per run | Judged | Flags |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const e of g.ranked) {
    const c = e.configuration;
    L.push(`| ${e.rank} | ${c.scaffold}${c.scout ? ' + scout' : ''} | ${c.mode} | [${c.planner.model}](${e.dir}/README.md) | ${c.executor ? md(c.executor.model) : '—'} | ${thinkingCell(c)} | ${e.coverage.text} | ${e.stats.runs} | ${taskRateCell(e.stats)} | ${usd(e.stats.cost_usd.mean_per_run)}${e.price.assumedRuns ? ' (assumed price)' : ''} | ${judgedCell(e.stats)} | ${e.flags.map((f) => f.short).join('; ')} |`);
  }
  L.push('');
  const all = comparisonsOf(model);
  L.push(...readmeSummary(all));
  L.push('', 'Every comparison, the partial-coverage and post-hoc rows, and the flags are in [docs/leaderboard.md](docs/leaderboard.md#pair-versus-each-model-alone).', '');
  return L.join('\n');
}

/** Counts over the comparisons of the table above, and over the ones left out of it. */
function readmeSummary(all) {
  const full = all.filter((x) => x.c.pair_ranked);
  const matched = full.filter((x) => x.c.baseline);
  const diffText = (x) => `${x.s.suite.id}: ${pairLabel(x.pair.configuration)} (${signed(x.c.resolved_rate.diff, ppts)})`;
  const roles = [['planner alone', 'the planner alone'], ['executor alone', 'the executor alone']];
  const out = [];
  out.push(`**Pair versus each model alone, for the pairs that completed every task of their suite.** ${plural(matched.length, 'comparison')}: ${roles.map(([r, t]) => `${matched.filter((x) => x.c.baseline_role === r).length} against ${t}`).join(' and ')}.`);
  out.push('');
  const of = (r) => matched.filter((x) => x.c.baseline_role === r);
  const resolved = roles.map(([r, t]) => {
    const ex = of(r).filter((x) => x.c.resolved_rate.excludes_zero);
    return `${ex.length} of ${of(r).length} against ${t}`;
  });
  const exList = matched.filter((x) => x.c.resolved_rate.excludes_zero);
  out.push(`- *Resolved rate.* The 95% interval of the difference excludes zero in ${resolved.join(' and ')}${exList.length ? `: ${exList.map((x) => `${diffText(x)} against ${x.c.baseline_role}`).join('; ')}` : ''}.`);
  const judged = roles.map(([r, t]) => {
    const rows = of(r).filter((x) => x.c.judged[0]);
    const lower = rows.filter((x) => x.c.judged[0].excludes_zero && x.c.judged[0].diff < 0).length;
    const higher = rows.filter((x) => x.c.judged[0].excludes_zero && x.c.judged[0].diff > 0).length;
    return `of the ${rows.length} against ${t} that have judged scores, the pair's score is lower in ${lower}, higher in ${higher}, and not distinguishable in ${rows.length - lower - higher}`;
  });
  out.push(`- *Judged quality.* Counting a difference only when its 95% interval excludes zero: ${judged.join('; ')}.`);
  const cost = roles.map(([r, t]) => {
    const higher = of(r).filter((x) => x.c.cost_usd.diff > 0);
    return `in ${higher.length} of ${of(r).length} against ${t} (the interval excludes zero in ${higher.filter((x) => x.c.cost_usd.excludes_zero).length})`;
  });
  out.push(`- *Cost.* The pair's mean cost per task is higher ${cost.join(' and ')}.`);
  return out;
}

/** The counts over the comparisons the README leaves out (partial coverage, post-hoc subsets, no baseline), written above the table of docs/leaderboard.md. */
function outsideSummary(all) {
  const diffText = (x) => `${x.s.suite.id}: ${pairLabel(x.pair.configuration)} (${signed(x.c.resolved_rate.diff, ppts)})`;
  const exText = (xs) => xs.map((x) => `${diffText(x)}, against ${x.c.baseline_role}, on ${plural(x.c.common_tasks, 'common task')}`).join('; ');
  const partial = all.filter((x) => !x.c.pair_ranked && !x.s.suite.posthoc);
  const partialMatched = partial.filter((x) => x.c.baseline);
  const partialEx = partialMatched.filter((x) => x.c.resolved_rate.excludes_zero);
  const posthoc = all.filter((x) => x.s.suite.posthoc);
  const posthocMatched = posthoc.filter((x) => x.c.baseline);
  const posthocEx = posthocMatched.filter((x) => x.c.resolved_rate.excludes_zero);
  const noBaseline = all.filter((x) => !x.c.baseline).length;
  return `**Pairs that did not complete every task, counted.** ${plural(partial.length, 'comparison')} where the pair completed only part of its suite, of which ${partialMatched.length} have a matching single-model configuration. Of those ${partialMatched.length}, the resolved-rate interval excludes zero in ${partialEx.length}${partialEx.length ? `: ${exText(partialEx)}` : ''}. ${plural(posthoc.length, 'comparison')} on post-hoc subsets (tasks chosen from earlier results; only runs made after the choice count), of which ${posthocMatched.length} have a matching single-model configuration; the resolved-rate interval excludes zero in ${posthocEx.length}${posthocEx.length ? `: ${exText(posthocEx)}` : ''}. In all, ${plural(noBaseline, 'comparison')} ${noBaseline === 1 ? 'has' : 'have'} no matching single-model configuration and show no numbers. All of them are in the table below.`;
}

/** README text `text` with the block between its markers replaced by `block`. Throws when a marker is missing or repeated. */
export function spliceReadme(text, block) {
  const count = (m) => text.split(m).length - 1;
  if (count(README_START) !== 1 || count(README_END) !== 1) {
    throw new Error(`README.md must hold the line "${README_START}" and the line "${README_END}" once each`);
  }
  const a = text.indexOf(README_START) + README_START.length;
  const b = text.indexOf(README_END);
  if (b < a) throw new Error('README.md: the end marker comes before the start marker');
  return `${text.slice(0, a)}\n\n${block.trimEnd()}\n\n${text.slice(b)}`;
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
  files.set(README_FILE, spliceReadme(readFileSync(join(BENCH_ROOT, README_FILE), 'utf8'), readmeBlock(model)));
  return files;
}
