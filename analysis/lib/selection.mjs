// The selection rule: which published rows count, and what a counted run's
// outcome is. records/SELECTION.md states the rule and where it came from;
// this module is the only implementation of it. Everything that turns records
// into numbers (analysis/scripts/build-leaderboard.mjs, the tests that pin the
// 2026-12-07 report's counts) calls it.
//
// Rules shared by every suite (records/SELECTION.md, "Rules shared by every table"):
//   1. One row per run id: the grade of the first real attempt. Rows of one agent
//      session are re-grades of the same patch (the last grade counts); a session
//      in which no model produced output, at zero cost and with no change, is an
//      infrastructure failure, as are the six sessions interrupted by the #30
//      stall. A real attempt after the counted one is set aside as outcome-dependent.
//   2. Void runs (void non-null) are dropped.
//   3. Failed runs are kept as counted runs: timeouts (runner.exit "timeout")
//      and empty patches (replay.apply "empty"). Each is graded like any other
//      run: an empty patch never resolves; a timed-out run whose saved patch
//      passes the replay is resolved.
//   4. Outcome-dependent runs do not count: a run may not count toward a statistic
//      if the decision to make it, or the choice of the task set it is evaluated
//      on, depended on outcomes the same statistic includes. SWE-rebench counts
//      first runs only; its post-hoc subsets are suites of their own that count only
//      runs made after they were chosen (REBENCH_HARD17, REBENCH_VARYING14). A
//      run on a task of both counts in both. A planned run, whose
//      tasks, trials and configurations were fixed before results were seen
//      (PLANNED_RUNS), is exempt from both: every planned trial counts in the
//      suite it was planned for.
//   5. Only runs in the programs of COMPARED_PROGRAMS count, and only Pi runs are ranked
//      (RANKED_SCAFFOLDS in configurations.mjs). Both sides of a comparison ran in one program.
//   6. Nothing else is filtered: not base_dirty, not versions.repo.dirty.
//
// The fixture study of 2026-11-29 predates the rule and has its own, stated in
// docs/reports/2026-11-29-fixture-study/README.md ("What was run", "Passes"):
// records of a superseded skill, environment or prompt version are left out
// (harness/lib/render.mjs partitionAll), and a run that read evaluation
// internals is void (harness/lib/render.mjs isVoid). Its run ids are unique, so
// rule 1 changes nothing there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { isVoid as fixtureVoid, partitionAll } from '../../harness/lib/render.mjs';

/**
 * Post-hoc subsets: task sets chosen from earlier outcomes (records/SELECTION.md,
 * "Outcome-dependent runs"). `selectedBy` are the configurations whose runs up to
 * `definingRep` chose the tasks. A subset that is a suite of its own (`posthoc`)
 * counts only runs made on its tasks after those runs ended, or after `fixedAt`
 * when the task list was published later than that, and never those runs;
 * its parent suite leaves such runs out. A flagged task set (`flaggedTaskSets`)
 * is only marked in the output, because no runs of its choosing configurations
 * were made on it afterwards and its rows stay in the suite.
 */
export const REBENCH_HARD17 = {
  id: 'swe-rebench-hard17',
  parent: 'swe-rebench',
  tasksFile: 'tasks/sets/swe-rebench-hard17.json',
  selectedBy: ['base-pi', 'ext-pi', 'base-pi-sonnet'],
  definingRep: 1,
  selection: 'the 17 tasks that none of the three 44-task configurations resolved on its first run',
  // Within the subset, Fable at high ran only where Fable at medium had failed (archive: sbp-rebench/start-fable.sh, stage 2).
  nested: [
    { arm: 'base-pi-fable', selectedBy: 'base-pi-fable-medium', rep: 1 },
    { arm: 'ext-pi-fable-sonnet-high', selectedBy: 'ext-pi-fable-medium-sonnet-high', rep: 1 },
  ],
};
export const REBENCH_VARYING14 = {
  id: 'swe-rebench-varying14',
  parent: 'swe-rebench',
  tasksFile: 'tasks/sets/swe-rebench-varying14.json',
  selectedBy: ['ext-pi-fable-medium-opus-high-r2', 'base-pi-fable-medium-r2', 'base-pi-r2'],
  definingRep: 5,
  fixedAt: '2026-12-21T11:30:00Z',
  selection: 'the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once',
};
export const HARD51_MIX = {
  id: 'hard51-mix-6',
  tasksFile: 'tasks/sets/hard51-mix-6.json',
  selectedBy: ['base-pi', 'base-pi-sonnet'],
  definingRep: 3,
  // The arms the mixed-model screen ran on these tasks (archive: sbp-queue/mix-screen.sh, ARMS_LIST default).
  arms: [
    'ext-pi-sonnet-luna-max',
    'ext-pi-sol-luna-max',
    'ext-pi-opus-medium-luna-max',
    'base-pi-terra',
    'ext-pi-opus-medium-terra-high',
    'ext-pi-sol-sonnet-high',
    'base-pi-luna-max',
    'ext-pi-terra-luna-max',
    'base-pi-sol',
  ],
  selection:
    'the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium',
};

