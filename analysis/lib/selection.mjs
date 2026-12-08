// The selection rule: which published rows count, and what a counted run's
// outcome is. records/SELECTION.md states the rule and where it came from;
// this module is the only implementation of it. Everything that turns records
// into numbers (analysis/scripts/build-leaderboard.mjs, the tests that pin the
// 2026-12-07 report's counts) calls it.
//
// Rules shared by every suite (records/SELECTION.md, "Rules shared by every table"):
//   1. The last row per run_id wins (the row with provenance.occurrence ==
//      provenance.occurrences); earlier rows never count.
//   2. Void runs (void non-null) are dropped.
//   3. Failed runs are kept as counted runs: timeouts (runner.exit "timeout")
//      and empty patches (replay.apply "empty"). Each is graded like any other
//      run: an empty patch never resolves; a timed-out run whose saved patch
//      passes the replay is resolved (all 6 HARD-51 timeouts and 1 of the 2
//      SWE-rebench timeouts), which is how the report's counts reproduce.
//   4. Nothing else is filtered: not base_dirty, not versions.repo.dirty, not
//      the number of repeats.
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
 * The suites of the leaderboard. `records` is the published file; `include`
 * picks the rows of that file that belong to the suite (rows it rejects are
 * reported as `outside`); `armsFile` is the second arms file the suite's runner
 * loaded besides harness/config/arms.json (null: none).
 */
export const SUITES = [
  {
    id: 'swebench-pro-hard51', title: 'SWE-bench Pro, HARD-51', records: 'records/swebench-pro/results.jsonl',
    include: (r) => r.hard51 === true, armsFile: 'harness/swebench/arms.json', outcome: 'resolved',
  },
  { id: 'swe-rebench', title: 'SWE-rebench', records: 'records/swe-rebench/results.jsonl', include: () => true, armsFile: 'harness/swebench/arms.json', outcome: 'resolved' },
  { id: 'long', title: 'Long tasks', records: 'records/long/results.jsonl', include: () => true, armsFile: 'harness/swebench/arms.json', outcome: 'resolved' },
  { id: 'session', title: 'Vague requests and sessions', records: 'records/session/results.jsonl', include: () => true, armsFile: 'harness/swebench/arms.json', outcome: 'resolved' },
  { id: 'programbench', title: 'ProgramBench', records: 'records/programbench/results.jsonl', include: () => true, armsFile: 'harness/programbench/arms.json', outcome: 'resolved' },
  { id: 'fixtures', title: 'Fixtures (2026-11-29)', records: 'records/fixtures/2026-11-29/results.jsonl', include: () => true, armsFile: null, outcome: 'pass', fixtureRule: true },
];

/**
 * Published rows that no suite of the leaderboard counts, and why. The builder
 * reports their row and run-id counts so a reader can see what was left out.
 */
export const EXCLUDED = [
  {
    id: 'swebench-pro-pilot', records: 'records/swebench-pro/results.jsonl', include: (r) => r.hard51 === false,
    reason: 'The pilot-1 set (tasks/sets/pilot-1.json): 3 SWE-bench Pro tasks outside HARD-51, one run per arm, run to prove the pipeline end to end, not to compare arms (the set\'s stated purpose). Published in the records; not an entry.',
  },
  {
    id: 'fixtures-h2h', records: 'records/fixtures/2026-11-29-h2h/results.jsonl', include: () => true,
    reason: 'The h2h arms (h2h-ours-open, h2h-ref-guard, h2h-ref-open) are defined in no arms file; their meaning is inferred from each record\'s variant (records/README.md). Published in the records; not an entry.',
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
  if (!cache.has(key)) cache.set(key, readFileSync(key, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)));
  return cache.get(key);
}

/**
 * Rule 1: the last row of each run id, in order of first appearance. Throws if
 * a published row's provenance disagrees (the last row must be occurrence n of n).
 */
export function lastRows(rows) {
  const last = new Map();
  for (const r of rows) last.set(r.run_id, r);
  for (const r of last.values()) {
    const p = r.provenance;
    if (p && p.occurrence !== p.occurrences) throw new Error(`${r.run_id}: last row is occurrence ${p.occurrence} of ${p.occurrences}`);
  }
  return [...last.values()];
}

/** Whether a row is void under the suite's rule. */
export const isVoid = (suite, r) => (suite.fixtureRule ? fixtureVoid(r) : r.void != null);

/**
 * The counted runs of a suite and what was set aside:
 * { counted, voided, superseded (fixture versions), earlierRows, outside }.
 * `counted` are last rows, not void, in file order.
 */
export function selectSuite(suiteOrId, { root = BENCH_ROOT } = {}) {
  const suite = typeof suiteOrId === 'string' ? suiteById(suiteOrId) : suiteOrId;
  const all = readRows(suite.records, root);
  const inSuite = all.filter(suite.include);
  const outside = all.length - inSuite.length;
  const last = lastRows(inSuite);
  const earlierRows = inSuite.length - last.length;
  let current = last; let superseded = [];
  if (suite.fixtureRule) {
    const p = partitionAll(last);
    const keep = new Set(p.current);
    current = last.filter((r) => keep.has(r));
    superseded = last.filter((r) => !keep.has(r));
  }
  const voided = current.filter((r) => isVoid(suite, r));
  const counted = current.filter((r) => !isVoid(suite, r));
  return { suite, rows: inSuite, counted, voided, superseded, earlierRows, outside };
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
