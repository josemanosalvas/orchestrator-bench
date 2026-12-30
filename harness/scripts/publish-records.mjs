#!/usr/bin/env node
// Turns the private raw run records into the published records of this
// repository, deterministically. Re-running it on the same archive gives
// byte-identical files.
//
//   node harness/scripts/publish-records.mjs (--write | --check) [--artifacts <archive>] [--root <repo>]
//
// --write       write the outputs (a file whose content is unchanged is left alone).
// --artifacts   the private archive (default: $ORCHESTRATOR_BENCH_ARTIFACTS). Nothing
//               in the repository names its location.
// --root        where records/ and analysis/model-selector-routing/results/ are written (default: this repository).
// --check       write nothing; exit 1 if any output differs from what is on disk.
//
// The archive holds one directory per worker machine under raw/, each with a
// workspaces/ directory (a copy of that machine's evals home). The machines are
// told apart by content, never by name: machine A is the one whose workspaces/
// holds all five result files (sbp-, reb-, long-, session-, pb-results.jsonl);
// machine B is the one whose workspaces/ holds h2h/results-h2h.jsonl; machine C,
// a contributor's, is the one whose only result file is reb-results.jsonl. A
// directory with hard17/reb-results.jsonl holds later runs and judging of machine A,
// one folder per batch (hard17/, opus56/, opus56-grid/, agy-varying14/, agy-neon-medium/, astra63-screen/, opus56-haiku55/, prompt-study/, astra-pilot/, astra63-sol62/, astra63-haiku55-screen/, opus56-luna6-screen/, openai-shortlist/, opus56-haiku55-confirm/). A directory with hard51-openai/sbp-results.jsonl
// holds later runs of machine B (hard51-openai/, fable-pairs/, mix-screens/, fable-luna/, opus56-haiku55-confirm/, agy-rest30/), and one with
// opus56-sonnet56/reb-results.jsonl later runs of machine C (opus56-sonnet56/, tasks-157/).
//
// What it writes (records/README.md describes every field and transformation):
//   records/<suite>/results.jsonl         every raw row, in source order (RUN_SOURCES), transformed
//   records/judging/<council>.jsonl       one row per blind-judge judgement, scores and ranks only
//   analysis/model-selector-routing/results/calls.jsonl and the study's numeric outputs
//   <output>.manifest.json                per output: sources and their sha256, row
//                                         counts in and out, script version, the
//                                         transformations applied and to how many rows
//
// Nothing is filtered: void, failed and superseded rows are published as they are,
// so the selection rule (records/SELECTION.md) can be re-applied by anyone.
// Before writing, every record is validated against its schema
// (lib/record-schemas.mjs, lib/result-schema.mjs) and checked for leaks
// (lib/leaks.mjs, with this machine's names and ORCHESTRATOR_BENCH_PRIVATE_NAMES);
// on any problem nothing is written.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { findLeaks, privateNames, textLeaks } from '../lib/leaks.mjs';
import { ARTIFACTS_ENV, BENCH_ROOT } from '../lib/paths.mjs';
import {
  JUDGEMENT,
  PB_RESULT,
  SBP_RESULT,
  SBP_SESSION,
  SELECTOR_CALL,
  validateRecord,
} from '../lib/record-schemas.mjs';
import { validateResult } from '../lib/result-schema.mjs';
import { RESULT_SCHEMA } from '../lib/grade.mjs';
import { isMain, scriptArgs } from '../lib/util.mjs';
import { dropCwdHash } from './scrub-results.mjs';
import { BENCHMARK_NAMES } from '../swebench/tasks.mjs';

export const SCRIPT_VERSION = '1.28.0';
/** benchmark.name of the long suite's records: the benchmark's own tasks, not SWE-bench Pro (transformation relabel-long). */
export const LONG_LABEL = BENCHMARK_NAMES.long;
export const SCRIPT_PATH = 'harness/scripts/publish-records.mjs';
export const MANIFEST_SCHEMA = 'orchestrator-bench/publish-manifest@1';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

// --- machines ---------------------------------------------------------------

const A_FILES = [
  'sbp-results.jsonl',
  'reb-results.jsonl',
  'long-results.jsonl',
  'session-results.jsonl',
  'pb-results.jsonl',
];
const B_FILE = join('h2h', 'results-h2h.jsonl');
const C_FILE = 'reb-results.jsonl';
const LATE_FILE = join('hard17', 'reb-results.jsonl');
const LATE_B_FILE = join('hard51-openai', 'sbp-results.jsonl');
const LATE_C_FILE = join('opus56-sonnet56', 'reb-results.jsonl');
/** Antigravity runs that its quota cut off, kept apart from the graded ones when they were made. */
const QUOTA_FILES = ['agy-varying14/reb-results-quota.jsonl', 'agy-neon-medium/reb-results-quota.jsonl'];
/** Attempts of the Astra pilot that ended on a provider error and were repeated. One was a failed credential check, the others the usage limit. */
const PILOT_ABORTED = 'astra-pilot/reb-results-aborted.jsonl';
const PILOT_CREDENTIAL = 'astra63-p12-sonnet-retry4';

/**
 * { A, B, C, late, lateB, lateC }: the workspaces/ directory of each machine in the archive (all but A may be
 * null). `late`, `lateB` and `lateC` hold runs made on machines A, B and C after their directories were copied.
 */
