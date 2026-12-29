import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import {
  BASELINE_MODEL,
  BASELINE_SCAFFOLD,
  RANKED_SCAFFOLDS,
  configurationIdentity,
  configurationOf,
  configurationSlug,
  loadDefinitions,
  promptHashes,
} from './configurations.mjs';
import { judgedSummary, loadJudging, perTask, preferencesFor, primaryUnit, rankedOnly, scoresFor } from './judged.mjs';
import {
  EXCLUDED,
  REBENCH_HARD17,
  REBENCH_VARYING14,
  SUITES,
  configKeyOf,
  isResolved,
  planIn,
  planOf,
  readRows,
  selectSuite,
  suiteById,
  taskOf,
} from './selection.mjs';
import { bootstrap, mean, median, pairedDiff, preference, resolvedRate, round, sum } from './stats.mjs';
import { recordVersions } from '../../harness/swebench/versions.mjs';
import { batchesOf, estimateIn, manifestFor, rankGroup, setFileAt, taskGroups } from './ranking.mjs';

/** Flag thresholds (analysis/README.md, "Flags"). */
export const MIN_TRIALS = 5; // Terminal-Bench's minimum trials per task
export const SMALL_TASKS = 20;
export const FEW_JUDGED_SETS = 10;

const PRICE_FILES = ['harness/config/prices.json', 'harness/swebench/prices.json'];

/** SWE-rebench: the whole suite, or with `name` a post-hoc subset of it. */
function rebenchSuite(spec, name = null) {
  return (rows) => ({
    task_source: {
      benchmark: 'SWE-rebench',
      repository: 'swe-rebench-leaderboard, as downloaded through Harbor',
      version: null,
      version_note: 'the download carries no version; records have benchmark.commit null',
      records_label: labels(rows),
      ...(name ? { subset: `post-hoc ${name} subset: ${spec.selection} (${spec.tasksFile})` } : {}),
    },
    tasks_in_suite: setFileAt(spec.tasksFile).tasks.length,
    grading:
      "Patch replay in the task image with the task's tests, as for SWE-bench Pro. Resolved: reward 1 and not void.",
  });
}

/** What each suite's tasks are and how they are graded (by reference only; no task text). */
const SUITE_INFO = {
  'swebench-pro-hard51': (rows) => ({
    task_source: {
      benchmark: 'SWE-bench Pro V2',
      repository: 'https://github.com/scaleapi/SWE-bench_Pro-os',
      version: manifestFor('swebench-pro-hard51').source.commit,
      subset: `HARD-51: the upstream list ${manifestFor('swebench-pro-hard51').source.list}, copied to tasks/sets/hard-51.json`,
      records_label: labels(rows),
    },
    tasks_in_suite: manifestFor('swebench-pro-hard51').tasks.length,
    grading:
      "Patch replay: the run's patch is applied to a fresh container of the task image and the task's own tests/test.sh runs unchanged (local Docker, not Modal). Resolved: reward 1 and not void. harness/swebench/README.md lists the differences from the benchmark's locked protocol.",
  }),
  'swe-rebench': rebenchSuite(suiteById('swe-rebench')),
  'swe-rebench-hard17': rebenchSuite(REBENCH_HARD17, 'hard'),
  'swe-rebench-varying14': rebenchSuite(REBENCH_VARYING14, 'varying'),
  'swe-rebench-new': rebenchSuite(suiteById('swe-rebench-new')),
  'swe-rebench-157': rebenchSuite(suiteById('swe-rebench-157')),
  long: (rows) => ({
    task_source: {
      benchmark: 'orchestrator-bench long tasks (this repository, tasks/long/)',
      repository: 'tasks/long/',
      version: commits(rows),
      version_note: 'benchmark.commit of the records: the long-tasks repository the tasks were written in',
      records_label: labels(rows),
      environment: 'each task runs in a SWE-bench Pro V2 task image (task.toml)',
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading:
      "Patch replay in the task image with the task's own tests (tasks/long/<task>/tests). Resolved: reward 1 and not void.",
  }),
  session: (rows) => ({
    task_source: {
      benchmark: 'orchestrator-bench vague requests and scripted sessions (this repository, tasks/session/)',
      repository: 'tasks/session/',
      version: commits(rows),
      version_note: 'benchmark.commit of the records',
      records_label: labels(rows),
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading:
      "End-state grade after the last scripted user turn: the task's hidden checks (tasks/session/<task>/tests). Resolved: final reward 1 and not void.",
  }),
  programbench: (rows) => ({
    task_source: {
      benchmark: 'ProgramBench',
      repository: 'https://github.com/facebookresearch/ProgramBench',
      version: commits(rows),
      image_tag: [...new Set(rows.map((r) => r.benchmark?.image_tag))].join(', '),
      records_label: labels(rows),
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading:
      'programbench eval on the submitted tree: score is the share of hidden tests passed. Resolved: every hidden test passed (score 1) and not void. harness/programbench/README.md lists the differences from the baseline.',
  }),
  fixtures: (rows) => ({
    task_source: {
      benchmark: 'orchestrator-bench fixtures (this repository, tasks/fixtures/)',
      repository: 'tasks/fixtures/',
      version: null,
      version_note: 'see docs/reports/2026-11-29-fixture-study/',
    },
    tasks_in_suite: new Set(rows.map(taskOf)).size,
    grading:
      'harness/lib/grade.mjs: a run passes when every primary check of its fixture passes (answer, scope, tests, protocol rules). Void: the run read evaluation internals.',
  }),
};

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
  return [...m].sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'en'));
};
export const pct = (x, dp = 1) => (x == null ? '—' : `${(x * 100).toFixed(dp)}%`);
export const signed = (x, f) => (x == null ? '—' : `${x >= 0 ? '+' : '−'}${f(Math.abs(x))}`);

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
  const repoCommits = counts(rows.filter((r) => harnessOf(r)?.commit).map((r) => harnessOf(r).commit)).map(
    ([commit, n]) => ({
      commit,
      runs: n,
      dirty_runs: rows.filter((r) => harnessOf(r)?.commit === commit && harnessOf(r).dirty === true).length,
    }),
  );
  const split = rows.filter((r) => recordVersions(r)?.layout === 'split');
  const extensionCommits = counts(split.map((r) => recordVersions(r).extension?.commit ?? null)).map(([commit, n]) => ({
    commit,
    runs: n,
    dirty_runs: split.filter(
      (r) => recordVersions(r).extension?.commit === commit && recordVersions(r).extension.dirty === true,
    ).length,
  }));
  return { dirty, noVersions, repoCommits, split, extensionCommits };
}