/**
 * Planned runs (records/SELECTION.md, rule 4): tasks, trials and configurations
 * fixed before seeing results, with all attempts published. In the suite they were planned for, every
 * planned trial counts: `firstRunOnly` keeps them all, and a post-hoc subset of
 * the suite does not take them (they count there too, having been made after
 * it was chosen). A row is planned when its configuration is one of `arms`, its
 * rep is at most `trials`, and it started after `fixedAt`, the time the plan was
 * fixed. An arm added to a plan later has its own time in `armsFixedAt`. Rows of these arms outside that are counted by the suite's usual rule.
 * A plan can repeat only some tasks (`repeats: { tasksFile, otherTrials }`): `trials` then holds for the tasks of that
 * file and `otherTrials` for the rest, as in the ranked entry of docs/guides/configurations.md (`RANKED_ENTRY`).
 * A plan can finish a task set begun on a post-hoc subset: `continues` names that subset, and its runs of the plan's
 * arms count in the full suite too, but only once every arm has a valid run on every task (continuedRuns).
 */
export const CHANGING24_FILE = 'tasks/sets/swe-rebench-changing24.json';
/** The trials of a ranked entry: 3 on the 24 tasks whose outcome changes, 1 on the other 20. Spread into its plan. */
export const RANKED_ENTRY = Object.freeze({
  trials: 3,
  repeats: Object.freeze({ tasksFile: CHANGING24_FILE, otherTrials: 1 }),
});
export const PLANNED_RUNS = [
  {
    id: 'swe-rebench-r2',
    suite: 'swe-rebench',
    arms: ['ext-pi-fable-medium-opus-high-r2', 'base-pi-fable-medium-r2', 'base-pi-r2'],
    trials: 5,
    fixedAt: '2026-12-08T17:39:33Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/2',
    description:
      'Fable 5.2 (medium) planning with Opus 5.5 (high) executing, and both models alone, 5 trials on each of the 44 tasks',
  },
  // The default-prompt runs of the planner prompt study (records/SELECTION.md, "Planner prompt study"). Its private plan
  // gave each arm one trial per task. A second trial on 12 tasks was added after results were seen, so it stays unplanned.
  {
    id: 'swe-rebench-prompt-study-fable',
    suite: 'swe-rebench',
    arms: ['ext-pi-fable-medium-sonnet-high', 'ext-pi-fable-medium-opus-high', 'base-pi-fable-medium'],
    ownSuiteOnly: true,
    // The study's own Fable runs cover 32 tasks. Those of #2 cover all 44.
    baselines: { 'claude-fable-5-2': 'base-pi-fable-medium-r2', 'claude-opus-5-5': 'base-pi-r2' },
    trials: 1,
    fixedAt: '2026-12-19T15:51:48Z',
    armsFixedAt: { 'base-pi-fable-medium': '2026-12-21T16:45:48Z' },
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/blob/main/records/SELECTION.md#planner-prompt-study',
    description:
      'Fable 5.2 (medium) planning with Sonnet 5.5 (high) on all 44 tasks and with Opus 5.5 (high) on 12, and Fable alone on 32, 1 trial per task',
  },
  {
    id: 'swe-rebench-prompt-study-opus',
    suite: 'swe-rebench',
    arms: ['ext-pi'],
    ownSuiteOnly: true,
    baselines: { planner: 'base-pi', executor: 'base-pi-sonnet' },
    trials: 1,
    fixedAt: '2026-12-19T23:06:01Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/blob/main/records/SELECTION.md#planner-prompt-study',
    description: 'Opus 5.5 (high) planning with Sonnet 5.5 (medium) executing, 1 more trial on 32 of the 44 tasks',
  },
  {
    id: 'swe-rebench-opus56',
    suite: 'swe-rebench',
    arms: ['base-pi-opus56-high'],
    trials: 5,
    fixedAt: '2026-12-21T21:09:47Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/26',
    description: 'Opus 5.6 (high) alone, 5 trials on each of the 44 tasks',
  },
  {
    id: 'swe-rebench-opus56-sonnet56',
    suite: 'swe-rebench',
    arms: [
      'ext-pi-opus56-high-sonnet56-medium',
      'ext-pi-opus56-high-sonnet56-high',
      'base-pi-sonnet56-medium',
      'base-pi-sonnet56-high',
      'base-pi-opus56-high-r2',
    ],
    // The four arms of the issue count from its posting: their runs started a minute later.
    // The fifth arm was added by a comment on the issue, and counts from that comment.
    trials: 5,
    fixedAt: '2026-12-22T20:05:06Z',
    armsFixedAt: { 'base-pi-opus56-high-r2': '2026-12-23T09:17:11Z' },
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/30',
    description:
      'Opus 5.6 (high) planning with Sonnet 5.6 (medium and high) executing, Sonnet 5.6 alone at both levels and Opus 5.6 (high) alone, 5 trials on each of the 44 tasks',
  },
  {
    id: 'swe-rebench-opus56-grid',
    suite: 'swe-rebench',
    // 32 pairs: Opus 5.6 planning at four levels for Sonnet 5.6 and for Opus 5.6 at four levels; then each model alone at each level.
    arms: [
      'ext-pi-opus56-low-sonnet56-low-g',
      'ext-pi-opus56-low-sonnet56-medium-g',
      'ext-pi-opus56-low-sonnet56-high-g',
      'ext-pi-opus56-low-sonnet56-xhigh-g',
      'ext-pi-opus56-medium-sonnet56-low-g',
      'ext-pi-opus56-medium-sonnet56-medium-g',
      'ext-pi-opus56-medium-sonnet56-high-g',
      'ext-pi-opus56-medium-sonnet56-xhigh-g',
      'ext-pi-opus56-high-sonnet56-low-g',
      'ext-pi-opus56-high-sonnet56-medium-g',
      'ext-pi-opus56-high-sonnet56-high-g',
      'ext-pi-opus56-high-sonnet56-xhigh-g',
      'ext-pi-opus56-xhigh-sonnet56-low-g',
      'ext-pi-opus56-xhigh-sonnet56-medium-g',
      'ext-pi-opus56-xhigh-sonnet56-high-g',
      'ext-pi-opus56-xhigh-sonnet56-xhigh-g',
      'ext-pi-opus56-low-opus56-low-g',
      'ext-pi-opus56-low-opus56-medium-g',
      'ext-pi-opus56-low-opus56-high-g',
      'ext-pi-opus56-low-opus56-xhigh-g',
      'ext-pi-opus56-medium-opus56-low-g',
      'ext-pi-opus56-medium-opus56-medium-g',
      'ext-pi-opus56-medium-opus56-high-g',
      'ext-pi-opus56-medium-opus56-xhigh-g',
      'ext-pi-opus56-high-opus56-low-g',
      'ext-pi-opus56-high-opus56-medium-g',
      'ext-pi-opus56-high-opus56-high-g',
      'ext-pi-opus56-high-opus56-xhigh-g',
      'ext-pi-opus56-xhigh-opus56-low-g',
      'ext-pi-opus56-xhigh-opus56-medium-g',
      'ext-pi-opus56-xhigh-opus56-high-g',
      'ext-pi-opus56-xhigh-opus56-xhigh-g',
      'base-pi-opus56-low-g',
      'base-pi-opus56-medium-g',
      'base-pi-opus56-high-g',
      'base-pi-opus56-xhigh-g',
      'base-pi-sonnet56-low-g',
      'base-pi-sonnet56-medium-g',
      'base-pi-sonnet56-high-g',
      'base-pi-sonnet56-xhigh-g',
    ],
    trials: 1,
    fixedAt: '2026-12-23T11:16:10Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/34',
    description:
      'Opus 5.6 planning at low, medium, high and xhigh with Sonnet 5.6 and with Opus 5.6 executing at the same four levels, and both models alone at each level, 1 trial on each of the 44 tasks (2 were planned; cut to 1 before any score was read)',
  },
  {
    id: 'swe-rebench-fable-pairs',
    suite: 'swe-rebench',
    arms: ['ext-pi-fable-medium-opus56-high'],
    // Issue #51 specified earlier batches, with no new single-model runs.
    baselines: { planner: 'base-pi-fable-medium-r2', executor: 'base-pi-opus56-high' },
    trials: 5,
    fixedAt: '2026-12-24T12:16:01Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/51',
    description: 'Fable 5.2 (medium) planning with Opus 5.6 (high) executing, 5 trials on each of the 44 tasks',
  },
  {
    id: 'swe-rebench-opus56-haiku55',
    suite: 'swe-rebench',
    arms: ['ext-pi-opus56-high-haiku55-medium', 'base-pi-haiku55-medium'],
    // Issue #56 compares the pair with the Opus runs of #26; Haiku alone runs in the plan itself.
    baselines: { planner: 'base-pi-opus56-high' },
    trials: 5,
    fixedAt: '2026-12-24T22:00:06Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/56',
    description:
      'Opus 5.6 (high) planning with Haiku 5.5 (medium) executing, and Haiku 5.5 (medium) alone, 5 trials on each of the 44 tasks',
  },
  {
    id: 'swe-rebench-fable-luna',
    suite: 'swe-rebench',
    arms: ['ext-pi-fable-medium-luna-max'],
    // Issue #63 compares the pair with the Opus runs of #26. Luna alone has no runs on this suite.
    baselines: { planner: 'base-pi-fable-medium-r2' },
    trials: 5,
    fixedAt: '2026-12-25T07:56:51Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/63',
    description: 'Fable 5.2 (medium) planning with Luna 6 (max) executing, 5 trials on each of the 44 tasks',
  },
  {
    id: 'swe-rebench-astra63-screen',
    screen: true,
    suite: 'swe-rebench',
    arms: [
      'sc63-astra',
      'sc63-astra-sol',
      'sc63-sol',
      'sc63-fable-astra',
      'sc63-astra-fable',
      'sc63-astra-opus',
      'sc63-astra-sonnet',
      'sc63-astra-astra',
      'sc63-opus-astra',
      'sc63-astra-luna',
      'sc63-luna',
    ],
    baselines: {
      'claude-fable-5-2': 'base-pi-fable-medium-r2',
      'claude-opus-5-6': 'base-pi-opus56-high',
      'claude-sonnet-5-6': 'base-pi-sonnet56-medium',
    },
    confirmation: {
      'sc63-astra': 'base-pi-astra63-high',
      'sc63-astra-sol': 'ext-pi-astra63-high-sol62-high',
      'sc63-sol': 'base-pi-sol62-high',
    },
    trials: 1,
    fixedAt: '2026-12-24T16:54:04Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/blob/main/records/SELECTION.md#astra-63-screen',
    description: 'Astra 6.3 screen, 11 configurations with 1 run per task on all 44 tasks',
  },
  {
    id: 'swe-rebench-astra63-sol62',
    suite: 'swe-rebench',
    arms: ['base-pi-astra63-high', 'ext-pi-astra63-high-sol62-high', 'base-pi-sol62-high'],
    trials: 5,
    fixedAt: '2026-12-25T12:14:19Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/83',
    description:
      'Astra 6.3 (high) planning with Sol 6.2 (high) executing, and both models alone, 5 trials on each of the 44 tasks',
  },
  {
    id: 'swe-rebench-antigravity',
    suite: 'swe-rebench',
    arms: ['ref-agy-high', 'ref-agy-neon'],
    // Issue #85 runs the 30 tasks outside the 14 varying ones, which both arms had run before it was posted.
    continues: REBENCH_VARYING14.id,
    trials: 1,
    fixedAt: '2026-12-25T12:33:24Z',
    plan: 'https://github.com/josemanosalvas/orchestrator-bench/issues/85',
    description:
      "Antigravity's Orchestrator (Neon) and Gemini 4 Neon alone, both at high, 1 trial on each of the 44 tasks (14 of them run before the plan)",
  },
];
/** The planned run an arm belongs to, or null. */
export const planOf = (arm) => PLANNED_RUNS.find((p) => p.arms.includes(arm)) ?? null;
/**
 * The plan that picks an arm's baselines in a suite, or null. With `ownSuiteOnly` a plan's arms had runs before it, in
 * other suites and on the subsets: it speaks for them in its own suite only.
 */
