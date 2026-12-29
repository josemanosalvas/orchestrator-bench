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
import { roleLabel } from './configurations.mjs';
import {
  PLANNED_RUNS,
  configKeyOf,
  isEmptyPatch,
  isError,
  isIssue30Stall,
  isTimeout,
  isResolved,
  readRows,
  sessionOf,
  taskOf,
} from './selection.mjs';
import { BOOTSTRAP_B, BOOTSTRAP_SEED, round } from './stats.mjs';
import { answer, headline, headlineComparisons, publishHeadline } from './headline.mjs';
import { buildModel, FEW_JUDGED_SETS, isHeadline, MIN_TRIALS, SMALL_TASKS, pct, signed } from './model.mjs';
import { toYaml } from './yaml.mjs';
export { buildModel };

export const GENERATOR = 'analysis/scripts/build-leaderboard.mjs';
export const RESULTS_SCHEMA = 'orchestrator-bench/results@1';
export const METADATA_SCHEMA = 'orchestrator-bench/entry-metadata@1';
export const LEADERBOARD_SCHEMA = 'orchestrator-bench/leaderboard@1';

const ciPct = (ci) => (ci ? `[${(ci[0] * 100).toFixed(1)}, ${(ci[1] * 100).toFixed(1)}]` : '[no interval]');
const usd = (x) => (x == null ? '—' : `$${x.toFixed(3)}`);
const ppts = (x) => `${(x * 100).toFixed(1)} pts`;

// The model keeps rates, costs, scores and differences at full precision, so the
// Markdown formatters above round each number once. JSON and YAML publish them
// rounded to 4 decimals (2 for scores, patch-score differences and the cost
// total), by the two functions below.
const roundCi = (ci, dp) => ci?.map((x) => round(x, dp)) ?? null;
const publishRate = (r) => ({ ...r, value: round(r.value), ci95: roundCi(r.ci95) });
/** The statistics of an entry as published in JSON and YAML. */
function publishStats(st) {
  return {
    ...st,
    resolved_rate_runs: publishRate(st.resolved_rate_runs),
    resolved_rate_tasks: publishRate(st.resolved_rate_tasks),
    cost_usd: { ...st.cost_usd, mean_per_run: round(st.cost_usd.mean_per_run, 4) },
    ...(st.score ? { score: { ...st.score, mean: round(st.score.mean, 4) } } : {}),
    judged: st.judged
      ? {
          ...st.judged,
          mean: round(st.judged.mean, 2),
          units: st.judged.units.map((u) => ({ ...u, mean: round(u.mean, 2) })),
        }
      : null,
  };
}
/** A paired comparison as published in JSON. */
function publishComparison({ per_task, ...c }) {
  if (!c.baseline) return c;
  const pair = (m, dp) => ({
    ...m,
    pair: round(m.pair, dp),
    baseline: round(m.baseline, dp),
    diff: round(m.diff, dp),
    ci95: roundCi(m.ci95, dp),
  });
  return {
    ...c,
    resolved_rate: pair(c.resolved_rate, 4),
    cost_usd: { ...pair(c.cost_usd, 4), ratio_ci95: roundCi(c.cost_usd.ratio_ci95, 4) },
    judged: c.judged.map((u) => ({
      ...pair(u, 2),
      preference: { ...u.preference, pair: round(u.preference.pair, 4), ci95: roundCi(u.preference.ci95, 4) },
    })),
  };
}

// --- rendering -----------------------------------------------------------------

const thinkingCell = (c) =>
  c.executor ? `${c.planner.thinking ?? '—'} → ${c.executor.thinking ?? '—'}` : (c.planner.thinking ?? '—');
const taskRateCell = (s) => `${pct(s.resolved_rate_tasks.value)} ${ciPct(s.resolved_rate_tasks.ci95)}`;
const rateCell = (s) => `${pct(s.resolved_rate_runs.value)} ${ciPct(s.resolved_rate_runs.ci95)}`;
// The sets a configuration's patches were judged in. Their 0 to 10 scores stay in the records and the JSON: the tables compare by preference.
/** The judged sets both sides share, and their tasks where a task was judged more than once. */
const judgedOn = (j) =>
  `${plural(j.sets, 'set')}${j.tasks < j.sets ? ` on ${plural(j.tasks, 'task')}` : ''}, ${j.unit}`;
const judgedCell = (s) => {
  const unit = s.judged ? { unit: s.judged.primary, sets: s.judged.sets } : s.ranked?.[0];
  return unit ? `${plural(unit.sets, 'set')}, ${unit.unit}` : '—';
};
const md = (s) => String(s).replace(/\|/g, '\\|');

const RANK_RULE =
  'Configurations that completed every task of the task set are ranked by the resolved rate averaged over tasks; ties share a rank. One that ran part of the tasks has an estimated rate on the whole set and the place it would take among the ranked ones (analysis/README.md, "Estimated rate"). It takes no rank from them.';

/** An estimate as published: shares to four decimals. */
export function publishEstimate(est) {
  if (!est) return null;
  const r = (x) => round(x, 4);
  return {
    value: r(est.value),
    ci95: roundCi(est.ci95, 4),
    place: est.place,
    tasks_run: est.tasks_run,
    tasks_filled: est.tasks_filled,
    runs: est.runs,
    reference_rows: est.reference_rows,
    reference_on_tasks_run: r(est.reference_on_tasks_run),
    reference_on_all_tasks: r(est.reference_on_all_tasks),
    measured_shift: r(est.measured_shift),
    shift: r(est.shift),
    prior_runs: est.prior_runs,
  };
}
const estimateCell = (est) => `≈${pct(est.value)} ${ciPct(est.ci95)}`;

function leaderboardPlace(e) {
  return {
    task_set: e.group.id,
    task_set_basis: e.group.basis,
    tasks_in_task_set: e.coverage.tasks_in_suite,
    coverage: e.coverage.text,
    ranked: e.ranked,
    rank: e.rank,
    ranked_configurations: e.group.ranked.length,
    ...(e.ranked ? {} : { partial_task_set: e.taskSet }),
    ...(e.estimate ? { estimate: publishEstimate(e.estimate) } : {}),
    rule: RANK_RULE,
  };
}