export function locateMachines(artifacts) {
  const raw = join(artifacts, 'raw');
  if (!existsSync(raw)) throw new Error(`${artifacts}: no raw/ directory; is this the archive?`);
  const ws = readdirSync(raw, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(raw, d.name, 'workspaces')))
    .map((d) => join(raw, d.name, 'workspaces'));
  const a = ws.filter((w) => A_FILES.every((f) => existsSync(join(w, f))));
  const b = ws.filter((w) => existsSync(join(w, B_FILE)));
  const c = ws.filter((w) => !b.includes(w) && A_FILES.filter((f) => existsSync(join(w, f))).join() === C_FILE);
  const late = ws.filter((w) => existsSync(join(w, LATE_FILE)));
  const lateB = ws.filter((w) => existsSync(join(w, LATE_B_FILE)));
  const lateC = ws.filter((w) => existsSync(join(w, LATE_C_FILE)));
  if (a.length !== 1)
    throw new Error(`expected exactly one machine with ${A_FILES.join(', ')} in raw/*/workspaces, found ${a.length}`);
  if (b.length > 1)
    throw new Error(`expected at most one machine with ${B_FILE} in raw/*/workspaces, found ${b.length}`);
  if (c.length > 1)
    throw new Error(
      `expected at most one machine with ${C_FILE} as its only result file in raw/*/workspaces, found ${c.length}`,
    );
  if (late.length > 1)
    throw new Error(`expected at most one directory with ${LATE_FILE} in raw/*/workspaces, found ${late.length}`);
  if (lateB.length > 1)
    throw new Error(`expected at most one directory with ${LATE_B_FILE} in raw/*/workspaces, found ${lateB.length}`);
  if (lateC.length > 1)
    throw new Error(`expected at most one directory with ${LATE_C_FILE} in raw/*/workspaces, found ${lateC.length}`);
  return {
    A: a[0],
    B: b[0] ?? null,
    C: c[0] ?? null,
    late: late[0] ?? null,
    lateB: lateB[0] ?? null,
    lateC: lateC[0] ?? null,
  };
}

// --- transformations ----------------------------------------------------------
// Each one names a rule, applies to a record in place and says whether it changed it.

const repoJson = (...path) => JSON.parse(readFileSync(join(BENCH_ROOT, ...path), 'utf8'));
const REBENCH_TASKS = new Set(repoJson('tasks', 'sets', 'swe-rebench.json').tasks);
const PRICED_MODELS = new Set(Object.keys(repoJson('harness', 'swebench', 'prices.json').models));

const dropKey = (o, k) => (isObj(o) && k in o ? (delete o[k], true) : false);

export const TRANSFORMS = {
  'drop-runner-thread': {
    rule: 'Delete runner.thread: a 12-hex-character sha256 prefix of the T3 thread id (T3-harness runs only). Anyone holding a thread id could confirm which cell it ran; nothing uses it.',
    apply: (r) => dropKey(r.runner, 'thread'),
  },
  'drop-prompt-cwd-hash': {
    rule: 'Delete runner.prompt.sections.cwd (and any cwd in runner.prompt.updates[].sections): a 12-hex-character hash of the system-prompt section that states the absolute run directory under the home directory. The run directory name is derived from the public run id, so a guessed user name could be confirmed against it. The other section hashes are kept.',
    apply: dropCwdHash,
  },
  'relabel-swe-rebench': {
    rule: 'In rows of a reb-results.jsonl whose task is in tasks/sets/swe-rebench.json and whose benchmark is {name: "swebench-pro-v2", commit: null}, set benchmark.name to "swe-rebench" (the runner wrote the SWE-bench Pro label for these SWE-rebench tasks). benchmark.commit stays null: the task source (a Harbor download of swe-rebench-leaderboard) has no version. The original benchmark object is kept in provenance.original.benchmark.',
    apply: (r, ctx) => {
      if (!REBENCH_TASKS.has(r.task) || r.benchmark?.name !== 'swebench-pro-v2' || r.benchmark?.commit !== null)
        return false;
      ctx.original.benchmark = { ...r.benchmark };
      r.benchmark.name = 'swe-rebench';
      return true;
    },
  },
  'price-from-pi': {
    rule: 'In usage rows whose model the run\'s price table did not list (cost_usd_est null, cost_basis_missing ["price"]) and harness/swebench/prices.json lists now, set cost_usd_est to reported_cost_usd, which Pi summed request by request at the same rates, price_key to the model and cost_basis_missing to []. Then set usage.cost_usd_est to the sum over the rows. The original values were null.',
    apply: (r) => {
      const rows = (r.usage?.by_model_phase ?? []).filter(
        (m) =>
          m.cost_usd_est === null &&
          m.reported_cost_usd != null &&
          m.cost_basis_missing?.join() === 'price' &&
          PRICED_MODELS.has(m.model),
      );
      for (const m of rows)
        Object.assign(m, { cost_usd_est: m.reported_cost_usd, price_key: m.model, cost_basis_missing: [] });
      if (rows.length && r.usage.by_model_phase.every((m) => m.cost_usd_est !== null))
        r.usage.cost_usd_est = Math.round(r.usage.by_model_phase.reduce((n, m) => n + m.cost_usd_est, 0) * 1e6) / 1e6;
      return rows.length > 0;
    },
  },
  'void-quota-runs': {
    rule: `In rows of ${QUOTA_FILES.join(' and ')}, set void to "ended on a provider limit". Each of these Antigravity runs failed with its quota error and left no patch. The runner reads that ending from Pi sessions only, so it wrote null. The original value is kept in provenance.original.void.`,
    apply: (r, ctx) => {
      if (!QUOTA_FILES.includes(ctx.path) || r.void !== null) return false;
      ctx.original.void = null;
      r.void = 'ended on a provider limit';
      return true;
    },
  },
  'void-pilot-aborted': {
    rule: `In rows of ${PILOT_ABORTED}, set void to "ended on a provider limit", or for ${PILOT_CREDENTIAL} to "ended on a provider error" (a failed credential check). The last reply in each of these Pi sessions is that error. The runner of the time did not look for it and wrote null. A void run is not resolved, so resolved becomes false on the one attempt whose patch passed. The original values are kept in provenance.original.`,
    apply: (r, ctx) => {
      if (ctx.path !== PILOT_ABORTED || r.void !== null) return false;
      ctx.original.void = null;
      r.void = `ended on a provider ${r.run_id === PILOT_CREDENTIAL ? 'error' : 'limit'}`;
      if (r.resolved) {
        ctx.original.resolved = true;
        r.resolved = false;
      }
      return true;
    },
  },
  'relabel-long': {
    rule: `In rows of long-results.jsonl whose run_id starts with "sbp-long-" and whose benchmark.name is "swebench-pro-v2", set benchmark.name to "${LONG_LABEL}" (the runner wrote the SWE-bench Pro label for these tasks, which are this benchmark's own long tasks under tasks/long/). benchmark.commit stays as written: it is the commit of the long-tasks repository. The original benchmark object is kept in provenance.original.benchmark.`,
    apply: (r, ctx) => {
      if (!r.run_id?.startsWith('sbp-long-') || r.benchmark?.name !== 'swebench-pro-v2') return false;
      ctx.original.benchmark = { ...r.benchmark };
      r.benchmark.name = LONG_LABEL;
      return true;
    },
  },
};