/** Where and when one batch's runs were made. A single model runs with the loop off and is never sent the prompts. */
function batchInfo(b, suiteId) {
  const starts = b.rows.map((r) => r.started_at).sort();
  return {
    arm: b.configuration.arm,
    defined_in: b.configuration.defined_in,
    runs: b.rows.length,
    trials_per_task: b.stats.trials_per_task,
    first_run: ymd(starts[0]),
    last_run: b.date,
    machines: [...new Set(b.rows.map((r) => r.provenance?.machine).filter(Boolean))].sort(),
    plan: planIn(suiteId, b.configuration.arm)?.plan ?? null,
    extension_commits: counts(b.rows.map((r) => recordVersions(r)?.extension?.commit).filter(Boolean)).map(
      ([commit]) => commit,
    ),
    ...(b.configuration.scaffold === 'pi-plan-execute'
      ? { prompt_sha256: { planner: promptHashes(b.rows, 'planner'), executor: promptHashes(b.rows, 'executor') } }
      : {}),
  };
}

/** The roles whose prompt is not worded the same in every batch that records its hash. */
export const rewordedPrompts = (infos) =>
  ['planner', 'executor'].filter(
    (role) => new Set(infos.map((b) => (b.prompt_sha256?.[role] ?? []).join(' ')).filter(Boolean)).size > 1,
  );

function batchesFlag(infos, batches) {
  const reworded = rewordedPrompts(infos);
  const wording = reworded.length
    ? `, with the ${reworded.join(' and ')} prompt${reworded.length > 1 ? 's' : ''} worded differently`
    : '';
  const commits = infos.map((b) => b.extension_commits.join(' '));
  const one = (b) => `${b.runs} of ${b.arm}${b.machines.length ? ` (machine ${b.machines.join(' and ')})` : ''}`;
  const judged = batches.filter((b) => b.stats.judged).map((b) => b.configuration.arm);
  const scores =
    judged.length && judged.length < batches.length ? `; judge scores from ${judged.join(' and ')} only` : '';
  return {
    code: 'batches',
    short: `${infos.length} batches${reworded.length ? ' · prompt wording differs' : ''}`,
    text: `pools ${infos.length} batches${new Set(commits).size > 1 ? ' on different extension commits' : ''}${wording}: ${infos.map(one).join('; ')}${scores}`,
  };
}

/**
 * One entry: the counted runs of `keys`, which is one configuration key, or the keys of several batches of one
 * configuration, oldest first (`batches` then holds the entry of each).
 */