function placeText(e) {
  const g = e.group;
  if (e.ranked) return `ranked ${e.rank} of ${g.ranked.length} by task-average resolution rate.`;
  if (e.compareOnly) return 'unranked, because it did not run in Pi. Compare it only with runs of the same program.';
  if (e.estimate)
    return `not ranked: it ran ${e.coverage.text} tasks (task set ${e.taskSet}). Estimated on all ${g.tasks.size}: ${estimateCell(e.estimate)}, about place ${e.estimate.place} of the ${g.ranked.length} ranked.`;
  if (g.unranked) return `not ranked: it ran ${e.coverage.text} tasks. ${g.unranked}`;
  return `unranked (task set ${e.taskSet}). Compare only within this task set.`;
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
      ...(c.arms ? { arms: c.arms } : { arm: c.arm, defined_in: c.defined_in }),
      scaffold: c.scaffold,
      scaffold_display: c.scaffold_display,
      harness: c.harness,
      mode: c.mode,
      model: c.model,
      planner: c.planner,
      executor: c.executor,
      ...(c.scout ? { scout: c.scout } : {}),
      ...(c.session ? { session: c.session } : {}),
      bash_guard: c.bash_guard,
      ...(c.bash_guard_observed ? { bash_guard_observed: c.bash_guard_observed } : {}),
      ...(c.review ? { review: c.review } : {}),
      prompt_version: c.prompt_version,
      setup: c.setup,
      inferred: c.inferred,
      observed: c.observed,
      mismatches: c.mismatches,
    },
    attempts: 'pass@1: each run is one attempt; repeated runs of a task are independent trials, never best-of-k',
    trials_per_task: e.stats.trials_per_task,
    ...(e.batchInfo ? { batches: e.batchInfo } : {}),
    grading: s.info.grading,
    harness: {
      repo_commits_note:
        e.harness.splitRuns === 0
          ? 'versions.repo of the records: the repository that held both the harness and the extension when the run was made'
          : e.harness.splitRuns === e.rows.length
            ? "versions.harness of the records: this repository; the extension's commits are under extension_commits (versions.extension)"
            : "versions.repo of the records written while one repository held both the harness and the extension, versions.harness of the later ones; the later ones' extension commits are under extension_commits",
      repo_commits: e.harness.repoCommits,
      runs_dirty: e.harness.dirty,
      runs_without_commit: e.harness.noVersions,
      runs: e.rows.length,
      ...(e.harness.splitRuns ? { extension_commits: e.harness.extensionCommits } : {}),
      program_versions: e.harness.programs,
    },
    price_basis: {
      label: 'estimate at list prices, USD per million tokens',
      tables: e.stats.cost_usd.price_tables,
      price_assumed: e.price.assumedRuns > 0,
      price_assumed_runs: e.price.assumedRuns,
      assumed_prices: e.price.aliases,
      not_counted: e.price.basisMissing,
    },
    date: e.date,
    date_rule: 'the latest ended_at among the counted runs (UTC)',
    selection: { rule: 'records/SELECTION.md', code: 'analysis/lib/selection.mjs' },
    assets: {
      records: s.suite.records,
      run_ids: 'results/results.json (completed_ids)',
      judging: [...new Set([...(e.stats.judged?.units ?? []), ...(e.stats.ranked ?? [])].map((u) => u.file))],
      trajectories: 'none published',
      patches: "none published; the records carry each patch's size and sha256 only",
    },
    flags: e.flags.map((f) => f.text),
  };
}

const OD_REASONS = {
  'later-run':
    'a later run of this configuration on a task it had already run; full-suite statistics use first runs only',
  'on-subset': "made on a post-hoc subset after it was chosen; counted in that subset's suite",
  'chose-subset': 'its outcome was one of those that chose this post-hoc subset',
  'before-subset': 'made on these tasks before the subset was chosen',
};
/** The rows of an entry's configuration that the selection rule set aside, by reason (they stay in records/). */
function setAsideOfEntry(s, e) {
  const ids = (rs) => rs.map((r) => r.run_id).sort();
  const lone = ids(e.setAside.infrastructure).filter((id) => s.sel.neverAttempted.includes(id));
  const od = {};
  for (const x of e.setAside.outcomeDependent) {
    const countedIn = x.subsets?.join(', ');
    (od[`${x.reason} ${countedIn ?? ''}`] ??= {
      reason: OD_REASONS[x.reason],
      ...(countedIn ? { counted_in: countedIn } : {}),
      run_ids: [],
    }).run_ids.push(x.row.run_id);
  }
  for (const v of Object.values(od)) v.run_ids.sort();
  return {
    rule: 'records/SELECTION.md ("Rules shared by every table", rules 1 and 4)',
    earlier_grades_of_counted_attempts: e.setAside.regrades,
    infrastructure_failures: {
      definition: e.setAside.infrastructure.some(isIssue30Stall)
        ? 'no model output, cost or change, or a session lost to the machine stall in issue #30 (records/SELECTION.md)'
        : `no model output, zero estimated cost, no change; replaced by a later run under the same id${lone.length ? `, except ${lone.join(', ')}` : ''}`,
      run_ids: ids(e.setAside.infrastructure),
    },
    reruns_after_a_real_attempt: {
      definition: 'a second real attempt under a run id; the first attempt counts',
      run_ids: ids(e.setAside.rerunAfterAttempt),
    },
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
    schema: RESULTS_SCHEMA,
    generated_by: GENERATOR,
    suite: suite.id,
    entry: e.id,
    configuration: e.key,
    selection: {
      rule: 'records/SELECTION.md',
      code: 'analysis/lib/selection.mjs',
      records: suite.records,
      run_ids_in_records: e.allRows.length,
      superseded_by_version: e.supRows.length,
    },
    unit_note:
      'A run is one agent session on one task. *_runs count runs and *_ids list run ids; *_instances count tasks. Void runs are left out of completed. Timeouts and empty patches are completed runs graded on their patch: an empty patch is unresolved, a timed-out run whose saved patch passes is resolved.',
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
    set_aside: setAsideOfEntry(s, e),
    per_task: Object.fromEntries(
      e.perTask.map((t) => [t.task, { trials: t.trials, resolved: t.resolved, run_ids: [...t.run_ids].sort() }]),
    ),
    statistics: publishStats(e.stats),
    flags: e.flags.map((f) => ({ code: f.code, text: f.text })),
    ...(e.configuration.mode === 'pair' ? { paired_comparisons: e.comparisons.map(publishComparison) } : {}),
  };
}