export const planIn = (suiteId, arm) => {
  const p = planOf(arm);
  return p?.ownSuiteOnly && p.suite !== suiteId ? null : p;
};
/** The time from which an arm's runs count under its plan: the plan's, or the arm's own if it joined the plan later. */
export const fixedAtOf = (plan, arm) => plan.armsFixedAt?.[arm] ?? plan.fixedAt;
const repeated = new Map();
/** The trials a plan gives a task: `trials`, or `repeats.otherTrials` on a task outside the file the plan repeats. */
export function plannedTrials(plan, task) {
  if (!plan.repeats) return plan.trials;
  const rel = plan.repeats.tasksFile;
  if (!repeated.has(rel)) repeated.set(rel, new Set(JSON.parse(readFileSync(join(BENCH_ROOT, rel), 'utf8')).tasks));
  return repeated.get(rel).has(task) ? plan.trials : plan.repeats.otherTrials;
}
/** Whether a row is a planned trial of a planned run of this suite. */
export function isPlanned(suite, r) {
  const arm = configKeyOf(r);
  const p = planOf(arm);
  return Boolean(
    p &&
    p.suite === suite.id &&
    Number.isInteger(r.rep) &&
    r.rep >= 1 &&
    r.rep <= plannedTrials(p, taskOf(r)) &&
    Date.parse(r.started_at) > Date.parse(fixedAtOf(p, arm)),
  );
}