function entryOf(suite, keys, sel, ctx, batches = null) {
  const { counted, considered: all, voided, superseded } = sel;
  const has = (r) => keys.includes(configKeyOf(r));
  const key = keys.join('+');
  const rows = counted.filter(has);
  const arm = batches ? batches.at(-1).configuration.arm : rows[0].arm;
  const session = rows[0]?.kind ? { kind: rows[0].kind, user: rows[0].user } : null;
  const configuration = configurationOf({ key, arm, rows, defs: ctx.defs, cfg: ctx.cfg, session, suiteId: suite.id });
  const infos = batches?.map((b) => batchInfo(b, suite.id));
  if (infos) {
    configuration.arms = infos.map((b) => ({ arm: b.arm, defined_in: b.defined_in }));
    // Only an entry made of nothing but screens is a screen row, and the same goes for pilots.
    for (const kind of ['screen', 'pilot'])
      if (!batches.every((b) => b.configuration[kind])) delete configuration[kind];
  }
  const date = ymd(
    rows
      .map((r) => r.ended_at ?? r.graded_at)
      .sort()
      .at(-1),
  );
  const id = `${date.replace(/-/g, '')}_${configurationSlug(configuration)}`;

  const costsOf = (rs) => rs.map((r) => r.usage?.cost_usd_est).filter((x) => x != null);
  const perTask = [...Map.groupBy(rows, taskOf)]
    .map(([task, rs]) => ({
      task,
      trials: rs.length,
      resolved: rs.filter((r) => isResolved(suite, r)).length,
      run_ids: rs.map((r) => r.run_id),
      cost: mean(costsOf(rs)),
    }))
    .sort((a, b) => a.task.localeCompare(b.task, 'en'));
  const trials = perTask.map((t) => t.trials);
  const rate = resolvedRate(perTask, `${suite.id}/${key}/resolved`);
  const costs = costsOf(rows);
  const assumedRuns = rows.filter((r) => (r.usage?.by_model_phase ?? []).some((m) => m.price_assumed));
  const aliases = [
    ...new Set(
      assumedRuns.flatMap((r) =>
        r.usage.by_model_phase.filter((m) => m.price_assumed).map((m) => `${m.model} priced as ${m.price_key}`),
      ),
    ),
  ].sort();
  const basisMissing = [
    ...new Set(rows.flatMap((r) => (r.usage?.by_model_phase ?? []).flatMap((m) => m.cost_basis_missing ?? []))),
  ].sort();
  const tables = counts(rows.map((r) => r.usage?.price_table ?? null));
  const { dirty, noVersions, repoCommits, split, extensionCommits } = harnessVersions(rows);
  const programs = {};
  for (const p of ['pi', 't3', 'antigravity']) {
    const c = counts(rows.map((r) => r.versions?.[p]).filter(Boolean));
    if (c.length) programs[p] = Object.fromEntries(c);
  }
  const runIds = new Set(rows.map((r) => r.run_id));
  // Judges saw the last row of each run id; a run id whose counted row is an earlier attempt has no judgement of its own.
  const judgedIds = new Set([...runIds].filter((id) => sel.judgeable.has(id)));
  const judged = judgedSummary(ctx.judging, judgedIds);
  const ranked = rankedOnly(ctx.judging, judgedIds);
  const primary = judged ? judged.units.find((u) => u.unit === judged.primary) : null;
  const allRows = all.filter(has);
  const voidRows = voided.filter(has);
  const supRows = superseded.filter(has);
  const mine = (x) => has(x.row);
  const setAside = {
    infrastructure: sel.rerunRows.filter((x) => mine(x) && x.kind === 'infrastructure').map((x) => x.row),
    rerunAfterAttempt: sel.rerunRows.filter((x) => mine(x) && x.kind === 'rerun-after-attempt').map((x) => x.row),
    regrades: sel.rerunRows.filter((x) => mine(x) && x.kind === 'regrade').length,
    outcomeDependent: sel.outcomeDependent.filter(mine),
  };

  const flags = [];
  const minTrials = Math.min(...trials);
  const maxTrials = Math.max(...trials);
  if (minTrials < MIN_TRIALS)
    flags.push({
      code: 'trials',
      short: `${minTrials === maxTrials ? minTrials : `${minTrials}–${maxTrials}`} trial${maxTrials > 1 ? 's' : ''}/task`,
      text:
        minTrials === maxTrials
          ? `fewer than ${MIN_TRIALS} trials per task: ${trials[0]} on every task`
          : `fewer than ${MIN_TRIALS} trials per task: ${minTrials} to ${maxTrials} (median ${median(trials)})`,
    });
  if (minTrials !== maxTrials)
    flags.push({
      code: 'unequal-trials',
      short: 'unequal trials',
      text: `tasks have different numbers of counted runs (${minTrials} to ${maxTrials}), so the run-level rate weights some tasks more than others; the task-averaged rate is ${pct(rate.macro.value)}`,
    });
  if (perTask.length < SMALL_TASKS)
    flags.push({
      code: 'tasks',
      short: `${perTask.length} task${perTask.length === 1 ? '' : 's'}`,
      text: `${perTask.length} task${perTask.length === 1 ? '' : 's'} (fewer than ${SMALL_TASKS})`,
    });
  if (infos) flags.push(batchesFlag(infos, batches));
  if (dirty)
    flags.push({
      code: 'dirty',
      short: `dirty ${Math.round((dirty / rows.length) * 100)}%`,
      text: `${dirty} of ${rows.length} counted runs ran from a harness checkout with uncommitted changes`,
    });
  if (noVersions)
    flags.push({
      code: 'no-commit',
      short: `${noVersions} runs no commit`,
      text: `${noVersions} of ${rows.length} counted runs record no harness commit`,
    });
  if (assumedRuns.length)
    flags.push({
      code: 'price',
      short: 'price assumed',
      text: `price assumed for ${assumedRuns.length} of ${rows.length} runs (${aliases.join('; ')})${basisMissing.length ? `; not counted in the cost: ${basisMissing.join(', ')}` : ''}`,
    });
  if (!judged && ranked.length)
    flags.push({ code: 'judged', short: 'ranked, not scored', text: 'judges ranked its patches and gave no scores' });
  else if (!judged) flags.push({ code: 'judged', short: 'not judged', text: 'no judge scores' });
  else if (primary.sets < FEW_JUDGED_SETS)
    flags.push({
      code: 'judged',
      short: `judged ${primary.sets} sets`,
      text: `judged on ${primary.sets} sets (fewer than ${FEW_JUDGED_SETS})`,
    });
  for (const m of configuration.mismatches) flags.push({ code: 'mismatch', short: 'model/level mismatch', text: m });
  if (configuration.inferred.length)
    flags.push({
      code: 'inferred',
      short: 'inferred field',
      text: `inferred: ${configuration.inferred.map((i) => i.field).join(', ')}`,
    });

  const st = {
    tasks: perTask.length,
    runs: rows.length,
    trials_per_task: { min: minTrials, median: median(trials), max: maxTrials },
    resolved_runs: rate.resolved,
    resolved_rate_runs: { value: rate.micro.value, ci95: rate.micro.ci ?? null, method: rate.micro.method },
    resolved_rate_tasks: { value: rate.macro.value, ci95: rate.macro.ci ?? null, method: rate.macro.method },
    cost_usd: {
      mean_per_run: mean(costs),
      median_per_run: round(median(costs), 4),
      total: round(sum(costs), 2),
      runs_with_cost: costs.length,
      price_tables: tables.map(([v, n]) => ({ version: v, file: ctx.prices.get(v) ?? null, runs: n })),
      price_assumed_runs: assumedRuns.length,
    },
    wall_clock_s: {
      median: round(median(rows.map((r) => r.wall_clock_ms / 1000)), 1),
      mean: round(mean(rows.map((r) => r.wall_clock_ms / 1000)), 1),
    },
    ...(suite.id === 'programbench'
      ? {
          score: {
            mean: mean(rows.map((r) => r.score)),
            definition: 'share of hidden tests passed, mean over counted runs',
          },
        }
      : {}),
    judged: judged
      ? {
          rule: 'median overall score across the valid judgements of each set, then the mean over sets',
          primary: judged.primary,
          sets: primary.sets,
          mean: primary.mean,
          units: judged.units,
        }
      : null,
    ...(ranked.length ? { ranked } : {}),
  };
  return {
    suite: suite.id,
    id,
    dir: `experiments/${suite.id}/${id}`,
    date,
    key,
    configuration,
    rows,
    perTask,
    stats: st,
    flags,
    allRows,
    voidRows,
    supRows,
    runIds,
    judgedIds,
    setAside,
    ...(batches ? { batches, batchInfo: infos } : {}),
    identity: configurationIdentity(configuration, { def: ctx.defs.get(arm).def, rows }),
    harness: { programs, repoCommits, dirty, noVersions, splitRuns: split.length, extensionCommits },
    price: { tables, assumedRuns: assumedRuns.length, aliases, basisMissing },
  };
}