function comparisonMarkdown(c) {
  // A pair that pools several batches has one comparison per batch and model.
  const single = `${c.wanted.replace(/ at (.+?), alone, in .*$/, ' $1')}${c.better_model ? ', its better model' : ''}`;
  const heading = c.pair_batch ? `### \`${c.pair_arm}\` against ${single}` : `### Against ${single}`;
  if (!c.baseline) {
    const near = c.near_matches_not_used.map((n) => `- ${n.entry} (${n.why})`);
    return [
      heading,
      '',
      `${c.reason.replace(/^no proper baseline: /, '').replace(/^./, (s) => s.toUpperCase())}.`,
      ...(near.length ? ['', 'Excluded alternatives', '', ...near] : []),
    ];
  }
  const x = comparisonCells(c);
  const j = c.judged[0];
  return [
    heading,
    '',
    `| ${plural(c.common_tasks, 'shared task')} | Pair | [Baseline](../${c.baseline}/README.md) | Difference [95%] |`,
    '|---|---:|---:|---:|',
    `| Trials | ${c.runs_pair} | ${c.runs_baseline} | — |`,
    `| Resolved | ${pct(c.resolved_rate.pair)} | ${pct(c.resolved_rate.baseline)} | ${x.dResolved} |`,
    `| Mean cost per task | ${usd(c.cost_usd.pair)} | ${usd(c.cost_usd.baseline)} | ${x.dCost} |`,
    '',
    j ? `Judges prefer the pair in ${x.prefer} of judgements (${judgedOn(j)}).` : 'No shared judged sets.',
    ...(c.notes.length ? ['', ...c.notes.map((note) => `- ${note}`)] : []),
  ];
}

function entryReadme(s, e) {
  const c = e.configuration;
  const st = e.stats;
  const L = [];
  const root = '../'.repeat(3); // Entries live in experiments/<suite>/<configuration>.
  const models = c.executor ? pairLabel(c) : roleLabel(c.planner);
  L.push(`# ${s.suite.title}: ${models}`, '');
  L.push(
    `${c.scaffold_display} · ${(c.arms ?? [c]).map((a) => `[\`${a.arm}\`](${root}${a.defined_in})`).join(', ')} · ${c.mode}`,
    '',
  );
  if (!c.planner.thinking || (c.executor && !c.executor.thinking))
    L.push('- The records omit one or more thinking levels.');
  if (c.scout)
    L.push(
      `- Scout phase first: \`${c.scout.model}\`, thinking ${c.scout.thinking}, at most ${c.scout.timeout_sec} s.`,
    );
  if (c.session) L.push(`- Session kind: ${c.session.kind}; scripted user: ${c.session.user}.`);
  if (c.bash_guard && c.executor) L.push(`- Bash guard: ${c.bash_guard}.`);
  if (c.review) L.push(`- Planner review: ${c.review}.`);
  if (c.inferred.length)
    L.push(`- Inferred from usage: ${c.inferred.map((i) => i.field).join(', ')}. See [sources](metadata.yaml).`);
  if (L.at(-1)) L.push('');
  L.push('## Results', '');
  const { min, max, median } = st.trials_per_task;
  const trials = min === max ? plural(min, 'trial') : `${min} to ${max} trials (median ${median})`;
  L.push(
    `- Coverage: ${e.coverage.text} tasks${e.group.title ? ` in ${e.group.title.toLowerCase()}` : ''}, ${trials} per task.`,
  );
  L.push(`- Resolved: ${st.resolved_runs} of ${st.runs} runs, ${rateCell(st)} (95% interval).`);
  if (taskRateCell(st) !== rateCell(st)) L.push(`- Task average: ${taskRateCell(st)}.`);
  if (st.score) L.push(`- Mean score (share of hidden tests passed): ${(st.score.mean * 100).toFixed(1)}%.`);
  L.push(`- Mean cost per run: ${usd(st.cost_usd.mean_per_run)}.`);
  L.push(`- Time per run: median ${st.wall_clock_s.median} s, mean ${st.wall_clock_s.mean} s.`);
  if (st.judged) L.push(`- Judged: ${st.judged.units.map((u) => `${plural(u.sets, 'set')} (${u.unit})`).join(', ')}.`);
  if (st.ranked)
    L.push(`- Ranked by judges: ${st.ranked.map((u) => `${plural(u.sets, 'set')} (${u.unit})`).join(', ')}.`);
  L.push(`- Leaderboard: ${placeText(e)}`);
  if (e.voidRows.length) L.push(`- Void runs left out: ${e.voidRows.length}.`);
  if (e.supRows.length) L.push(`- Runs of a superseded version left out: ${e.supRows.length}.`);
  const sa = setAsideOfEntry(s, e);
  const failures = sa.infrastructure_failures.run_ids;
  const lone = failures.filter((id) => s.sel.neverAttempted.includes(id)).length;
  if (failures.length > lone) L.push(`- Retried infrastructure failures: ${failures.length - lone}.`);
  if (lone) L.push(`- Infrastructure failures not retried under the same ID: ${lone}.`);
  if (sa.reruns_after_a_real_attempt.run_ids.length)
    L.push(`- Excluded repeat attempts: ${sa.reruns_after_a_real_attempt.run_ids.length}.`);
  for (const o of sa.outcome_dependent)
    L.push(
      `- Set aside as outcome-dependent, ${plural(o.run_ids.length, 'run')}: ${o.reason}${
        o.counted_in
          ? ` (${o.counted_in
              .split(', ')
              .map((x) => `\`${x}\``)
              .join(', ')})`
          : ''
      }.`,
    );
  L.push('');
  // Coverage and trial counts already appear in the results.
  const limits = e.flags.filter((f) => !['trials', 'tasks', 'unequal-trials', 'inferred'].includes(f.code));
  if (limits.length) {
    L.push('## Limitations', '');
    for (const f of limits) L.push(`- ${f.text[0].toUpperCase()}${f.text.slice(1)}.`);
    L.push('');
  }
  if (c.mode === 'pair') {
    L.push('## Single-model comparisons');
    if (e.comparisons.some((cmp) => cmp.baseline)) {
      L.push('', 'Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.');
    }
    for (const cmp of e.comparisons) L.push('', ...comparisonMarkdown(cmp));
    L.push('');
  }
  L.push(
    `[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](${root}${s.suite.records}) · [Methods](${root}analysis/README.md#statistics) · [Flags](${root}docs/leaderboard.md#flags)`,
    '',
  );
  return L.join('\n');
}