/** Applied to every published run record, last. */
export const PROVENANCE_RULE =
  'Append provenance: the source machine (A, B or C) and file, the 1-based line, the sha256 of the raw line bytes, the occurrence of the run_id in that file (k of n, in file order: later lines are reruns or regrades of the same run id), the transformations that changed this row, and original values of any field a transformation changed.';

// --- sources ------------------------------------------------------------------

// Sources of one `out` must share their transforms: mergeRunFiles adds up the counts by position.
const SWEBENCH_PRO = {
  out: 'records/swebench-pro/results.jsonl',
  schema: SBP_RESULT,
  transforms: ['drop-runner-thread', 'drop-prompt-cwd-hash'],
  hard51: true,
};
const SWE_REBENCH = {
  out: 'records/swe-rebench/results.jsonl',
  schema: SBP_RESULT,
  transforms: [
    'drop-runner-thread',
    'drop-prompt-cwd-hash',
    'relabel-swe-rebench',
    'price-from-pi',
    'void-quota-runs',
    'void-pilot-aborted',
  ],
};

/** The 141 tasks of issue #119, a suite of their own. */
const SWE_REBENCH_NEW = { ...SWE_REBENCH, out: 'records/swe-rebench-new/results.jsonl' };
/** The 157 tasks of issue #49, also a suite of their own. */
const SWE_REBENCH_157 = { ...SWE_REBENCH, out: 'records/swe-rebench-157/results.jsonl' };