/**
 * The entries of a suite: one per configuration. Arms with the same identity (configurationIdentity) are batches of one
 * configuration, and one entry pools their counted runs, each run once.
 */
function entriesOf(suite, keys, sel, ctx) {
  const by = new Map();
  for (const e of keys.map((k) => entryOf(suite, [k], sel, ctx)))
    by.set(e.identity, [...(by.get(e.identity) ?? []), e]);
  const started = (e) => e.rows.map((r) => r.started_at).sort()[0];
  return [...by.values()].map((batches) => {
    if (batches.length === 1) return batches[0];
    batches.sort((a, b) => a.date.localeCompare(b.date, 'en') || started(a).localeCompare(started(b), 'en'));
    return entryOf(
      suite,
      batches.map((b) => b.key),
      sel,
      ctx,
      batches,
    );
  });
}

function nearMatches(entries, pair, want, scaffold) {
  return entries
    .filter(
      (e) =>
        e.configuration.mode === 'single' &&
        e.configuration.scaffold === scaffold &&
        !e.configuration.scout &&
        sameSession(e, pair) &&
        (e.configuration.planner.model === want.model
          ? e.configuration.planner.thinking !== want.thinking
          : scaffold !== 'pi'),
    )
    .map((e) => ({
      entry: e.id,
      why:
        e.configuration.planner.model === want.model
          ? `same model at ${e.configuration.planner.thinking ?? 'an unset level'}, not ${want.thinking ?? "the pair's level"}`
          : `another model (${e.configuration.planner.model}) in the same scaffold`,
    }));
}
const sameSession = (a, b) =>
  JSON.stringify(a.configuration.session ?? null) === JSON.stringify(b.configuration.session ?? null);

/**
 * Differences in conditions between a pair and its baseline that the model
 * records: scaffold beyond the plan-execute switch, shell allowlist, model or level
 * mismatches, inferred fields, assumed prices, uncommitted harness changes,
 * and judged units beyond the one shown.
 */