/**
 * The runs made before a plan that count in the full suite because the plan finished their task set (`continues`), as a
 * Set of rows. Empty until every arm of the plan has a valid run on each of the suite's `tasks`: until then the subset's
 * tasks, chosen from outcomes, would stand for the suite.
 */
export function continuedRuns(suite, rows, tasks) {
  const out = new Set();
  for (const p of PLANNED_RUNS.filter((x) => x.continues && x.suite === suite.id)) {
    const spec = suite.subsets.find((x) => x.id === p.continues);
    const sub = posthocSubset(spec, rows);
    const mine = rows.filter((r) => p.arms.includes(configKeyOf(r)));
    const earlier = mine.filter((r) => !isPlanned(suite, r) && r.rep <= p.trials && ownedBySubset(spec, sub, r));
    const valid = [...earlier, ...mine.filter((r) => isPlanned(suite, r))].filter((r) => !isVoid(suite, r));
    const done = new Set(valid.map((r) => `${configKeyOf(r)}\n${taskOf(r)}`));
    if (p.arms.every((a) => tasks.every((t) => done.has(`${a}\n${t}`)))) for (const r of earlier) out.add(r);
  }
  return out;
}

/**
 * The programs in which a pair and its single model ran with the same setup, so that the two can be compared. Not Claude
 * Code: it ran with a personal setup, and its pair was a skill that has since been removed.
 */