/** Sources with the same `out` are published into one file, in this order. `dir` is the located directory (default: the machine's own). */
export const RUN_SOURCES = [
  { ...SWEBENCH_PRO, machine: 'A', path: 'sbp-results.jsonl' },
  { ...SWEBENCH_PRO, machine: 'B', dir: 'lateB', path: 'hard51-openai/sbp-results.jsonl' },
  { ...SWEBENCH_PRO, machine: 'B', dir: 'lateB', path: 'hard51-openai/sbp-redo-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', path: 'reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'C', path: 'reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'hard17/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'opus56/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'opus56-grid/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'agy-varying14/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: QUOTA_FILES[0] },
  { ...SWE_REBENCH, machine: 'B', dir: 'lateB', path: 'fable-pairs/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'agy-neon-medium/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: QUOTA_FILES[1] },
  { ...SWE_REBENCH, machine: 'C', dir: 'lateC', path: 'opus56-sonnet56/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'astra63-screen/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'opus56-haiku55/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'prompt-study/pilot/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'prompt-study/confirm/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'astra-pilot/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: PILOT_ABORTED },
  { ...SWE_REBENCH, machine: 'B', dir: 'lateB', path: 'mix-screens/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'B', dir: 'lateB', path: 'fable-luna/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'astra63-sol62/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'astra63-haiku55-screen/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'opus56-luna6-screen/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'A', dir: 'late', path: 'openai-shortlist/reb-results.jsonl' },
  { ...SWE_REBENCH, machine: 'B', dir: 'lateB', path: 'agy-rest30/reb-results.jsonl' },
  { ...SWE_REBENCH_NEW, machine: 'A', dir: 'late', path: 'opus56-haiku55-confirm/reb-results.jsonl' },
  { ...SWE_REBENCH_NEW, machine: 'B', dir: 'lateB', path: 'opus56-haiku55-confirm/reb-results.jsonl' },
  { ...SWE_REBENCH_157, machine: 'C', dir: 'lateC', path: 'tasks-157/reb-results.jsonl' },
  {
    machine: 'A',
    path: 'long-results.jsonl',
    out: 'records/long/results.jsonl',
    schema: SBP_RESULT,
    transforms: ['drop-runner-thread', 'drop-prompt-cwd-hash', 'relabel-long'],
  },
  {
    machine: 'A',
    path: 'session-results.jsonl',
    out: 'records/session/results.jsonl',
    schema: SBP_SESSION,
    transforms: ['drop-runner-thread', 'drop-prompt-cwd-hash'],
  },
  {
    machine: 'A',
    path: 'pb-results.jsonl',
    out: 'records/programbench/results.jsonl',
    schema: PB_RESULT,
    transforms: ['drop-runner-thread', 'drop-prompt-cwd-hash'],
  },
  {
    machine: 'B',
    path: 'h2h/results-h2h.jsonl',
    out: 'records/fixtures/2026-11-29-h2h/results.jsonl',
    schema: RESULT_SCHEMA,
    transforms: ['drop-runner-thread', 'drop-prompt-cwd-hash'],
    optional: true,
  },
];

/** The judge targets of judge.py (TARGET), by judge key: analysis/judging/judges.json. */
export const JUDGES = JSON.parse(readFileSync(join(BENCH_ROOT, 'analysis', 'judging', 'judges.json'), 'utf8')).judges;
const CRIT6 = ['correctness', 'scope', 'fit', 'readability', 'tests', 'overall'];
const CRIT7 = ['correctness', 'scope', 'fit', 'readability', 'tests', 'completeness', 'overall'];

export const COUNCILS = [
  {
    id: 'swebench-pro-hard51',
    dir: 'sbp-council',
    code: 'analysis/judging/hard51/rubric.py',
    reference: true,
    criteria: CRIT6,
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
  {
    id: 'swebench-pro-hard51-noref',
    dir: 'sbp-council-noref',
    code: 'analysis/judging/noref/rubric.py',
    reference: false,
    criteria: CRIT6,
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
  {
    id: 'swe-rebench',
    dir: 'sbp-council-reb',
    code: 'analysis/judging/reb/rubric.py',
    reference: false,
    criteria: CRIT6,
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
  {
    id: 'swebench-pro-thinking-screen',
    dir: 'sbp-council-screen',
    code: 'analysis/judging/screen/rubric.py',
    reference: false,
    criteria: CRIT6,
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
  {
    id: 'long-vague-session',
    dir: 'sbp-council-long',
    code: 'analysis/judging/long/rubric.py',
    reference: false,
    criteria: CRIT7,
    rounds: ['r1', 'r2', 'r3', 'r4'].map((r) => ({ round: r, key: `key/${r}-key.json`, state: `key/${r}-run.json` })),
  },
  // Judges ranked the patches and gave no scores (no criteria). Judged after machine A's directory was copied: `from` names where it is kept.
  {
    id: 'swe-rebench-settings',
    dir: 'sbp-council-settings',
    from: 'late',
    code: 'analysis/judging/settings/rubric.py',
    reference: false,
    criteria: [],
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
  {
    id: 'swe-rebench-opus56-haiku55',
    dir: 'sbp-council-opus56-haiku55',
    from: 'late',
    code: 'analysis/judging/settings/rubric.py',
    reference: false,
    criteria: [],
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
  // Issue #119: the pair against each model alone on the 141 new tasks.
  ...['opus', 'sonnet'].map((single) => ({
    id: `swe-rebench-new-${single}`,
    dir: `sbp-council-opus56-haiku55-confirm-${single}`,
    from: 'late',
    code: 'analysis/judging/settings/rubric.py',
    reference: false,
    criteria: [],
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  })),
  // The 25 comparisons not judged until 2026-12-29. Neon judged some of the SWE-rebench ones, so it has a panel of its own.
  ...['swe-rebench-pairs', 'swe-rebench-pairs-neon', 'swebench-pro-hard51-pairs'].map((id) => ({
    id,
    dir: `sbp-council-${id}`,
    from: 'late',
    code: 'analysis/judging/settings/rubric.py',
    reference: false,
    criteria: [],
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  })),
  // Fable 5.2 → Sonnet 5.6 medium against Fable 5.2 alone, judged 2026-12-29.
  {
    id: 'swe-rebench-fable-sonnet56',
    dir: 'sbp-council-swe-rebench-fable-sonnet56',
    from: 'late',
    code: 'analysis/judging/settings/rubric.py',
    reference: false,
    criteria: [],
    rounds: [{ round: null, key: 'key/sets-key.json', state: 'key/full.json' }],
  },
].map((c) => ({ ...c, out: `records/judging/${c.id}.jsonl` }));

export const SELECTOR = {
  dir: 'selector-study',
  calls: { path: 'calls.jsonl', out: 'analysis/model-selector-routing/results/calls.jsonl' },
  // Numeric outputs of analyze.py and the council scores it read, copied byte for byte.
  copies: ['curve-reb.csv', 'curve-hard51.csv', 'curve-plan-reb.csv', 'judged-reb.json'].map((f) => ({
    path: f,
    out: `analysis/model-selector-routing/results/${f}`,
  })),
};

// --- run records ----------------------------------------------------------------

/** Splits a file into its non-blank lines as { line (1-based), bytes }. */
function lines(buf) {
  const out = [];
  let start = 0;
  let n = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === 0x0a) {
      n++;
      const b = buf.subarray(start, i);
      if (b.toString('utf8').trim()) out.push({ line: n, bytes: b });
      start = i + 1;
    }
  }
  return out;
}

const runStatus = (r) =>
  r.schema === RESULT_SCHEMA
    ? r.void
      ? `void: ${r.void}`
      : r.pass
        ? 'pass'
        : 'fail'
    : r.void
      ? `void: ${r.void}`
      : r.resolved
        ? 'resolved'
        : 'unresolved';

/** Publishes one run-record file: { records, manifest-parts }. */
export function publishRunFile(src, buf, { hard51 } = {}) {
  const rows = lines(buf);
  const parsed = rows.map(({ line, bytes }) => {
    try {
      return { line, bytes, rec: JSON.parse(bytes.toString('utf8')) };
    } catch (e) {
      throw new Error(`${src.path}: line ${line} is not JSON (${e.message})`);
    }
  });
  const total = new Map();
  const seen = new Map();
  for (const p of parsed) total.set(p.rec.run_id, (total.get(p.rec.run_id) ?? 0) + 1);
  const applied = Object.fromEntries(src.transforms.map((t) => [t, 0]));
  const problems = [];
  const records = parsed.map(({ line, bytes, rec }) => {
    const r = structuredClone(rec);
    const ctx = { path: src.path, original: {} };
    const names = [];
    for (const t of src.transforms)
      if (TRANSFORMS[t].apply(r, ctx)) {
        names.push(t);
        applied[t]++;
      }
    const k = (seen.get(rec.run_id) ?? 0) + 1;
    seen.set(rec.run_id, k);
    r.provenance = {
      machine: src.machine,
      source: `workspaces/${src.path}`,
      line,
      raw_sha256: sha256(bytes),
      occurrence: k,
      occurrences: total.get(rec.run_id),
      transformations: names,
      ...(Object.keys(ctx.original).length ? { original: ctx.original } : {}),
    };
    if (r.schema !== src.schema)
      problems.push(`${src.path}:${line}: schema ${JSON.stringify(r.schema)}, expected ${src.schema}`);
    if (hard51 && typeof r.hard51 === 'boolean' && r.hard51 !== hard51.has(r.task))
      problems.push(
        `${src.path}:${line}: hard51 is ${r.hard51} but tasks/sets/hard-51.json ${hard51.has(r.task) ? 'lists' : 'does not list'} ${r.task}`,
      );
    return r;
  });
  const status = {};
  for (const r of records) status[runStatus(r)] = (status[runStatus(r)] ?? 0) + 1;
  return {
    records,
    problems,
    transformations: [
      ...src.transforms.map((t) => ({ name: t, rule: TRANSFORMS[t].rule, rows: applied[t] })),
      { name: 'add-provenance', rule: PROVENANCE_RULE, rows: records.length },
    ],
    counts: {
      run_ids: total.size,
      run_ids_with_several_rows: [...total.values()].filter((n) => n > 1).length,
      by_status: Object.fromEntries(Object.entries(status).sort()),
      ...(hard51 ? { hard51_rows: records.filter((r) => r.hard51).length } : {}),
    },
  };
}

const sumKeys = (objects) => {
  const out = {};
  for (const o of objects) for (const [k, n] of Object.entries(o)) out[k] = (out[k] ?? 0) + n;
  return out;
};

/**
 * Joins the published run-record files of one suite, in order. A run id belongs to one source:
 * occurrences are counted per source, so an id in two of them is a problem.
 */
export function mergeRunFiles(parts) {
  const ids = parts.flatMap((p) => [...new Set(p.records.map((r) => r.run_id))]);
  const problems = ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `run_id ${id} is in more than one source`);
  const { run_ids, run_ids_with_several_rows, ...rest } = sumKeys(
    parts.map(({ counts: { by_status, ...numbers } }) => numbers),
  );
  const by_status = Object.fromEntries(Object.entries(sumKeys(parts.map((p) => p.counts.by_status))).sort());
  return {
    records: parts.flatMap((p) => p.records),
    problems,
    transformations: parts[0].transformations.map((t, i) => ({
      ...t,
      rows: parts.reduce((n, p) => n + p.transformations[i].rows, 0),
    })),
    counts: { run_ids, run_ids_with_several_rows, by_status, ...rest },
  };
}

// --- judgements ---------------------------------------------------------------

/** The JSON object in a judge's reply, or null. */
function replyJson(reply) {
  const m = /\{[\s\S]*\}/.exec(reply ?? '');
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

/** verdict.py `parse`: the judge reply's JSON object if it scores every label on every criterion, else null. */
export function parseVerdict(reply, labels, criteria) {
  const d = replyJson(reply);
  const sc = d?.scores ?? {};
  const rk = d?.ranking ?? [];
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
  if (!isObj(sc) || !same(Object.keys(sc), labels) || !Array.isArray(rk) || !same(rk, labels)) return null;
  for (const L of labels) {
    for (const c of criteria) if (!Number.isInteger(sc[L]?.[c]) || sc[L][c] < 0 || sc[L][c] > 10) return null;
    if (!sc[L].reason) return null;
  }
  return d;
}

/** settings/run.py `parse`: the reply's JSON object if it ranks every label once and gives each a reason, else null. No scores. */
export function parseRanking(reply, labels) {
  const d = replyJson(reply);
  const rk = d?.ranking;
  const rs = d?.reasons;
  const same = (a, b) => JSON.stringify([...a].map(String).sort()) === JSON.stringify([...b].sort());
  if (!Array.isArray(rk) || !same(rk, labels) || !isObj(rs) || !same(Object.keys(rs), labels)) return null;
  if (!labels.every((L) => typeof rs[L] === 'string' && rs[L].trim())) return null;
  return d;
}

const outcome = (a) => {
  const n = a.note ?? '';
  if (n === 'ok') return 'ok';
  if (n.startsWith('ok')) return 'ok (reply had extra text)';
  if (n.startsWith('run failed')) return 'run failed';
  if (n.startsWith('tool call')) return 'tool call, discarded';
  return 'reply not parsed';
};

/** One council round: its judgement records. `read(rel)` returns a Buffer of a file under the council directory, or null. */
export function publishCouncilRound(council, round, { keyBuf, stateBuf, read, rubricSha }) {
  const key = JSON.parse(keyBuf.toString('utf8')).sets;
  const state = JSON.parse(stateBuf.toString('utf8'));
  const problems = [];
  const rankOnly = council.criteria.length === 0;
  const records = Object.keys(state)
    .sort()
    .map((k) => {
      const e = state[k];
      const set = key[e.set];
      if (!set) {
        problems.push(`${council.id} ${k}: set ${e.set} is not in the key`);
        return null;
      }
      const order = e.order ?? null;
      const lab = order ? set.orders[order].labels : set.labels;
      const labels = Object.keys(lab).sort();
      const body = read(order ? `sets/${e.set}-order${order}.txt` : `sets/${e.set}.txt`);
      const meta = order ? set.orders[order] : set;
      const attempts = (e.attempts ?? []).map((a) => ({
        outcome: outcome(a),
        protocol: a.protocol ?? null,
        parts: a.parts ?? null,
        tool_calls: Array.isArray(a.tools) ? a.tools.length : 0,
        at: a.at ?? null,
      }));
      // The accepted attempt: the last one with a reply that parses and no tool call
      // (judge.py marks a judgement done on exactly that attempt).
      let acceptedIdx = -1;
      let parsed = null;
      if (e.done) {
        for (let i = (e.attempts ?? []).length - 1; i >= 0; i--) {
          const a = e.attempts[i];
          const d =
            (a.tools ?? []).length !== 0
              ? null
              : rankOnly
                ? parseRanking(a.reply, labels)
                : parseVerdict(a.reply, labels, council.criteria);
          if (d) {
            acceptedIdx = i;
            parsed = d;
            break;
          }
        }
      }
      const acc = acceptedIdx >= 0 ? e.attempts[acceptedIdx] : null;
      const usage = isObj(acc?.usage)
        ? Object.fromEntries(Object.entries(acc.usage).filter(([, v]) => Number.isInteger(v)))
        : {};
      return {
        schema: JUDGEMENT,
        id: `${council.id}/${round ?? ''}${round ? '/' : ''}${e.set}/${order ?? '-'}/${e.judge}`,
        council: council.id,
        round,
        set: e.set,
        order,
        judge: e.judge,
        judge_model: JUDGES[e.judge] ?? { provider: 'unknown', model: 'unknown', option: '' },
        rubric: {
          code: council.code,
          sha256: rubricSha,
          reference_fix_shown: council.reference,
          criteria: council.criteria,
        },
        task: set.task,
        rep: set.rep ?? null,
        set_sha256: body ? sha256(body) : meta.sha256,
        set_chars: body ? body.toString('utf8').length : meta.chars,
        done: !!e.done,
        valid: !!parsed,
        attempts,
        accepted: acc
          ? {
              attempt: acceptedIdx + 1,
              outcome: outcome(acc),
              reply_sha256: sha256(Buffer.from(acc.reply, 'utf8')),
              reply_chars: acc.reply.length,
              usage,
            }
          : null,
        candidates: labels.map((L) => {
          const s = rankOnly ? null : parsed?.scores?.[L];
          const reason = !parsed ? null : String(rankOnly ? parsed.reasons[L] : s.reason);
          return {
            label: L,
            arm: lab[L].arm,
            run_id: lab[L].run_id,
            scores: s ? Object.fromEntries(council.criteria.map((c) => [c, s[c]])) : null,
            rank: parsed ? parsed.ranking.map(String).indexOf(L) + 1 : null,
            reason_chars: reason === null ? null : reason.length,
            reason_sha256: reason === null ? null : sha256(Buffer.from(reason, 'utf8')),
          };
        }),
      };
    })
    .filter(Boolean);
  return { records, problems };
}

export const JUDGE_RULE =
  "One record per judgement (set x order x judge) in the council state file. Kept: the set and its labels -> arm and run_id (from the key), the judge model, the rubric code and its sha256, the sha256 and size of the blind set text, each attempt's outcome category, protocol and tool-call count, and for the accepted attempt the integer scores (none in a council whose judges only ranked), rank, token usage, and the sha256 and length of the reply and of each one-sentence reason. Dropped: reply and reason text (they can quote task text, reference fixes and patches), T3 thread ids, attempt hex ids, error output.";

// --- selector calls -------------------------------------------------------------

export const SELECTOR_RULE =
  "Every call row of calls.jsonl, with the selector's free-text answer replaced by text_sha256 and text_chars (the reasoning paraphrases and quotes upstream task text). The parsed numbers (p_cheap, p_strong, pick), usage, cost and timing are kept.";

export function publishSelectorCalls(buf) {
  const records = lines(buf).map(({ line, bytes }) => {
    const d = JSON.parse(bytes.toString('utf8'));
    const { text, ...rest } = d;
    const out = { schema: SELECTOR_CALL };
    for (const k of ['set', 'task', 'selector', 'model', 'thinking', 'rep', 'ok']) out[k] = rest[k];
    out.text_sha256 = typeof text === 'string' ? sha256(Buffer.from(text, 'utf8')) : null;
    out.text_chars = typeof text === 'string' ? text.length : null;
    for (const k of ['usage', 'cost_usd', 'stop', 'model_reported', 'thinking_reported', 'tools'])
      out[k] = rest[k] ?? null;
    out.ms = rest.ms;
    for (const k of ['p_cheap', 'p_strong', 'pick', 'error']) if (k in rest) out[k] = rest[k];
    out.provenance = {
      machine: 'A',
      source: `workspaces/${SELECTOR.dir}/${SELECTOR.calls.path}`,
      line,
      raw_sha256: sha256(bytes),
      transformations: ['hash-selector-text'],
    };
    return out;
  });
  return { records };
}

// --- driver ---------------------------------------------------------------------

const jsonl = (records) => records.map((r) => JSON.stringify(r)).join('\n') + (records.length ? '\n' : '');
const sourceInfo = (machine, rel, buf, rows) => ({
  machine,
  path: `workspaces/${rel}`,
  sha256: sha256(buf),
  bytes: buf.length,
  ...(rows != null ? { rows } : {}),
});

function manifest(out, text, { sources, rows, transformations, counts }) {
  return {
    schema: MANIFEST_SCHEMA,
    output: out,
    output_sha256: sha256(Buffer.from(text, 'utf8')),
    output_bytes: Buffer.byteLength(text),
    sources,
    rows_in: rows,
    rows_out: rows,
    script: { path: SCRIPT_PATH, version: SCRIPT_VERSION },
    transformations,
    ...(counts ? { counts } : {}),
  };
}

const manifestPath = (out) => out.replace(/\.(jsonl|json|csv)$/, '') + '.manifest.json';

/**
 * Builds every output in memory: { files: Map<relPath, text>, problems, summary, skipped },
 * `skipped` naming the outputs whose source the archive does not hold.
 * Nothing is written here.
 */
export function buildAll(artifacts, { names = privateNames() } = {}) {
  const machines = locateMachines(artifacts);
  const { A } = machines;
  const files = new Map();
  const problems = [];
  const summary = [];
  const skipped = [];
  const hard51 = new Set(repoJson('tasks', 'sets', 'hard-51.json').tasks);
  const check = (out, records, validate) => {
    for (const r of records) {
      problems.push(...validate(r).map((p) => `${out}: ${p}`));
      problems.push(...findLeaks(r, { names }).map((l) => `${out}: ${l.at}: ${l.why}`));
    }
  };
  const emit = (out, text, man) => {
    files.set(out, text);
    files.set(manifestPath(out), JSON.stringify(man, null, 2) + '\n');
  };

  for (const out of new Set(RUN_SOURCES.map((s) => s.out))) {
    const parts = [];
    for (const src of RUN_SOURCES.filter((s) => s.out === out)) {
      const dir = machines[src.dir ?? src.machine];
      if (!dir) {
        if (src.optional) continue;
        throw new Error(`no ${src.dir ? `${src.dir} directory of ` : ''}machine ${src.machine} for ${src.path}`);
      }
      const file = join(dir, src.path);
      if (!existsSync(file)) {
        if (src.optional) continue;
        throw new Error(`missing ${src.path} on machine ${src.machine}`);
      }
      const buf = readFileSync(file);
      const res = publishRunFile(src, buf, { hard51: src.hard51 ? hard51 : null });
      problems.push(...res.problems);
      check(out, res.records, src.schema === RESULT_SCHEMA ? validateResult : validateRecord);
      parts.push({ res, info: sourceInfo(src.machine, src.path, buf, res.records.length) });
    }
    if (!parts.length) {
      skipped.push(out);
      continue;
    }
    const { records, transformations, counts, problems: merging } = mergeRunFiles(parts.map((p) => p.res));
    problems.push(...merging.map((p) => `${out}: ${p}`));
    const text = jsonl(records);
    emit(
      out,
      text,
      manifest(out, text, {
        sources: parts.map((p) => p.info),
        rows: records.length,
        transformations,
        counts,
      }),
    );
    summary.push({ out, rows: records.length, bytes: Buffer.byteLength(text), by_status: counts.by_status });
  }

  for (const c of COUNCILS) {
    const cdir = machines[c.from ?? 'A'] ? join(machines[c.from ?? 'A'], c.dir) : null;
    if (!cdir || !existsSync(cdir)) {
      skipped.push(c.out);
      continue;
    }
    const read = (rel) => (existsSync(join(cdir, rel)) ? readFileSync(join(cdir, rel)) : null);
    const rubric = read('rubric.py');
    if (!rubric) {
      problems.push(`${c.dir}: rubric.py missing`);
      continue;
    }
    const records = [];
    const sources = [sourceInfo('A', `${c.dir}/rubric.py`, rubric)];
    for (const r of c.rounds) {
      const keyBuf = read(r.key);
      const stateBuf = read(r.state);
      if (!keyBuf || !stateBuf) {
        problems.push(`${c.dir}: ${keyBuf ? r.state : r.key} missing`);
        continue;
      }
      const res = publishCouncilRound(c, r.round, { keyBuf, stateBuf, read, rubricSha: sha256(rubric) });
      problems.push(...res.problems);
      for (const rec of res.records) {
        rec.provenance = {
          machine: 'A',
          key: `workspaces/${c.dir}/${r.key}`,
          key_sha256: sha256(keyBuf),
          state: `workspaces/${c.dir}/${r.state}`,
          state_sha256: sha256(stateBuf),
          transformations: ['judgement-scores-only'],
        };
      }
      records.push(...res.records);
      sources.push(
        sourceInfo('A', `${c.dir}/${r.key}`, keyBuf),
        sourceInfo('A', `${c.dir}/${r.state}`, stateBuf, res.records.length),
      );
    }
    check(c.out, records, validateRecord);
    const text = jsonl(records);
    const byJudge = {};
    for (const r of records) {
      const k = `${r.judge}: ${r.valid ? 'valid' : r.done ? 'done, not valid' : 'not done'}`;
      byJudge[k] = (byJudge[k] ?? 0) + 1;
    }
    emit(
      c.out,
      text,
      manifest(c.out, text, {
        sources,
        rows: records.length,
        transformations: [{ name: 'judgement-scores-only', rule: JUDGE_RULE, rows: records.length }],
        counts: {
          judgements: Object.fromEntries(Object.entries(byJudge).sort()),
          sets: new Set(records.map((r) => `${r.round}/${r.set}`)).size,
        },
      }),
    );
    summary.push({ out: c.out, rows: records.length, bytes: Buffer.byteLength(text), by_status: byJudge });
  }

  const sdir = join(A, SELECTOR.dir);
  if (existsSync(join(sdir, SELECTOR.calls.path))) {
    const buf = readFileSync(join(sdir, SELECTOR.calls.path));
    const { records } = publishSelectorCalls(buf);
    check(SELECTOR.calls.out, records, validateRecord);
    const text = jsonl(records);
    emit(
      SELECTOR.calls.out,
      text,
      manifest(SELECTOR.calls.out, text, {
        sources: [sourceInfo('A', `${SELECTOR.dir}/${SELECTOR.calls.path}`, buf, records.length)],
        rows: records.length,
        transformations: [{ name: 'hash-selector-text', rule: SELECTOR_RULE, rows: records.length }],
      }),
    );
    summary.push({ out: SELECTOR.calls.out, rows: records.length, bytes: Buffer.byteLength(text) });
    for (const cp of SELECTOR.copies) {
      const f = join(sdir, cp.path);
      if (!existsSync(f)) {
        skipped.push(cp.out);
        continue;
      }
      const b = readFileSync(f);
      const text2 = b.toString('utf8');
      problems.push(...textLeaks(text2, { names }).map((w) => `${cp.out}: ${w}`));
      const rowsN = cp.path.endsWith('.csv') ? text2.split('\n').filter(Boolean).length - 1 : null;
      emit(
        cp.out,
        text2,
        manifest(cp.out, text2, {
          sources: [sourceInfo('A', `${SELECTOR.dir}/${cp.path}`, b, rowsN)],
          rows: rowsN,
          transformations: [
            {
              name: 'copy',
              rule: 'Copied byte for byte: numeric output only (task short names, selector names, numbers).',
              rows: rowsN,
            },
          ],
        }),
      );
      summary.push({ out: cp.out, rows: rowsN, bytes: b.length });
    }
  } else skipped.push(SELECTOR.calls.out, ...SELECTOR.copies.map((cp) => cp.out));
  return { files, problems, summary, skipped };
}

/** Writes (or with `check`, compares) the outputs under `root`. Returns { written, differing }. */
export function writeAll(files, root, { check = false } = {}) {
  const written = [];
  const differing = [];
  for (const [rel, text] of files) {
    const p = join(root, rel);
    const cur = existsSync(p) ? readFileSync(p, 'utf8') : null;
    if (cur === text) continue;
    differing.push(rel);
    if (!check) {
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, text);
      written.push(rel);
    }
  }
  return { written, differing };
}

if (isMain(import.meta.url)) {
  const a = scriptArgs(process.argv.slice(2), {
    check: 'bool',
    write: 'bool',
    artifacts: 'value',
    root: 'value',
  });
  const artifacts = a.artifacts ?? process.env[ARTIFACTS_ENV];
  if (!artifacts || !!a.check === !!a.write) {
    console.error(
      `usage: publish-records.mjs (--write | --check) [--artifacts <archive>] [--root <repo>]\nThe archive comes from --artifacts or $${ARTIFACTS_ENV}.`,
    );
    process.exit(64);
  }
  if (!statSync(artifacts, { throwIfNoEntry: false })?.isDirectory()) {
    console.error(`${artifacts}: not a directory`);
    process.exit(66);
  }
  const root = a.root ?? BENCH_ROOT;
  const { files, problems, summary, skipped } = buildAll(artifacts);
  if (problems.length) {
    for (const p of problems.slice(0, 200)) console.error(p);
    console.error(`${problems.length} problem(s); nothing written`);
    process.exit(1);
  }
  const { written, differing } = writeAll(files, root, { check: a.check });
  for (const s of summary)
    console.log(`${s.out}: ${s.rows} rows, ${s.bytes} bytes${s.by_status ? ' ' + JSON.stringify(s.by_status) : ''}`);
  for (const out of skipped) console.log(`${out}: not checked or written, its source is not in this archive`);
  if (a.check) {
    if (differing.length) {
      console.error(`differs from ${relative(process.cwd(), root) || '.'}: ${differing.join(', ')}`);
      process.exit(1);
    }
    console.log(skipped.length ? `all other outputs match, ${skipped.length} not checked` : 'all outputs match');
  } else console.log(`${written.length} file(s) written, ${files.size - written.length} unchanged`);
}