function conditionNotes(pair, b, units) {
  const P = pair.configuration;
  const B = b.configuration;
  const notes = [];
  // Pi baselines run the same program with the extension loaded and its loop off, and Antigravity's run in Antigravity too.
  if (P.scaffold !== B.scaffold && !(P.scaffold === 'pi-plan-execute' && B.scaffold === 'pi'))
    notes.push(`scaffolds differ: pair ${P.scaffold_display}, single ${B.scaffold_display}`);
  // The extension checks shell commands only while a pair plans, so a single model is never restricted, whatever its arm sets.
  if (P.bash_guard === 'allowlist') notes.push("shell allowlist: on for the pair's planner, never for a single model");
  for (const [side, c] of [
    ['pair', P],
    ['single', B],
  ]) {
    for (const m of c.mismatches) notes.push(`${side}: ${m}`);
    for (const i of c.inferred)
      notes.push(`${side}: ${i.field} inferred, not recorded (source in the entry's metadata.yaml)`);
  }
  for (const [s, e] of [
    ['pair', pair],
    ['single', b],
  ])
    if (e.price.assumedRuns) notes.push(`${s}: price assumed for ${e.price.assumedRuns} of ${e.rows.length} runs`);
  const dirty = (e) => Math.round((100 * e.harness.dirty) / e.rows.length);
  if (dirty(pair) !== dirty(b))
    notes.push(`harness checkout with uncommitted changes: pair ${dirty(pair)}% of runs, single ${dirty(b)}%`);
  if (units.length > 1)
    notes.push(
      `judged also on ${units
        .slice(1)
        .map((u) => `${u.sets} set${u.sets === 1 ? '' : 's'} of ${u.unit} (pair preferred ${pct(u.preference.pair)})`)
        .join(', ')}`,
    );
  return notes;
}

// A screen with several pairs can name the same earlier batch for a model in either role.
const referenceFor = (pair, role, suiteId) => {
  const baselines = planIn(suiteId, pair.configuration.arm)?.baselines;
  return baselines?.[role] ?? baselines?.[pair.configuration[role]?.model];
};
export function pickBaseline(pair, matched, role, suiteId) {
  const plan = planIn(suiteId, pair.configuration.arm);
  const reference = referenceFor(pair, role, suiteId);
  const found = matched.filter((e) =>
    reference
      ? e.configuration.arm === reference
      : planIn(suiteId, e.configuration.arm) === plan ||
        Object.values(plan?.confirmation ?? {}).includes(e.configuration.arm),
  );
  if (!plan && !found.length) return { found: matched, passedOver: [] };
  return { found, passedOver: matched.filter((e) => !found.includes(e)) };
}

/** Whether the headline counts a comparison: both sides ran every task, and neither side's tasks were chosen from outcomes. */
export const isHeadline = (c) => Boolean(c.pair_ranked && c.baseline && c.baseline_ranked);

/** Whether a pair runs one model at one level in both roles. That model by itself is then its only baseline. */
const sameModel = ({ configuration: c }) =>
  c.planner.model === c.executor.model && c.planner.thinking === c.executor.thinking;

/**
 * Marks which of a pair's comparisons is against the better of its two models by itself (`better_model`): the one that
 * resolved more of the tasks that all three ran, then the one judges prefer (the pair is preferred less often against it),
 * then the planner's model. Null where only one of the two models has runs to compare with.
 */
export function markBetter(comparisons) {
  const [a, b] = comparisons;
  if (comparisons.length === 1) return [{ ...a, better_model: a.baseline ? true : null }];
  if (!a.baseline || !b.baseline) return comparisons.map((c) => ({ ...c, better_model: null }));
  const share = (c, other) => {
    const shared = new Set(other.per_task.map((t) => t.task));
    return mean(c.per_task.filter((t) => shared.has(t.task)).map((t) => t.baseline)) ?? 0;
  };
  const gap = share(a, b) - share(b, a);
  const unit = a.judged.map((u) => u.unit).find((u) => b.judged.some((x) => x.unit === u));
  const against = (c) => c.judged.find((u) => u.unit === unit)?.preference.pair ?? 0;
  const first = Math.abs(gap) > 1e-9 ? gap > 0 : against(a) <= against(b);
  return [
    { ...a, better_model: first },
    { ...b, better_model: !first },
  ];
}

/** Which of a pooled entry's runs a comparison uses: { arm, runs, entry_runs }. */
const batchUsed = (owner, batch) => ({
  arm: batch.configuration.arm,
  runs: batch.rows.length,
  entry_runs: owner.rows.length,
});

/**
 * One pair-versus-single comparison, or a statement that there is no proper baseline. It uses runs made together: `pair`
 * is one batch of the entry `owner`, and the baseline is one batch of a single-model entry (pickBaseline). Where an entry
 * pools several batches the comparison names the entry, for its link, and the batch.
 */