export const COMPARED_PROGRAMS = Object.freeze(['pi', 'antigravity']);

const T3_PROGRAMS = { anthropic: 'claude-code', google: 'antigravity' };
/**
 * The program a row ran in, from its record: `runner.harness`, and for a run started through T3 Code the provider of
 * its models. Throws on any other, so that rows of a new program are never listed or left out unseen.
 */
export function programOf(r) {
  const harness = r.runner?.harness;
  if (harness === 'pi') return 'pi';
  const providers = [...new Set((r.usage?.by_model_phase ?? []).map((m) => m.provider))];
  const program = harness === 't3' && providers.length === 1 ? T3_PROGRAMS[providers[0]] : null;
  if (!program) throw new Error(`${r.run_id}: unknown program (${harness}, ${providers.join(', ')})`);
  return program;
}
const isCompared = (r) => COMPARED_PROGRAMS.includes(programOf(r));

/**
 * The suites of the leaderboard. `records` is the published file; `include`
 * picks the rows of that file that belong to the suite (rows it rejects are
 * reported as `outside`); `armsFile` is the second arms file the suite's runner
 * loaded besides harness/config/arms.json (null: none). With `listsEveryProgram`
 * the suite's tables show the rows of other programs beside the Pi rows.
 */
export const SUITES = [
  {
    id: 'swe-rebench',
    title: 'SWE-rebench',
    records: 'records/swe-rebench/results.jsonl',
    include: isCompared,
    armsFile: 'harness/swebench/arms.json',
    tasksFile: 'tasks/sets/swe-rebench.json',
    outcome: 'resolved',
    firstRunOnly: true,
    subsets: [REBENCH_HARD17, REBENCH_VARYING14],
  },
  {
    id: 'swe-rebench-hard17',
    title: 'SWE-rebench, post-hoc hard subset (17 tasks)',
    records: 'records/swe-rebench/results.jsonl',
    include: isCompared,
    armsFile: 'harness/swebench/arms.json',
    outcome: 'resolved',
    posthoc: REBENCH_HARD17,
  },
  {
    id: 'swe-rebench-varying14',
    title: 'SWE-rebench, post-hoc varying subset (14 tasks)',
    records: 'records/swe-rebench/results.jsonl',
    include: isCompared,
    armsFile: 'harness/swebench/arms.json',
    outcome: 'resolved',
    posthoc: REBENCH_VARYING14,
    listsEveryProgram: true,
  },
  {
    id: 'swebench-pro-hard51',
    title: 'SWE-bench Pro, HARD-51',
    records: 'records/swebench-pro/results.jsonl',
    include: (r) => r.hard51 === true && isCompared(r),
    armsFile: 'harness/swebench/arms.json',
    outcome: 'resolved',
    flaggedTaskSets: [HARD51_MIX],
  },
  {
    id: 'long',
    title: 'Long tasks',
    records: 'records/long/results.jsonl',
    include: isCompared,
    armsFile: 'harness/swebench/arms.json',
    outcome: 'resolved',
  },
  {
    id: 'session',
    title: 'Vague requests and sessions',
    records: 'records/session/results.jsonl',
    include: isCompared,
    armsFile: 'harness/swebench/arms.json',
    outcome: 'resolved',
  },
  {
    id: 'programbench',
    title: 'ProgramBench',
    records: 'records/programbench/results.jsonl',
    include: isCompared,
    armsFile: 'harness/programbench/arms.json',
    outcome: 'resolved',
  },
  {
    id: 'fixtures',
    title: 'Fixtures (2026-11-29)',
    records: 'records/fixtures/2026-11-29/results.jsonl',
    include: (r) => programOf(r) === 'pi',
    armsFile: null,
    outcome: 'pass',
    fixtureRule: true,
  },
];

/**
 * Published rows that no suite of the leaderboard counts, and why. The builder
 * reports their row and run-id counts so a reader can see what was left out.
 * `title` is the short reason in docs/leaderboard.md. `records` lists the files.
 */
export const EXCLUDED = [
  {
    id: 'swebench-pro-pilot',
    title: 'Pilot tasks outside HARD-51',
    records: ['records/swebench-pro/results.jsonl'],
    include: (r) => r.hard51 === false,
    reason: 'Three SWE-bench Pro tasks outside HARD-51, run to test the pipeline.',
  },
  {
    id: 'fixtures-h2h',
    title: 'Fixture arms without definitions',
    records: ['records/fixtures/2026-11-29-h2h/results.jsonl'],
    include: () => true,
    reason: 'No arms file defines these fixture arms. records/README.md describes them.',
  },
  {
    id: 'claude-code',
    title: 'Claude Code, with and without the plan-execute skill',
    records: [
      'records/fixtures/2026-11-29/results.jsonl',
      'records/long/results.jsonl',
      'records/session/results.jsonl',
    ],
    include: (r) => programOf(r) === 'claude-code',
    reason: 'Ran in Claude Code with a personal setup, not in Pi.',
  },
  {
    id: 'antigravity',
    title: 'Antigravity on the fixtures',
    records: ['records/fixtures/2026-11-29/results.jsonl'],
    include: (r) => programOf(r) === 'antigravity',
    reason: 'Only the orchestrator ran there, so there is no single model to compare it with.',
  },
];