export function leaderboardJson(model) {
  return {
    schema: LEADERBOARD_SCHEMA,
    generated_by: GENERATOR,
    definitions: 'analysis/README.md#statistics',
    bootstrap: { resamples: BOOTSTRAP_B, seed: BOOTSTRAP_SEED, level: 0.95 },
    thresholds: { min_trials_per_task: MIN_TRIALS, small_task_count: SMALL_TASKS, few_judged_sets: FEW_JUDGED_SETS },
    headline: publishHeadline(headline(model)),
    suites: model.suites.map((s) => ({
      id: s.suite.id,
      title: s.suite.title,
      records: s.suite.records,
      tasks_in_suite: s.info.tasks_in_suite,
      counted_runs: s.sel.counted.length,
      set_aside: setAsideCounts(s),
      ...(s.suite.posthoc
        ? {
            posthoc_subset_of: s.suite.posthoc.parent,
            selection: s.suite.posthoc.selection,
            selected_by: s.suite.posthoc.selectedBy,
            ranked: false,
          }
        : {}),
      ...(s.suite.unranked ? { ranked: false, unranked_because: s.suite.unranked } : {}),
      ...(s.suite.firstRunOnly
        ? { runs_counted: 'first run per configuration and task, plus all planned trials' }
        : {}),
      ...(s.sel.planned.length ? { planned_runs: plannedRunsOf(s) } : {}),
      rank_rule: RANK_RULE,
      task_sets: s.groups.map((g) => ({
        id: g.id,
        title: g.title,
        tasks: g.tasks.size,
        basis: g.basis,
        ranked: g.ranked.map((e) => e.id),
        partial: g.partial.map((e) => e.id),
        estimated: g.partial.filter((e) => e.estimate).map((e) => e.id),
        partial_task_sets: g.taskSets,
      })),
      ...(s.guests.length
        ? {
            estimated_from_subsets: s.guests.map((x) => ({
              entry: x.id,
              from: { suite: x.from.suite, path: x.from.dir },
              scaffold: x.configuration.scaffold,
              mode: x.configuration.mode,
              planner: roleLabel(x.configuration.planner),
              executor: roleLabel(x.configuration.executor),
              coverage: x.coverage.text,
              runs: x.entry.stats.runs,
              estimate: publishEstimate(x.estimate),
            })),
          }
        : {}),
      entries: s.entries
        .map((e) => [e, publishStats(e.stats)])
        .map(([e, published]) => ({
          ranked: e.ranked,
          rank: e.rank,
          ...(e.compareOnly ? { compare_only: true } : {}),
          coverage: e.coverage.text,
          task_set: e.group.id,
          ...(e.ranked ? {} : { partial_task_set: e.taskSet }),
          ...(e.estimate ? { estimate: publishEstimate(e.estimate) } : {}),
          entry: e.id,
          path: e.dir,
          arm: e.configuration.arm,
          ...(e.configuration.screen ? { screen: true } : {}),
          ...(e.configuration.pilot ? { pilot: true } : {}),
          ...(e.batchInfo ? { batches: e.batchInfo } : {}),
          scaffold: e.configuration.scaffold,
          mode: e.configuration.mode,
          planner: roleLabel(e.configuration.planner),
          executor: roleLabel(e.configuration.executor),
          ...(e.configuration.review ? { review: e.configuration.review } : {}),
          ...(e.configuration.session ? { session: e.configuration.session } : {}),
          tasks: e.stats.tasks,
          runs: e.stats.runs,
          trials_per_task: e.stats.trials_per_task,
          resolved_runs: e.stats.resolved_runs,
          resolved_rate_runs: published.resolved_rate_runs,
          resolved_rate_tasks: published.resolved_rate_tasks,
          mean_cost_usd: published.cost_usd.mean_per_run,
          price_tables: e.stats.cost_usd.price_tables.map((t) => t.version),
          price_assumed: e.price.assumedRuns > 0,
          judged: e.stats.judged
            ? { mean: published.judged.mean, sets: e.stats.judged.sets, unit: e.stats.judged.primary }
            : null,
          date: e.date,
          flags: e.flags.map((f) => f.code),
        })),
      comparisons: s.comparisons.map(publishComparison),
    })),
    excluded: model.excluded,
  };
}

const notesCell = (c) => (c.notes.length ? md(c.notes.join('; ')) : '—');
const pairLabel = (c) => `${roleLabel(c.planner)} → ${roleLabel(c.executor)}${c.review ? ` (review ${c.review})` : ''}`;
/** The numbers of a comparison that has a baseline, as table cells. */
function comparisonCells(c) {
  const r = c.resolved_rate;
  const k = c.cost_usd;
  const j = c.judged[0];
  const ex = [
    r.excludes_zero ? 'resolved' : null,
    k.excludes_zero ? 'cost' : null,
    j?.preference.excludes_half ? 'judges' : null,
  ].filter(Boolean);
  const ci = (x, f) => (x.ci95 ? ` [${f(x.ci95[0])}, ${f(x.ci95[1])}]` : ' [no interval]');
  return {
    resolved: `${pct(r.pair)} vs ${pct(r.baseline)}`,
    dResolved: `${signed(r.diff, ppts)}${ci(r, (x) => (x * 100).toFixed(1))}`,
    dCost: `${signed(k.diff, usd)}${ci(k, (x) => x.toFixed(3))}`,
    prefer: j ? `${pct(j.preference.pair)}${ci(j.preference, (x) => (x * 100).toFixed(1))}` : '—',
    excludes: ex.length ? ex.join(', ') : 'none',
  };
}