function compare(suite, entries, owner, pair, role, judging) {
  const own = pair.configuration[role];
  const want = { ...own, ...BASELINE_MODEL[own.model] };
  const scaffold = BASELINE_SCAFFOLD[pair.configuration.scaffold];
  const base = {
    suite: suite.id,
    pair: owner.id,
    pair_arm: pair.configuration.arm,
    ...(owner === pair ? {} : { pair_batch: batchUsed(owner, pair) }),
    baseline_role: sameModel(pair) ? 'both' : role,
    pair_ranked: pair.ranked,
    pair_coverage: pair.coverage.text,
    ...(want.model === own.model ? {} : { chosen_for: own.model }),
    wanted: `${want.model} at ${want.thinking ?? 'an unrecorded level'}, alone, in ${scaffold}${pair.configuration.session ? `, ${pair.configuration.session.kind} with a ${pair.configuration.session.user} user` : ''}`,
  };
  const matched =
    want.thinking == null
      ? []
      : entries
          .flatMap(batchesOf)
          .filter(
            (e) =>
              e.configuration.mode === 'single' &&
              e.configuration.scaffold === scaffold &&
              !e.configuration.scout &&
              sameSession(e, pair) &&
              e.configuration.planner.model === want.model &&
              e.configuration.planner.thinking === want.thinking,
          );
  const plan = planIn(suite.id, pair.configuration.arm);
  const reference = referenceFor(pair, role, suite.id);
  const { found, passedOver } = pickBaseline(pair, matched, role, suite.id);
  if (found.length > 1) throw new Error(`${suite.id}: ${found.length} baselines for ${pair.id} (${role})`);
  if (!found.length) {
    return {
      ...base,
      baseline: null,
      reason:
        want.thinking == null
          ? `no proper baseline: the ${role}'s thinking level is not set or not recorded, so no single-model configuration can be matched to it`
          : reference
            ? `no proper baseline: the planned reference ${reference} has no matching runs in this suite`
            : passedOver.length
              ? `no proper baseline: the pair's planned run (${plan.id}) has no counted run of ${want.model} at ${want.thinking} alone; matching runs of other plans, not used: ${passedOver.map((e) => e.id).join(', ')}`
              : `no proper baseline: no single-model configuration of ${want.model} at ${want.thinking} in ${scaffold} ran in this suite`,
      near_matches_not_used: nearMatches(entries, pair, want, scaffold),
      notes: [
        ...pair.configuration.mismatches.map((m) => `pair: ${m}`),
        ...pair.configuration.inferred.map(
          (i) => `pair: ${i.field} inferred, not recorded (source in the entry\'s metadata.yaml)`,
        ),
      ],
    };
  }
  const b = found[0];
  const baselineOwner = entries.find((e) => batchesOf(e).includes(b));
  const pt = new Map(pair.perTask.map((t) => [t.task, t]));
  const common = b.perTask
    .filter((t) => pt.has(t.task))
    .map((t) => t.task)
    .sort();
  const bt = new Map(b.perTask.map((t) => [t.task, t]));
  const id = `${suite.id}/${pair.key}/${role}`;
  const res = pairedDiff(
    common.map((t) => ({ a: pt.get(t).resolved / pt.get(t).trials, b: bt.get(t).resolved / bt.get(t).trials })),
    `${id}/resolved`,
    { range: [-1, 1] },
  );
  const priced = common
    .map((t) => ({ a: pt.get(t).cost, b: bt.get(t).cost }))
    .filter((p) => p.a != null && p.b != null);
  const cost = pairedDiff(priced, `${id}/cost`);
  // The ratio of the two means over the same draws as the difference, so both intervals agree on which side is cheaper.
  const costRatio = priced.every((p) => p.b > 0)
    ? bootstrap(priced, (s) => sum(s.map((p) => p.a)) / sum(s.map((p) => p.b)), `${id}/cost`)
    : null;
  // Judged: per unit, the sets where both are candidates; the unit with most such sets is shown first. A task judged
  // in several sets counts once, by the mean over its sets. The tables show
  // the preference, how often judges rank the pair's patch above the baseline's; the score difference is published in JSON.
  // The baseline's patch may come from any batch of its configuration: judges see one patch of the single model, and the
  // batch a plan names for the solve rate and the cost is not always the one whose patches we hold. The pair's patch is
  // always from the batch compared.
  const sa = scoresFor(judging, pair.judgedIds);
  const sb = scoresFor(judging, baselineOwner.judgedIds);
  const prefs = preferencesFor(judging, pair.judgedIds, baselineOwner.judgedIds);
  const compared = preferencesFor(judging, pair.judgedIds, b.judgedIds);
  const units = [];
  for (const [unit, shares] of prefs) {
    const sets = [...shares.keys()].sort();
    // Null where the judges only ranked.
    const [ma, mb] = [sa.get(unit), sb.get(unit)];
    const byTask = (m) => perTask(new Map(sets.map((s) => [s, m.get(s)])), judging.get(unit).tasks);
    const tb = mb && byTask(mb);
    const d =
      ma &&
      pairedDiff(
        [...byTask(ma)].map(([t, a]) => ({ a, b: tb.get(t) })),
        `${id}/judged/${unit}`,
      );
    const byTaskShare = byTask(shares);
    const p = preference([...byTaskShare.values()], `${id}/preference/${unit}`);
    units.push({
      unit,
      sets: sets.length,
      tasks: byTaskShare.size,
      preference: { pair: p.share, ci95: p.ci, excludes_half: p.excludes_half },
      pair: d?.a ?? null,
      baseline: d?.b ?? null,
      diff: d?.diff ?? null,
      ci95: d?.ci ?? null,
      excludes_zero: d?.excludes_zero ?? null,
    });
  }
  const primary = primaryUnit(new Map(units.map((u) => [u.unit, u.sets])));
  units.sort((x, y) => (x.unit === primary ? -1 : y.unit === primary ? 1 : 0));
  const notes = conditionNotes(pair, b, units);
  for (const u of units) {
    const within = compared.get(u.unit)?.size ?? 0;
    if (within < u.sets)
      notes.push(
        `judged (${u.unit}): in ${u.sets - within} of ${u.sets} sets the baseline's patch is from another batch of its configuration`,
      );
  }
  if (want.model !== own.model)
    notes.push(
      `baseline chosen by us: ${want.model} at ${want.thinking} stands for ${own.model}, which has no runs by itself`,
    );
  if (owner !== pair)
    notes.push(
      `pair: only the ${pair.rows.length} runs of ${pair.configuration.arm}, of the entry's ${owner.rows.length}`,
    );
  const replacement = plan?.confirmation && Object.values(plan.confirmation).includes(b.configuration.arm);
  if (reference || passedOver.length || replacement) {
    const why = reference
      ? `from ${reference}, specified by the pair's plan (${plan.id})`
      : replacement
        ? `from the confirmation (${planOf(b.configuration.arm).id})`
        : plan
          ? `from the pair's planned run (${plan.id})`
          : 'from outside any planned run, as the pair is';
    const others = passedOver
      .filter((e) => !batchesOf(baselineOwner).includes(e))
      .map((e) => entries.find((x) => batchesOf(x).includes(e)).id);
    notes.push(
      `${baselineOwner === b ? `baseline ${why}` : `baseline: only the ${b.rows.length} runs of ${b.configuration.arm}, of the entry's ${baselineOwner.rows.length}, ${why}`}${others.length ? `; also matching, not used: ${others.join(', ')}` : ''}`,
    );
  }
  if (common.length < 2) notes.push('fewer than two common tasks: no interval');
  // Post-hoc task sets (records/SELECTION.md, "Outcome-dependent runs"): a comparison must never include runs whose outcomes chose its tasks.
  for (const f of pair.group.flagged ?? []) {
    if (!common.length || !common.every((t) => f.tasks.has(t))) continue;
    for (const e of [pair, b])
      if (f.selectedBy.includes(e.configuration.arm))
        throw new Error(`${pair.id} vs ${b.id}: ${e.configuration.arm} chose the post-hoc set ${f.id}`);
    notes.push(
      `common tasks are the post-hoc ${f.id} set, chosen from outcomes of ${f.selectedBy.join(' and ')} (neither side)`,
    );
  }
  for (const n of pair.group.posthoc?.nested ?? []) {
    const arms = [pair.configuration.arm, b.configuration.arm];
    if (arms.includes(n.arm) && arms.includes(n.selectedBy))
      throw new Error(`${pair.id} vs ${b.id}: ${n.selectedBy} chose the tasks of ${n.arm}`);
    for (const [side, e] of [
      ['pair', pair],
      ['single', b],
    ])
      if (e.configuration.arm === n.arm)
        notes.push(`${side} ran only the tasks on which ${n.selectedBy} did not resolve its run ${n.rep}`);
  }
  return {
    ...base,
    baseline: baselineOwner.id,
    baseline_arm: b.configuration.arm,
    ...(baselineOwner === b ? {} : { baseline_batch: batchUsed(baselineOwner, b) }),
    baseline_ranked: b.ranked,
    baseline_coverage: b.coverage.text,
    common_tasks: common.length,
    runs_pair: pair.rows.filter((r) => common.includes(taskOf(r))).length,
    runs_baseline: b.rows.filter((r) => common.includes(taskOf(r))).length,
    resolved_rate: {
      pair: res.a,
      baseline: res.b,
      diff: res.diff,
      ci95: res.ci ?? null,
      excludes_zero: res.excludes_zero,
      identical_on_every_task: res.identical,
    },
    cost_usd: {
      pair: cost.a,
      baseline: cost.b,
      diff: cost.diff,
      ci95: cost.ci ?? null,
      ratio_ci95: costRatio,
      excludes_zero: cost.excludes_zero,
      tasks: cost.n,
    },
    judged: units,
    notes,
    // Not published: what the average over pairs resamples (headline.mjs).
    per_task: common.map((task) => ({
      task,
      pair: pt.get(task).resolved / pt.get(task).trials,
      baseline: bt.get(task).resolved / bt.get(task).trials,
      pair_cost: pt.get(task).cost,
      baseline_cost: bt.get(task).cost,
    })),
  };
}