export const suiteById = (id) => {
  const s = SUITES.find((x) => x.id === id);
  if (!s) throw new Error(`unknown suite ${id}`);
  return s;
};

const cache = new Map();
/** Every row of a published run-record file, in file order. */
export function readRows(rel, root = BENCH_ROOT) {
  const key = join(root, rel);
  if (!cache.has(key))
    cache.set(
      key,
      readFileSync(key, 'utf8')
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l)),
    );
  return cache.get(key);
}

// --- rows of one run id: re-grades, infrastructure failures and reruns -------

/** The agent session a row grades: rows with the same start and end come from one session (re-grades). */
export const sessionOf = (r) => `${r.started_at}|${r.ended_at}`;
const outputTokens = (r) => (r.usage?.by_model_phase ?? []).reduce((n, m) => n + (m.output ?? 0), 0);
const costOf = (r) =>
  r.usage?.cost_usd_est ?? (r.usage?.by_model_phase ?? []).reduce((n, m) => n + (m.cost_usd_est ?? 0), 0);
const patchSha = (r) => r.patch?.sha256 ?? r.submission?.sha256 ?? null;

// The six sessions identified before grading was read in #30, comment 8030536747.
// All spanned midnight UTC during the stall and lasted 121–138 minutes (rounded).
const stalledArms = new Map([
  [
    'instance_schemathesis__schemathesis-3778',
    ['base-pi-sonnet56-high', 'base-pi-sonnet56-medium', 'base-pi-opus56-high-r2', 'ext-pi-opus56-high-sonnet56-high'],
  ],
  ['instance_schemathesis__schemathesis-3933', ['base-pi-sonnet56-high', 'base-pi-opus56-high-r2']],
]);
const stallMidnight = Date.parse('2026-12-24T00:00:00Z');
export function isIssue30Stall(r) {
  if (r.benchmark?.name !== 'swe-rebench' || r.rep !== 3 || !isTimeout(r) || !stalledArms.get(r.task)?.includes(r.arm))
    return false;
  const start = Date.parse(r.started_at);
  const end = Date.parse(r.ended_at);
  const minutes = (end - start) / 60000;
  return start < stallMidnight && end > stallMidnight && minutes >= 120 && minutes < 139;
}

/** A run lost to the #30 stall or one with no output, cost or change can be retried under the same id. */
export function isInfrastructureFailure(r) {
  if (isIssue30Stall(r)) return true;
  if (outputTokens(r) > 0 || costOf(r) > 0) return false;
  if (r.patch && (r.patch.bytes ?? 0) > 0) return false;
  return true;
}

/**
 * Rule 1: which row of a run id counts. The rows are grouped into attempts (one
 * agent session each, in order of first appearance); within an attempt the last
 * row is its grade and earlier rows are earlier grades of the same patch. The
 * first attempt that is not an infrastructure failure counts. Infrastructure
 * failures are set aside; a real attempt made after the counted one is set aside
 * as outcome-dependent (counting it would make the run id best-of-two).
 * Returns { chosen (row or null), setAside: [{ row, kind }] } with kind one of
 * 'regrade', 'infrastructure', 'rerun-after-attempt'.
 */
export function chooseRow(rows) {
  const attempts = [];
  for (const r of rows) {
    let a = attempts.find((x) => x.session === sessionOf(r));
    if (!a) {
      a = { session: sessionOf(r), rows: [] };
      attempts.push(a);
    }
    a.rows.push(r);
  }
  const setAside = [];
  let chosen = null;
  for (const a of attempts) {
    const grade = a.rows.at(-1);
    const shas = new Set(a.rows.map(patchSha));
    if (shas.size > 1) throw new Error(`${grade.run_id}: rows of one session grade different patches`);
    for (const r of a.rows.slice(0, -1)) setAside.push({ row: r, kind: 'regrade' });
    if (isInfrastructureFailure(grade)) setAside.push({ row: grade, kind: 'infrastructure' });
    else if (!chosen) chosen = grade;
    else setAside.push({ row: grade, kind: 'rerun-after-attempt' });
  }
  return { chosen, setAside };
}

/** The row each run id counts with (rule 1), in order of the run id's first appearance, and the rows set aside. */
export function chooseRows(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!by.has(r.run_id)) by.set(r.run_id, []);
    by.get(r.run_id).push(r);
  }
  const chosen = [];
  const setAside = [];
  const neverAttempted = [];
  for (const [id, rs] of by) {
    const c = chooseRow(rs);
    if (c.chosen) chosen.push(c.chosen);
    else neverAttempted.push(id);
    setAside.push(...c.setAside);
  }
  return { chosen, setAside, neverAttempted };
}