/** What the selection rule set aside in a suite, by reason, as counts (records/SELECTION.md). */
function setAsideCounts(s) {
  const k = (kind) => s.sel.rerunRows.filter((x) => x.kind === kind).length;
  const graded = new Map(s.sel.considered.map((r) => [r.run_id, r]));
  const voidChanged = s.sel.rerunRows.filter(
    (x) =>
      x.kind === 'regrade' &&
      graded.has(x.row.run_id) &&
      sessionOf(graded.get(x.row.run_id)) === sessionOf(x.row) &&
      (x.row.void ?? null) !== (graded.get(x.row.run_id).void ?? null),
  );
  const o = (reason) => s.sel.outcomeDependent.filter((x) => x.reason === reason).length;
  return {
    regrade_rows: k('regrade'),
    regrade_rows_with_another_void_verdict: voidChanged.length,
    infrastructure_failures: k('infrastructure'),
    reruns_after_attempt: k('rerun-after-attempt'),
    outcome_dependent: {
      later_runs: o('later-run'),
      on_posthoc_subset: o('on-subset'),
      chose_the_subset: o('chose-subset'),
      before_the_subset: o('before-subset'),
    },
    void_runs: s.sel.voided.length,
    superseded_version_runs: s.sel.superseded.length,
    ...(s.sel.heldOut.length ? { held_out_ids: s.sel.heldOut.map((r) => r.run_id).sort() } : {}),
    never_attempted_run_ids: s.sel.neverAttempted.length,
  };
}

function setAsideText(s, model) {
  const c = setAsideCounts(s);
  const od = c.outcome_dependent;
  const ph = s.suite.posthoc;
  const onSubsets = new Map();
  for (const { reason, subsets } of s.sel.outcomeDependent) {
    if (reason === 'on-subset') {
      const k = subsets.map((x) => `\`${x}\``).join(' and ');
      onSubsets.set(k, (onSubsets.get(k) ?? 0) + 1);
    }
  }
  // Rows this suite rejects that another suite of the same file takes, by that suite.
  const elsewhere = new Map();
  for (const r of readRows(s.suite.records).filter((r) => !s.suite.include(r))) {
    const other = model.suites.find((x) => x.suite.records === s.suite.records && x.suite.include(r));
    if (other) elsewhere.set(other.suite.id, (elsewhere.get(other.suite.id) ?? 0) + 1);
  }
  const outside = s.sel.outside - [...elsewhere.values()].reduce((a, b) => a + b, 0);
  const failures = s.sel.rerunRows.filter((x) => x.kind === 'infrastructure').map((x) => x.row);
  const otherFailures = failures.filter((r) => !isIssue30Stall(r));
  const stalled = failures.length - otherFailures.length;
  const lone = otherFailures.filter((r) => s.sel.neverAttempted.includes(r.run_id)).length;
  const failureText = (n) => `${plural(n, 'infrastructure failure')} (no model output, zero cost, no change)`;
  const parts = [
    outside ? `${plural(outside, 'row')} of other programs or tasks ([list](#not-in-the-leaderboard))` : null,
    ...[...elsewhere].map(([id, n]) => `${plural(n, 'Antigravity row')}, taken by \`${id}\` instead`),
    c.regrade_rows
      ? `${plural(c.regrade_rows, 'earlier grade')} of the same patch${c.regrade_rows_with_another_void_verdict ? ` (the re-grade changed ${c.regrade_rows_with_another_void_verdict} void decisions)` : ''}`
      : null,
    stalled
      ? `${plural(stalled, 'timeout')} during the machine stall in [issue #30](../records/SELECTION.md#issue-30-machine-stall)`
      : null,
    otherFailures.length > lone
      ? `${failureText(otherFailures.length - lone)}, replaced by a later run under the same id`
      : null,
    lone ? `${failureText(lone)}, not retried under the same id` : null,
    c.reruns_after_attempt
      ? `${plural(c.reruns_after_attempt, 'real attempt')} under an ID already used for a real attempt`
      : null,
    ...[...onSubsets].map(
      ([ids, n]) => `${plural(n, 'run')} made on a post-hoc subset after it was chosen, counted in ${ids} instead`,
    ),
    od.later_runs
      ? `${od.later_runs} later runs of a configuration on a task it had already run (full-suite statistics use first runs only)`
      : null,
    od.chose_the_subset
      ? `${od.chose_the_subset} runs whose outcomes chose this subset (${ph.definingRep === 1 ? 'run 1' : `runs 1–${ph.definingRep}`} of ${ph.selectedBy.map((x) => `\`${x}\``).join(', ')} on these tasks)`
      : null,
    od.before_the_subset ? `${od.before_the_subset} runs made on these tasks before the subset was chosen` : null,
    c.void_runs ? plural(c.void_runs, 'void run') : null,
    c.held_out_ids ? `${c.held_out_ids.length} runs kept separate from the active screen or confirmation` : null,
    c.superseded_version_runs ? `${c.superseded_version_runs} runs of superseded versions` : null,
  ].filter(Boolean);
  return parts.length ? `Not counted:\n\n- ${parts.join('\n- ')}` : 'All rows count.';
}

/** The planned runs counted in a suite (records/SELECTION.md, rule 4), with their counted trials. */
function plannedRunsOf(s) {
  return PLANNED_RUNS.filter((p) => s.sel.planned.some((r) => p.arms.includes(configKeyOf(r)))).map((p) => ({
    id: p.id,
    plan: p.plan,
    fixed_at: p.fixedAt,
    ...(p.armsFixedAt ? { arms_fixed_at: p.armsFixedAt } : {}),
    ...(p.endedAt ? { ended_at: p.endedAt } : {}),
    trials_per_task: p.trials,
    ...(p.repeats ? { repeats: { tasks_file: p.repeats.tasksFile, other_trials: p.repeats.otherTrials } } : {}),
    arms: p.arms,
    ...(p.baselines ? { baselines: p.baselines } : {}),
    ...(p.screen ? { screen: true, confirmation: p.confirmation } : {}),
    counted_runs: s.sel.planned.filter((r) => p.arms.includes(configKeyOf(r))).length,
  }));
}
function plannedText(s) {
  const runs = plannedRunsOf(s);
  if (!runs.length) return '';
  return ` For plans fixed before seeing results, every scheduled trial counts across all ${s.info.tasks_in_suite} tasks (${runs.map((p) => `${p.arms.map((a) => `\`${a}\``).join(', ')}: ${plural(p.trials_per_task, 'trial')}${p.repeats ? ` on the tasks of ${p.repeats.tasks_file} and ${p.repeats.other_trials} on the others` : ''}, documented in ${p.plan}`).join('; ')}).`;
}