/**
 * The configurations that ran only on post-hoc subsets of a suite, as rows of the suite's own ranking (`guests`): each
 * is one subset entry with an estimated rate on the whole suite and the place it would take. The suite counts none of
 * these runs, so its entries, comparisons and counts stay as they are. The rows whose results picked the subset are
 * left out of the reference.
 */
function guestsOf(parent, subsets) {
  const g = parent.groups[0];
  // A configuration is here when the suite has a row of the same program, models and levels, whatever else differs:
  // an estimate beside a rate measured for the same models would only repeat it less well.
  const models = ({ configuration: c }) =>
    JSON.stringify(
      [c.scaffold, c.planner, c.executor, c.scout, c.session].map((r) => r && (r.model ? [r.model, r.thinking] : r)),
    );
  const here = new Set(parent.entries.map(models));
  const by = new Map();
  for (const s of subsets)
    for (const e of s.entries) {
      if (here.has(models(e)) || !RANKED_SCAFFOLDS.includes(e.configuration.scaffold)) continue;
      by.set(e.identity, [...(by.get(e.identity) ?? []), { s, e }]);
    }
  const guests = [];
  for (const from of by.values()) {
    // One subset entry stands for the configuration, the one with the most tasks: the row is that entry's, placed here.
    const { s, e } = from.sort(
      (a, b) =>
        b.e.perTask.length - a.e.perTask.length ||
        b.e.rows.length - a.e.rows.length ||
        a.s.suite.id.localeCompare(b.s.suite.id, 'en'),
    )[0];
    const estimate = estimateIn(g, e.perTask, `${g.id}/guest/${e.key}/estimate`, s.suite.posthoc.selectedBy);
    if (!estimate) continue;
    guests.push({
      id: e.id,
      identity: e.identity,
      configuration: e.configuration,
      entry: e,
      from: { suite: s.suite.id, entry: e.id, dir: e.dir },
      coverage: {
        tasks_run: e.perTask.length,
        tasks_in_suite: g.tasks.size,
        text: `${e.perTask.length}/${g.tasks.size}`,
      },
      estimate,
    });
  }
  return guests.sort((a, b) => b.estimate.value - a.estimate.value || a.id.localeCompare(b.id, 'en'));
}