/** Whether a row is void under the suite's rule. */
export const isVoid = (suite, r) => (suite.fixtureRule ? fixtureVoid(r) : r.void != null);

// --- outcome-dependent runs ----------------------------------------------------

const firstRunKey = (r) => [r.rep ?? 0, Date.parse(r.started_at) || 0];
/** The first run of each (configuration, task), by rep and then start time; the rest are later runs. */
export function firstRuns(rows) {
  const first = new Map();
  for (const r of rows) {
    const k = `${configKeyOf(r)}\n${taskOf(r)}`;
    const f = first.get(k);
    if (
      !f ||
      firstRunKey(r)[0] < firstRunKey(f)[0] ||
      (firstRunKey(r)[0] === firstRunKey(f)[0] && firstRunKey(r)[1] < firstRunKey(f)[1])
    )
      first.set(k, r);
  }
  const keep = new Set(first.values());
  return { first: rows.filter((r) => keep.has(r)), later: rows.filter((r) => !keep.has(r)) };
}

/** The task list is fixed. The cutoff is the spec's `fixedAt`, or else the end of the choosing runs in the supplied records. */
export function posthocSubset(spec, rows) {
  const file = JSON.parse(readFileSync(join(BENCH_ROOT, spec.tasksFile), 'utf8'));
  // The first run of a trial number: a later plan can number its own trials from 1 again (the planner prompt study).
  const first = new Map();
  for (const r of rows) {
    if (!spec.selectedBy.includes(configKeyOf(r)) || (r.rep ?? 1) > spec.definingRep) continue;
    const k = [configKeyOf(r), taskOf(r), r.rep ?? 1].join('\n');
    if (!first.has(k) || Date.parse(r.started_at) < Date.parse(first.get(k).started_at)) first.set(k, r);
  }
  const defining = [...first.values()];
  const chosenAt =
    spec.fixedAt ??
    defining
      .map((r) => r.ended_at)
      .sort((a, b) => Date.parse(a) - Date.parse(b))
      .at(-1);
  return { file, tasks: new Set(file.tasks), chosenAt };
}
/** The published task list of a suite with subsets. */
const suiteTasks = (suite) => JSON.parse(readFileSync(join(BENCH_ROOT, suite.tasksFile), 'utf8')).tasks;
/**
 * Whether a run belongs to a post-hoc subset: on one of its tasks, started after the subset was chosen, and not one of the
 * runs that chose it. A cutoff taken from those runs already leaves them out, and a later run can share their trial number.
 */
export const ownedBySubset = (spec, sub, r) =>
  sub.tasks.has(taskOf(r)) &&
  Date.parse(r.started_at) > Date.parse(sub.chosenAt) &&
  !(spec.fixedAt && spec.selectedBy.includes(configKeyOf(r)) && (r.rep ?? 1) <= spec.definingRep);

// A confirmation replaces its screen rows together. Check every scheduled cell in the
// parent suite even when building a subset. A duplicate cannot fill a missing cell.
function inactiveArms(suite, chosen) {
  const parent = suite.posthoc ? suiteById(suite.posthoc.parent) : suite;
  const inactive = new Set();
  for (const screen of PLANNED_RUNS) {
    if (screen.suite !== parent.id || !screen.confirmation) continue;
    const arms = Object.values(screen.confirmation);
    const rows = chosen.filter((r) => arms.includes(r.arm) && !isVoid(parent, r));
    const tasks = suiteTasks(parent);
    const cells = new Set(rows.filter((r) => isPlanned(parent, r)).map((r) => [r.arm, taskOf(r), r.rep].join('/')));
    const complete = arms.every((arm) =>
      tasks.every((task) => {
        for (let rep = 1; rep <= plannedTrials(planOf(arm), task); rep++)
          if (!cells.has([arm, task, rep].join('/'))) return false;
        return true;
      }),
    );
    if (complete && cells.size !== rows.length) throw new Error(`${screen.id}: unexpected confirmation trials`);
    for (const arm of complete ? Object.keys(screen.confirmation) : arms) inactive.add(arm);
  }
  return inactive;
}

/**
 * The counted runs of a suite and what was set aside:
 * { counted, voided, superseded (fixture versions), heldOut (screen or confirmation), outcomeDependent, rerunRows, earlierRows, outside, considered }.
 * `considered` are the rows chosen by rule 1 that the suite's allocation keeps (void included);
 * `counted` are those that are not void and not of a superseded fixture version, in file order.
 * `rerunRows` are the rows set aside by rule 1, with their kind; `outcomeDependent` the runs set
 * aside by the outcome-dependence rule, with a reason. `planned` are the counted rows that
 * are planned trials of this suite (PLANNED_RUNS), which the outcome-dependence rule keeps.
 */