function leaderboardMd(model) {
  const L = [];
  L.push('# Leaderboard', '');
  L.push(
    'Configurations that completed the full task set are ranked by the mean resolution rate across tasks. Ties share a rank. A configuration that ran part of the tasks stands among them with an [estimated rate](../analysis/README.md#estimated-rate), marked ≈, and the place it would take. Its measured rate holds for its own tasks only: compare it with rows of the same task-set letter.',
    '',
  );
  L.push(
    'Intervals are 95%. Each task has equal weight in the task average. The run share gives more weight to tasks with more trials. Costs use list prices. "Judged" counts the sets in which blind judges ranked the patches. [Pair versus each model alone](#pair-versus-each-model-alone) shows which patches they preferred.',
    '',
  );
  L.push(
    '[Selection rules](../records/SELECTION.md) · [Statistics](../analysis/README.md#statistics) · [Experiments](../experiments/README.md) · [Download JSON](../experiments/leaderboard.json)',
    '',
  );
  L.push('Regenerate from published records with `npm run build:leaderboard`.', '');
  // `estimated` puts the estimate in place of the measured task average and the task-set letter after the coverage.
  const cells = (e, estimated = false) => {
    const c = e.configuration;
    const name = `[${c.planner.model}](../${e.dir}/README.md)`;
    return `${c.scaffold}${c.session ? ` (${c.session.kind}, ${c.session.user})` : ''}${c.scout ? ' + scout' : ''} | ${c.mode} | ${name} | ${c.executor ? md(c.executor.model) : '—'} | ${thinkingCell(c)} | ${e.coverage.text}${estimated ? ` (${e.taskSet})` : ''} | ${e.stats.runs} | ${estimated ? estimateCell(e.estimate) : taskRateCell(e.stats)} | ${rateCell(e.stats)} | ${usd(e.stats.cost_usd.mean_per_run)}${e.price.assumedRuns ? ' (assumed price)' : ''} | ${judgedCell(e.stats)} | ${e.date} | ${e.flags.map((f) => f.short).join('; ')} |`;
  };
  // A configuration that ran only on a post-hoc subset: the row is its subset entry's, with the estimate on this suite.
  const guestCells = (x) => {
    const c = x.configuration,
      e = x.entry;
    const name = `[${c.planner.model}](../${e.dir}/README.md)`;
    return `${c.scaffold}${c.scout ? ' + scout' : ''} | ${c.mode} | ${name} | ${c.executor ? md(c.executor.model) : '—'} | ${thinkingCell(c)} | ${x.coverage.text} | ${e.stats.runs} | ${estimateCell(x.estimate)} | ${rateCell(e.stats)} | ${usd(e.stats.cost_usd.mean_per_run)}${e.price.assumedRuns ? ' (assumed price)' : ''} | ${judgedCell(e.stats)} | ${e.date} | estimated; post-hoc task set (\`${x.from.suite}\`) |`;
  };
  const head =
    'Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |';
  const rule = '---|---|---|---|---|---|---|---|---|---|---|---|---|';
  for (const s of model.suites) {
    L.push(`## ${s.suite.title}`, '');
    const src = s.info.task_source;
    L.push(
      `${s.info.tasks_in_suite} tasks; task source: ${src.benchmark}${src.version ? ` (${src.version.length === 40 ? src.version.slice(0, 7) : src.version})` : ''}. ${s.sel.counted.length} counted runs from \`${s.suite.records}\`.`,
      '',
    );
    if (s.suite.firstRunOnly)
      L.push(
        `Only the first run per configuration and task counts by default.${s.suite.subsets?.length ? ` ${s.suite.subsets.length === 1 ? 'A separate section covers' : 'Separate sections cover'} later runs on the selected tasks.` : ''}${plannedText(s)}`,
        '',
      );
    if (s.suite.posthoc)
      L.push(
        `We selected ${s.suite.posthoc.selection} (\`${s.suite.posthoc.tasksFile}\`). Only subsequent runs count. These results apply to the selected tasks alone.`,
        '',
      );
    if (s.suite.unranked) L.push(`${s.suite.unranked} They have no ranks and are not in the headline.`, '');
    L.push(setAsideText(s, model), '');
    for (const w of model.waiting.filter((x) => x.posthoc.parent === s.suite.id)) {
      L.push(`No run counts yet on \`${w.id}\`: ${w.posthoc.selection} ([task list](../${w.posthoc.tasksFile})).`, '');
    }
    if (s.groups.length > 1)
      L.push(
        `Ranked separately by ${s.suite.id === 'session' ? 'session kind' : 'task set'}: ${s.groups.map((g) => `${g.title.toLowerCase()} (${g.tasks.size} tasks)`).join(' and ')}; the task lists do not overlap.`,
        '',
      );
    for (const g of s.groups) {
      const h = (x) => `### ${g.title ? `${g.title}, ${x.toLowerCase()}` : x}`;
      const estimated = g.partial.filter((e) => e.estimate);
      const guests = g === s.groups[0] ? s.guests : [];
      if (g.ranked.length) {
        const more = estimated.length + guests.length;
        L.push(
          h(
            `Ranked: completed all ${g.tasks.size} tasks (${g.ranked.length} configuration${g.ranked.length === 1 ? '' : 's'})${more ? `, and ${more} estimated from part of them` : ''}`,
          ),
          '',
        );
        // One list by rate. An estimate from a few runs is the best of many by luck more often than a measured row is,
        // so none stands above the rows of rank 1.
        const rows = [
          ...g.ranked.map((e) => ({
            place: e.rank,
            order: 0,
            at: e.stats.resolved_rate_tasks.value,
            text: `| ${e.rank} | ${cells(e)}`,
          })),
          ...estimated.map((e) => ({
            place: e.estimate.place,
            order: 1,
            at: e.estimate.value,
            text: `| ≈${e.estimate.place} | ${cells(e, true)}`,
          })),
          ...guests.map((x) => ({
            place: x.estimate.place,
            order: 1,
            at: x.estimate.value,
            text: `| ≈${x.estimate.place} | ${guestCells(x)}`,
          })),
        ];
        rows.sort(
          (a, b) =>
            a.place - b.place ||
            (a.place === 1 ? a.order - b.order : 0) ||
            round(b.at) - round(a.at) ||
            a.order - b.order,
        );
        L.push(`| # | ${head}`, `|---|${rule}`);
        for (const r of rows) L.push(r.text);
        L.push('');
        if (more) {
          L.push(
            `≈ marks an [estimated rate](../analysis/README.md#estimated-rate) and the place it would take. No estimate is listed above the best measured row. The runs column still gives the measured rate on the tasks run.`,
            '',
          );
          for (const t of g.taskSets.filter((x) => estimated.some((e) => e.taskSet === x.label)))
            L.push(`- Set ${t.label}: ${t.description}.`);
          if (estimated.length) L.push('');
        }
      } else if (!g.posthoc && !g.unranked) {
        L.push(h('Ranked'), '', `No configuration completed all ${g.tasks.size} tasks, so none is ranked.`, '');
      }
      // Rows of another program are in the comparisons below, not beside the Pi rows.
      const partial = g.partial.filter((e) => !e.compareOnly && !e.estimate);
      if (partial.length && (g.posthoc || g.unranked)) {
        L.push(
          h(
            `${g.posthoc ? 'Post-hoc subset, not' : 'Not'} ranked (${partial.length} configuration${partial.length === 1 ? '' : 's'})`,
          ),
          '',
        );
      } else if (partial.length) {
        L.push(h(`Too few tasks to estimate (${partial.length} configuration${partial.length === 1 ? '' : 's'})`), '');
      }
      if (partial.length) {
        L.push(`| Task set | ${head}`, `|---|${rule}`);
        for (const e of partial) L.push(`| ${e.taskSet} | ${cells(e)}`);
        L.push('');
        for (const t of g.taskSets.filter((x) => partial.some((e) => e.taskSet === x.label)))
          L.push(`- Set ${t.label}: ${t.description}.`);
        L.push('');
      }
    }
  }
  L.push('## Pair versus each model alone', '');
  L.push(
    'Each baseline runs one model of the pair by itself, at the same thinking level. "Better" marks the one that resolved more of the shared tasks; ties go to the model judges prefer. Coverage shows completed tasks for each side. Rows with full coverage come first.',
    '',
  );
  L.push(
    'Differences subtract the baseline from the pair. Resolution and cost weight shared tasks equally. Judge preference is the share of judgements that rank the patch of the pair above the baseline, averaged over the sets of each task, then over shared tasks: 50% is no preference. The paired bootstrap resamples tasks. Notes flag differences in run conditions.',
    '',
  );
  L.push(outsideSummary(model), '');
  L.push(
    '| Suite | Pair | Baseline | Better | Coverage (pair / single) | Common tasks | Runs (pair / single) | Resolved, pair vs single | Δ resolved [95%] | Δ cost per task [95%] | Judges prefer the pair [95%] (sets, unit) | Excludes zero (judges: 50%) | Notes |',
  );
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of model.suites) {
    for (const c of s.comparisons) {
      const { configuration: p, dir } = s.entries.find((e) => e.id === c.pair);
      const pairCell = `${p.scaffold}: [${pairLabel(p)}](../${dir}/README.md)${p.session ? ` (${p.session.kind}, ${p.session.user})` : ''}`;
      if (!c.baseline) {
        L.push(
          `| ${s.suite.id} | ${pairCell} | none: ${md(c.reason.replace(/^no proper baseline: /, ''))}${c.near_matches_not_used.length ? `; not substituted: ${c.near_matches_not_used.map((n) => `\`${n.entry}\``).join(', ')}` : ''} | — | ${c.pair_coverage} / — | — | — | — | — | — | — | — | ${notesCell(c)} |`,
        );
        continue;
      }
      const base = s.entries.find((e) => e.id === c.baseline);
      const x = comparisonCells(c);
      L.push(
        `| ${s.suite.id} | ${pairCell} | ${base.configuration.scaffold}: [${roleLabel(base.configuration.planner)}](../${base.dir}/README.md) | ${c.better_model ? 'yes' : '—'} | ${c.pair_coverage} / ${c.baseline_coverage} | ${c.common_tasks} | ${c.runs_pair} / ${c.runs_baseline} | ${x.resolved} | ${x.dResolved} | ${x.dCost} | ${c.judged[0] ? `${x.prefer} (${judgedOn(c.judged[0])})` : '—'} | ${x.excludes} | ${notesCell(c)} |`,
      );
    }
  }
  L.push('');
  L.push('## Not in the leaderboard', '');
  for (const x of model.excluded) {
    const files = x.records.map((f) => `[${f.split('/').slice(1, -1).join('/')}](../${f})`).join(', ');
    L.push(`- ${x.title}: ${x.rows} rows, ${x.run_ids} run IDs, ${x.tasks} tasks (${files}).`);
  }
  const hasFlag = (code) => model.suites.some((s) => s.entries.some((e) => e.flags.some((f) => f.code === code)));
  L.push('', '## Flags', '');
  L.push(
    `- Trial and task counts flag fewer than ${MIN_TRIALS} trials per task or fewer than ${SMALL_TASKS} tasks. With uneven trials, the run rate weights some tasks more heavily.`,
  );
  L.push(
    '- `N batches` pools runs of one configuration made at different times. Each comparison above uses one batch and names it in its notes. `prompt wording differs` means the batches of a pair ran differently worded planner or executor prompts.',
  );
  L.push(
    '- `dirty N%` gives the share of runs with uncommitted harness changes. `runs no commit` counts missing revisions.',
  );
  if (hasFlag('price')) L.push('- `price assumed` uses rates from another model.');
  L.push(`- Judging flags mark missing scores or fewer than ${FEW_JUDGED_SETS} judged sets.`);
  if (hasFlag('mismatch')) L.push('- `model/level mismatch` marks a difference from the arm definition.');
  if (hasFlag('inferred')) L.push('- `inferred field` marks a missing setting recovered from records.');
  if (hasFlag('estimated'))
    L.push(
      '- `estimated` means the configuration ran part of the task set: its rate on the whole set is an [estimate](../analysis/README.md#estimated-rate).',
    );
  L.push('- `post-hoc task set` means earlier outcomes determined the subset.', '');
  return L.join('\n');
}