/** The whole model: suites with entries and comparisons, post-hoc subsets no run counts on yet (`waiting`), and excluded rows. */
export function buildModel() {
  const judging = loadJudging();
  const prices = priceTables();
  const suites = [];
  const waiting = [];
  for (const suite of SUITES) {
    const sel = selectSuite(suite);
    if (suite.posthoc && !sel.considered.length) {
      waiting.push(suite);
      continue;
    }
    const { cfg, defs } = loadDefinitions(suite);
    const ctx = { cfg, defs, judging, prices };
    const keys = [...new Set(sel.counted.map(configKeyOf))];
    const uncounted = [...new Set(sel.considered.map(configKeyOf))].filter((k) => !keys.includes(k));
    if (uncounted.length) throw new Error(`${suite.id}: configurations with no counted run: ${uncounted.join(', ')}`);
    const entries = entriesOf(suite, keys, sel, ctx);
    const ids = new Set();
    for (const e of entries) {
      if (ids.has(e.id)) throw new Error(`${suite.id}: two entries named ${e.id}`);
      ids.add(e.id);
    }
    const info = SUITE_INFO[suite.id](sel.rows);
    const groups = taskGroups(suite, info, sel.considered, entries);
    entries.splice(0, entries.length, ...groups.flatMap((g) => rankGroup(g)));
    const comparisons = entries
      .filter((e) => e.configuration.mode === 'pair')
      .flatMap((e) =>
        batchesOf(e).flatMap((p) =>
          markBetter(
            (sameModel(p) ? ['planner'] : ['planner', 'executor']).map((role) =>
              compare(suite, entries, e, p, role, judging),
            ),
          ),
        ),
      );
    // Comparisons where both sides ran every task come first, then those where the pair did; order is otherwise kept.
    const tier = (c) => (isHeadline(c) ? 0 : c.pair_ranked ? 1 : 2);
    comparisons.sort((a, b) => tier(a) - tier(b));
    for (const e of entries) e.comparisons = comparisons.filter((c) => c.pair === e.id);
    suites.push({ suite, sel, entries, comparisons, info, groups });
  }
  for (const parent of suites)
    parent.guests = parent.suite.subsets?.length
      ? guestsOf(
          parent,
          suites.filter((s) => s.suite.posthoc?.parent === parent.suite.id),
        )
      : [];
  const excluded = EXCLUDED.map((x) => {
    const rows = x.records.flatMap((file) => readRows(file)).filter(x.include);
    return {
      id: x.id,
      title: x.title,
      records: x.records,
      rows: rows.length,
      run_ids: new Set(rows.map((r) => r.run_id)).size,
      tasks: new Set(rows.map(taskOf)).size,
      arms: [...new Set(rows.map((r) => r.arm))].sort(),
      reason: x.reason,
    };
  });
  return { suites, waiting, excluded };
}