export function selectSuite(suiteOrId, { root = BENCH_ROOT } = {}) {
  const suite = typeof suiteOrId === 'string' ? suiteById(suiteOrId) : suiteOrId;
  const all = readRows(suite.records, root);
  const inSuite = all.filter(suite.include);
  const outside = all.length - inSuite.length;
  const { chosen, setAside, neverAttempted: idsNeverAttempted } = chooseRows(inSuite);
  let rerunRows = setAside;
  let neverAttempted = idsNeverAttempted;
  const earlierRows = inSuite.length - chosen.length;
  let considered = chosen;
  const continued = suite.subsets ? continuedRuns(suite, chosen, suiteTasks(suite)) : new Set();
  const everyTrial = (r) => isPlanned(suite, r) || continued.has(r);
  const outcomeDependent = [];
  if (suite.posthoc) {
    // A post-hoc subset counts only runs made after it was chosen, never the runs whose outcomes chose it.
    const spec = suite.posthoc;
    const sub = posthocSubset(spec, chosen);
    const onTasks = chosen.filter((r) => sub.tasks.has(taskOf(r)));
    for (const r of onTasks) {
      if (ownedBySubset(spec, sub, r)) continue;
      outcomeDependent.push({
        row: r,
        reason:
          spec.selectedBy.includes(configKeyOf(r)) && (r.rep ?? 1) <= spec.definingRep
            ? 'chose-subset'
            : 'before-subset',
      });
    }
    considered = onTasks.filter((r) => ownedBySubset(spec, sub, r));
    // What rule 1 set aside is reported for the subset's tasks only, like everything else here.
    rerunRows = rerunRows.filter((x) => sub.tasks.has(taskOf(x.row)));
    const idsOnTasks = new Set(inSuite.filter((r) => sub.tasks.has(taskOf(r))).map((r) => r.run_id));
    neverAttempted = neverAttempted.filter((id) => idsOnTasks.has(id));
  }
  if (suite.subsets) {
    // Runs made on a post-hoc subset after it was chosen are counted there, not in the full suite,
    // unless they are planned trials of the full suite, or a plan finished the suite for them.
    const subs = suite.subsets.map((spec) => ({ spec, sub: posthocSubset(spec, chosen) }));
    const ownersOf = (x) =>
      everyTrial(x) ? [] : subs.filter(({ spec, sub }) => ownedBySubset(spec, sub, x)).map(({ spec }) => spec.id);
    for (const r of considered) {
      const subsets = ownersOf(r);
      if (subsets.length) outcomeDependent.push({ row: r, reason: 'on-subset', subsets });
    }
    considered = considered.filter((x) => !ownersOf(x).length);
  }
  if (suite.firstRunOnly) {
    // Full-suite statistics use the first run of each configuration on each task, and every planned trial.
    const later = firstRuns(considered).later.filter((r) => !everyTrial(r));
    const drop = new Set(later);
    for (const r of later) outcomeDependent.push({ row: r, reason: 'later-run' });
    considered = considered.filter((r) => !drop.has(r));
  }
  const inactive = inactiveArms(suite, chosen);
  const heldOut = considered.filter((r) => inactive.has(r.arm));
  considered = considered.filter((r) => !inactive.has(r.arm));
  let current = considered;
  let superseded = [];
  if (suite.fixtureRule) {
    const p = partitionAll(considered);
    const keep = new Set(p.current);
    current = considered.filter((r) => keep.has(r));
    superseded = considered.filter((r) => !keep.has(r));
  }
  const voided = current.filter((r) => isVoid(suite, r));
  const counted = current.filter((r) => !isVoid(suite, r));
  const lastOf = new Map();
  for (const r of inSuite) lastOf.set(r.run_id, r);
  /** Run ids whose counted row is also their last row: the patch a judge saw (judging read the last row). */
  const judgeable = new Set(counted.filter((r) => lastOf.get(r.run_id) === r).map((r) => r.run_id));
  const planned = counted.filter((r) => isPlanned(suite, r));
  return {
    suite,
    rows: inSuite,
    considered,
    counted,
    voided,
    superseded,
    heldOut,
    outcomeDependent,
    rerunRows,
    neverAttempted,
    earlierRows,
    outside,
    judgeable,
    planned,
  };
}

/** Rule 3: a counted run's outcome, from its grade (`resolved`, or `pass` for fixtures). Timeouts and empty patches are graded, not dropped. */
export function isResolved(suite, r) {
  if (suite.outcome === 'pass') return r.pass === true;
  return r.resolved === true;
}

export const isTimeout = (r) => r.runner?.exit === 'timeout';
export const isEmptyPatch = (r) => r.replay?.apply === 'empty';
/** A runner exit other than done or timeout (none in the published records; counted as unresolved). */
export const isError = (r) => r.runner?.exit != null && r.runner.exit !== 'done' && r.runner.exit !== 'timeout';

/** The task key of a row: the upstream instance id, or the fixture name. */
export const taskOf = (r) => r.task ?? r.fixture;

/**
 * The configuration key of a row inside its suite: the arm, plus the session
 * kind and scripted user in the session suite (a vague request answered for a
 * direct user and the same request for a plan-first user are different
 * conditions, and the sessions are a different task type).
 */
export const configKeyOf = (r) => (r.kind ? `${r.arm}|${r.kind}|${r.user}` : r.arm);