function experimentsReadme(model) {
  const L = [];
  L.push('# Experiments', '');
  L.push(
    'Each suite has one directory per configuration, dated by its last counted run. Open `metadata.yaml` for settings and prices or `results/results.json` for individual trials.',
    '',
  );
  L.push(
    '[Leaderboard](../docs/leaderboard.md) · [JSON](leaderboard.json) · [Rebuild instructions](../analysis/README.md)',
    '',
  );
  L.push('| Suite | Entries | Counted runs | Records |');
  L.push('|---|---|---|---|');
  for (const s of model.suites)
    L.push(
      `| \`${s.suite.id}\` | ${s.entries.length} | ${s.sel.counted.length} | [\`${s.suite.records}\`](../${s.suite.records}) |`,
    );
  L.push('');
  return L.join('\n');
}

// --- the README's results block ----------------------------------------------
// README.md is written by hand except for the text between two comments. The
// block gives the average pair against its better model in words and the pairs
// behind it as a table, with the ranked table of the main suite between them.
// docs/leaderboard.md has everything else.

export const README_FILE = 'README.md';
export const README_START =
  '<!-- leaderboard:start (generated by analysis/scripts/build-leaderboard.mjs; do not edit between the markers) -->';
export const README_END = '<!-- leaderboard:end -->';
/** The suite whose ranked table the README shows. */
export const README_SUITE = 'swe-rebench';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The text between the README's markers, as a Markdown fragment. Links are relative to the repository root. */
export function readmeBlock(model) {
  const main = model.suites.find((s) => s.suite.id === README_SUITE);
  if (!main) throw new Error(`README block: no suite ${README_SUITE}`);
  const g = main.groups[0];
  const summary = readmeSummary(model);
  const L = [...summary.words, ''];
  L.push(`### ${main.suite.title}`, '');
  L.push(
    `Ranked configurations completed all ${g.tasks.size} tasks. Each task has equal weight. Brackets show 95% intervals.`,
    '',
  );
  L.push('| Configuration | Runs | Resolved | USD per run |');
  L.push('|---|---:|---:|---:|');
  for (const e of g.ranked) {
    const c = e.configuration;
    const models = c.executor ? pairLabel(c) : roleLabel(c.planner);
    L.push(
      `| [${c.scaffold}${c.scout ? ' + scout' : ''}: ${models}](${e.dir}/README.md) | ${e.stats.runs} | ${taskRateCell(e.stats)} | ${usd(e.stats.cost_usd.mean_per_run)} |`,
    );
  }
  L.push('');
  const more = g.partial.filter((e) => e.estimate).length + main.guests.length;
  if (more)
    L.push(
      `${plural(more, 'more configuration')} ran part of the tasks. The [leaderboard](docs/leaderboard.md#${main.suite.id}) places ${more === 1 ? 'it' : 'them'} by an estimated rate.`,
      '',
    );
  L.push(...summary.table);
  L.push('', 'See [all comparisons and partial results](docs/leaderboard.md#pair-versus-each-model-alone).', '');
  return L.join('\n');
}

/** The average pair in sentences (`words`) and the pairs behind it (`table`). */
function readmeSummary(model) {
  const h = headline(model);
  const a = answer(h);
  const points = (ci) => `${(ci[0] * 100).toFixed(1)} to ${(ci[1] * 100).toFixed(1)}`;
  const percent = (ci) => ci.map((x) => ((x - 1) * 100).toFixed(0)).join(' to ');
  const words = [
    `**${a.verdict} ${a.text}** No more pair runs are planned. [Closing result](${a.report}).`,
    '',
    `${a.average} ${a.basis[0].toUpperCase()}${a.basis.slice(1)}. Average change in solve rate ${(100 * h.resolved.diff).toFixed(1)} points (95% interval ${points(h.resolved.ci95)}). Cost change ${((h.cost.ratio - 1) * 100).toFixed(0)}% (${percent(h.cost.ci95)}%). [Method](analysis/README.md#the-average-pair).`,
  ];
  const table = [
    '### Pairs versus their better model',
    '',
    '| Suite | Pair | Better model | Δ resolved [95%] | Δ cost per task [95%] | Judges prefer the pair [95%] |',
    '|---|---|---|---:|---:|---:|',
    ...headlineComparisons(model).map((c) => {
      const s = model.suites.find((x) => x.suite.id === c.suite);
      const of = (id) => s.entries.find((e) => e.id === id);
      const x = comparisonCells(c);
      return `| ${c.suite} | [${pairLabel(of(c.pair).configuration)}](${of(c.pair).dir}/README.md) | ${roleLabel(of(c.baseline).configuration.planner)} | ${x.dResolved} | ${x.dCost} | ${x.prefer} |`;
    }),
  ];
  return { words, table };
}

/** The counts over the comparisons the README leaves out (partial coverage, post-hoc subsets, suites without ranks, no baseline), written above the table of docs/leaderboard.md. */
function outsideSummary(model) {
  const all = model.suites.flatMap((s) => s.comparisons.map((c) => ({ s, c })));
  const partial = all.filter(
    (x) => !x.s.suite.posthoc && !x.s.suite.unranked && (!x.c.pair_ranked || (x.c.baseline && !isHeadline(x.c))),
  );
  const partialMatched = partial.filter((x) => x.c.baseline);
  const partialEx = partialMatched.filter((x) => x.c.resolved_rate.excludes_zero);
  const posthoc = all.filter((x) => x.s.suite.posthoc);
  const posthocMatched = posthoc.filter((x) => x.c.baseline);
  const posthocEx = posthocMatched.filter((x) => x.c.resolved_rate.excludes_zero);
  const unranked = all.filter((x) => x.s.suite.unranked);
  const unrankedMatched = unranked.filter((x) => x.c.baseline);
  const unrankedEx = unrankedMatched.filter((x) => x.c.resolved_rate.excludes_zero);
  const noBaseline = all.filter((x) => !x.c.baseline).length;
  return [
    '| Coverage | Comparisons | Matching baselines | Resolution intervals excluding zero |',
    '|---|---:|---:|---:|',
    `| Partial | ${partial.length} | ${partialMatched.length} | ${partialEx.length} |`,
    `| Post-hoc subsets | ${posthoc.length} | ${posthocMatched.length} | ${posthocEx.length} |`,
    `| Suites without ranks | ${unranked.length} | ${unrankedMatched.length} | ${unrankedEx.length} |`,
    '',
    `Across all rows, ${plural(noBaseline, 'comparison')} ${noBaseline === 1 ? 'has' : 'have'} no matching baseline.`,
  ].join('\n');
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
      files.set(
        `${e.dir}/metadata.yaml`,
        `# Generated by ${GENERATOR} from records/. Do not edit.\n${toYaml(entryMetadata(s, e))}`,
      );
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
