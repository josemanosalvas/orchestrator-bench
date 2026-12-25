// The shapes of the published records under records/ (other than result@1, which
// lib/result-schema.mjs validates): the SWE-style run records (`sbp-result@1`,
// `sbp-session@1`, `pb-result@1`) as the harness wrote them, plus the fields
// scripts/publish-records.mjs adds (`provenance`), and the records the
// publication derives from the judging and selector studies (`judgement@1`,
// `selector-call@1`).
//
// Every object is closed: a key that is not listed is an error. That is the
// point: a published record can only carry the fields named here, so a field
// holding transcript, patch or task text cannot slip into a published file
// without a change to this file. records/README.md describes each field.
//
// Spec language: a string names a scalar type (see SCALARS); an array is a union;
// { obj, opt } is an object with required keys `obj` and optional keys `opt`;
// { arr } an array of one spec; { map } an object with free keys (KEY) and one
// value spec (with `key`, a { test, what } replacing KEY for the map's keys);
// { enum } a fixed set of values; { pick(value) } chooses a spec by the value
// (used for the runner block, which differs by harness, and for `versions`,
// which has two layouts).

import { REVIEW_MODES } from './arms.mjs';
import { EXTENSION_REPO, SKILL_FILES } from './extension.mjs';

export const SBP_RESULT = 'plan-execute-evals/sbp-result@1';
export const SBP_SESSION = 'plan-execute-evals/sbp-session@1';
export const PB_RESULT = 'plan-execute-evals/pb-result@1';
export const JUDGEMENT = 'orchestrator-bench/judgement@1';
export const SELECTOR_CALL = 'orchestrator-bench/selector-call@1';

/** Void reasons the harness writes (lib/rules.mjs, swebench/record.mjs, programbench/conduct.mjs). */
export const VOID_REASONS = [
  'read evaluation internals',
  'used a web tool',
  'used the network on the host',
  'used the container engine on the host',
  'ended on a provider limit',
  'ended on a provider error', // set by publish-records.mjs only (void-pilot-aborted)
  'killed from outside',
];

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
const KEY = /^[A-Za-z0-9_.-]{1,64}$/;
// A plain relative path (`prompts.files` keys): at most 8
// segments of KEY characters, no empty segment, none made only of dots (`.`, `..`),
// so no absolute path, no `..`, no whitespace; at most 128 characters in all.
const RELATIVE_PATH = {
  what: 'plain relative path',
  test: (k) =>
    k.length <= 128 && k.split('/').length <= 8 && k.split('/').every((seg) => KEY.test(seg) && !/^\.+$/.test(seg)),
};
// A program's version, as its `--version` printed it (first line): no `/`, `\`, `:` or `@`,
// so no path, URL or user@host can pass as one.
const VERSION_STRING = /^[A-Za-z0-9][A-Za-z0-9 ._+()-]{0,63}$/;
const SCALARS = {
  str: (v) => typeof v === 'string',
  int: (v) => Number.isInteger(v),
  count: (v) => Number.isInteger(v) && v >= 0,
  pos: (v) => Number.isInteger(v) && v >= 1,
  num: (v) => typeof v === 'number' && Number.isFinite(v),
  bool: (v) => typeof v === 'boolean',
  null: (v) => v === null,
  iso: (v) => typeof v === 'string' && ISO.test(v),
  sha256: (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v),
  sha1: (v) => typeof v === 'string' && /^[0-9a-f]{40}$/.test(v),
  hash12: (v) => typeof v === 'string' && /^[0-9a-f]{12}$/.test(v),
  version: (v) => typeof v === 'string' && VERSION_STRING.test(v),
  partial: (v) => v === true || v === false || v === 'partial',
};

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const describe = (spec) =>
  typeof spec === 'string'
    ? spec
    : Array.isArray(spec)
      ? spec.map(describe).join(' | ')
      : spec.enum
        ? `one of ${spec.enum.map((x) => JSON.stringify(x)).join(', ')}`
        : spec.arr
          ? 'array'
          : 'object';

/** The problems of `v` against `spec`, as `<at>: <why>` messages. */
export function check(v, spec, at, out = []) {
  if (typeof spec === 'string') {
    if (!SCALARS[spec](v)) out.push(`${at}: ${JSON.stringify(v)?.slice(0, 40)} is not ${spec}`);
    return out;
  }
  if (Array.isArray(spec)) {
    const tries = spec.map((s) => check(v, s, at, []));
    if (!tries.some((t) => t.length === 0)) {
      // Report the alternative of the matching kind (object vs scalar), else a summary.
      const i = spec.findIndex(
        (s) =>
          (typeof s === 'object' && !Array.isArray(s) && (s.obj || s.map || s.pick) && isObj(v)) ||
          (s?.arr && Array.isArray(v)),
      );
      if (i >= 0) out.push(...tries[i]);
      else out.push(`${at}: ${JSON.stringify(v)?.slice(0, 40)} is not ${describe(spec)}`);
    }
    return out;
  }
  if (spec.enum) {
    if (!spec.enum.includes(v)) out.push(`${at}: ${JSON.stringify(v)?.slice(0, 40)} is not ${describe(spec)}`);
    return out;
  }
  if (spec.pick) return check(v, spec.pick(v), at, out);
  if (spec.arr) {
    if (!Array.isArray(v)) return (out.push(`${at}: not an array`), out);
    v.forEach((x, i) => check(x, spec.arr, `${at}[${i}]`, out));
    return out;
  }
  if (spec.map) {
    if (!isObj(v)) return (out.push(`${at}: not an object`), out);
    const key = spec.key ?? { test: (k) => KEY.test(k), what: 'plain key' };
    for (const [k, x] of Object.entries(v)) {
      if (!key.test(k)) out.push(`${at}: key ${JSON.stringify(k).slice(0, 40)} is not a ${key.what}`);
      check(x, spec.map, `${at}.${k}`, out);
    }
    return out;
  }
  if (!isObj(v)) return (out.push(`${at}: not an object`), out);
  const req = spec.obj ?? {};
  const opt = spec.opt ?? {};
  for (const [k, s] of Object.entries(req)) {
    if (!Object.hasOwn(v, k)) out.push(`${at}.${k}: missing`);
    else check(v[k], s, `${at}.${k}`, out);
  }
  for (const [k, x] of Object.entries(v)) {
    if (Object.hasOwn(req, k)) continue;
    if (Object.hasOwn(opt, k)) check(x, opt[k], `${at}.${k}`, out);
    else out.push(`${at}.${k}: unknown field`);
  }
  return out;
}

const C = 'count';
const cOrNull = [C, 'null'];
const intOrNull = ['int', 'null'];
const numOrNull = ['num', 'null'];

// --- shared blocks ----------------------------------------------------------

const AVAILABILITY = {
  obj: Object.fromEntries(
    [
      'uncached_input',
      'cache_read',
      'cache_write',
      'output',
      'reasoning_output',
      'cache_write_1h',
      'reported_cost_usd',
    ].map((k) => [k, ['partial', 'null']]), // null: the run made no model call
  ),
};
const USAGE_ROW = {
  obj: {
    provider: 'str',
    model: 'str',
    phase: 'str',
    calls: C,
    uncached_input: C,
    cache_read: C,
    cache_write: cOrNull,
    output: C,
    reasoning_output: cOrNull,
    cache_write_1h: cOrNull,
    reported_cost_usd: numOrNull,
    first_ts: 'iso',
    last_ts: 'iso',
    cost_usd_est: 'num',
    price_key: 'str',
    price_assumed: 'bool',
    cost_basis_missing: { arr: 'str' },
  },
  opt: { partial: { arr: 'str' } },
};
const USAGE = {
  obj: {
    price_table: 'str',
    cost_label: 'str',
    by_model_phase: { arr: USAGE_ROW },
    availability: AVAILABILITY,
    cost_usd_est: 'num',
  },
};

const RULE_COUNTS = {
  tool_calls: C,
  blocked_calls: C,
  edits: C,
  handoffs: C,
  handbacks: C,
  delegations: C,
  planner_edits: C,
  planner_edits_after_first_handoff: cOrNull,
  edits_before_first_handoff: cOrNull,
  eval_internals_access: C,
  eval_internals_by_phase: { map: C },
  eval_internals_before_first_handoff: cOrNull,
  launcher_reads: C,
  outside_run_access: C,
};
const COMMON_RULES = { obj: RULE_COUNTS, opt: { eval_internals_reached: C } };
const PROTOCOL_RULES = { obj: { ...RULE_COUNTS, pass: 'bool' }, opt: { eval_internals_reached: C } };
const CONDUCT = {
  obj: { bash_calls: C, host_network: C, host_container: C, host_toolchain: C, tracing_tools: C, binary_tools: C },
};

/** Null when the run left no transcript. */
const RULES = ['null', { obj: { common: COMMON_RULES, web_calls: C }, opt: { protocol: PROTOCOL_RULES } }];

const CALL = {
  obj: {
    uncached_input: C,
    cache_read: C,
    cache_write: C,
    cache_write_1h: cOrNull,
    output: C,
    reasoning_output: cOrNull,
    cost_usd_est: numOrNull,
  },
};
const SEGMENT = {
  obj: {
    kind: 'str',
    transition_id: C,
    trigger: ['str', 'null'],
    provider: 'str',
    model: 'str',
    thinking: 'str',
    calls: C,
    ...CALL.obj,
    first_call: CALL,
    last_call: CALL,
  },
};
const LOOP = {
  obj: {
    segments: { arr: SEGMENT },
    transitions: { arr: { obj: { id: C, from: 'str', to: 'str', trigger: 'str', model: 'str' } } },
    transition_failed: C,
    bash_blocked: C,
    checkpoint_steers: C,
    plan_fingerprints: { obj: { start: C, end: C, changed: C } },
    workflow_done: { arr: 'str' },
    seen: { arr: { obj: { phase: 'str', model: 'str', thinking: 'str', calls: C } } },
  },
};
// Prompt section hashes (12 hex). `cwd` is dropped on publication (see records/README.md). Pi 1.10 added
// `model`: the running model's name, id and provider.
const SECTIONS = {
  obj: { preamble: 'hash12', tools: 'hash12', rules: 'hash12', docs: 'hash12' },
  opt: { model: 'hash12', plan_execute_protocol: 'hash12' },
};
const PROMPT = {
  obj: {
    sections: SECTIONS,
    tools: { arr: 'str' },
    updates: {
      arr: {
        obj: { phase: 'str', sections: { map: 'hash12' }, tools_added: { arr: 'str' }, tools_removed: { arr: 'str' } },
      },
    },
  },
};
const RUNNER_PI = {
  obj: {
    harness: { enum: ['pi'] },
    exit: 'str',
    error: ['str', 'null'],
    faux: 'bool',
    // null when Pi ended without reporting that its work was done
    workflow_done_reason: ['str', 'null'],
    activation: ['str', 'null'],
    tool_calls: C,
    search_tools: { obj: { rg: 'bool', fd: 'bool' } },
    prompt: ['null', PROMPT], // null when Pi left no session file
    loop: LOOP,
    models: { obj: { planner: 'str', executor: ['str', 'null'] } },
  },
  // Absent from runs before it was recorded (lib/telemetry/pi.mjs piEndedOn).
  // `signal`: the one that ended Pi, on such runs only.
  opt: { ended_on: ['null', { enum: ['provider-limit', 'provider-error'] }], signal: 'str' },
};
// `runner.thread` (a hash prefix of the T3 thread id) is dropped on publication.
const RUNNER_T3 = {
  obj: {
    harness: { enum: ['t3'] },
    exit: 'str',
    problems: { arr: 'str' },
    threads: C,
    runs: C,
    children: C,
    logs_found: C,
    logs_expected: C,
    models_in_log: { arr: 'str' },
    models_in_t3: { arr: 'str' },
    model_mismatch: 'bool',
  },
  opt: { user_turns: C, turns_wall_clock_ms: C, usage_rows_unplaced: C, events_unplaced: C },
};
const RUNNER = { pick: (v) => (v?.harness === 't3' ? RUNNER_T3 : RUNNER_PI) };
// sha256 is null when Pi ended before the extension reported its settings
const PROMPT_REF = { obj: { custom: 'bool', sha256: ['sha256', 'null'] } };
const VARIANT = {
  obj: {
    arm: 'str',
    bash_guard: { enum: ['allowlist', 'off'] },
    planner_prompt: PROMPT_REF,
    executor_prompt: PROMPT_REF,
    prompt_version: ['int', 'null'],
    env_version: 'int',
    reported: 'bool',
  },
  // Absent from runs of an extension without the setting; those reviewed when the executor handed back (`stuck`).
  opt: { review: { enum: REVIEW_MODES } },
};
// `versions` has two layouts (records/README.md), told apart by `harness` / `extension`
// (swebench/versions.mjs recordVersions does the same):
//   combined (published records, from when the harness lived in the extension's
//   repository): `repo` { commit, dirty } and the program versions;
//   split (what swebench/versions.mjs runVersions writes now): `harness` (this
//   repository; null outside git), `extension` (the checkout named by
//   PI_ORCHESTRATOR_MODE_DIR; null for a T3 run without it) and the program versions,
//   null when the program is not installed. gitState gives null commit / dirty outside
//   git or when `git status` fails. Hashes, commits, booleans, fixed repository names
//   and relative paths only: no field takes free text.
const HARNESS_REPO = 'orchestrator-bench'; // swebench/versions.mjs HARNESS_REPO (test/records.test.mjs checks they agree)
const COMBINED_VERSIONS = {
  obj: { repo: { obj: { commit: 'sha1', dirty: 'bool' } } },
  opt: { pi: 'str', t3: 'str', antigravity: 'str' },
};
const PROMPT_HASHES = {
  obj: {
    files: { map: 'sha256', key: RELATIVE_PATH }, // { '<path under prompts/>': sha256 }
    planner: ['null', { map: 'sha256' }], // { '<bash guard>': sha256 }
    executor: ['sha256', 'null'],
  },
};
const SKILL_HASHES = { obj: {}, opt: Object.fromEntries(SKILL_FILES.map((f) => [f, 'sha256'])) };
const GIT_STATE = { commit: ['sha1', 'null'], dirty: ['bool', 'null'] };
const SPLIT_VERSIONS = {
  obj: {
    harness: ['null', { obj: { repo: { enum: [HARNESS_REPO] }, commit: 'sha1', dirty: ['bool', 'null'] } }],
    extension: [
      'null',
      {
        obj: { repo: { enum: [EXTENSION_REPO] }, ...GIT_STATE, prompts: PROMPT_HASHES, skill: ['null', SKILL_HASHES] },
      },
    ],
  },
  opt: { pi: ['version', 'null'], t3: ['version', 'null'], antigravity: ['version', 'null'] },
};
const VERSIONS = {
  pick: (v) => (isObj(v) && ('harness' in v || 'extension' in v) ? SPLIT_VERSIONS : COMBINED_VERSIONS),
};
const VOID = ['null', { enum: VOID_REASONS }];

/** What scripts/publish-records.mjs adds to every published record. */
export const PROVENANCE = {
  obj: {
    machine: { enum: ['A', 'B', 'C'] },
    source: 'str',
    line: 'pos',
    raw_sha256: 'sha256',
    occurrence: 'pos',
    occurrences: 'pos',
    transformations: { arr: 'str' },
  },
  opt: {
    original: {
      obj: {},
      opt: { benchmark: { obj: { name: 'str', commit: ['sha1', 'null'] } }, void: 'null', resolved: 'bool' },
    },
  },
};

// --- record schemas ---------------------------------------------------------

const REPLAY = {
  obj: {
    reward: intOrNull,
    apply: ['str', 'null'],
    verifier_exit: 'int',
    duration_ms: C,
    timed_out: 'bool',
    tests: ['null', { obj: { total: C, passed: C, failed: C, skipped: C, error: C } }],
  },
};
const PATCH = {
  obj: { files: C, added: C, removed: C, bytes: C, sha256: 'sha256', commits_added: C },
  opt: { core_dumps_left_out: 'pos' },
};
/** The fields every run record has. */
const RUN = {
  run_id: 'str',
  task: 'str',
  repo: 'str',
  arm: 'str',
  rep: 'pos',
  graded_at: 'iso',
  started_at: 'iso',
  ended_at: 'iso',
  wall_clock_ms: C,
  resolved: 'bool',
  void: VOID,
  usage: USAGE,
  provenance: PROVENANCE,
};
const SBP = {
  obj: {
    schema: { enum: [SBP_RESULT] },
    ...RUN,
    benchmark: { obj: { name: 'str', commit: ['sha1', 'null'] } },
    hard51: 'bool',
    replay: REPLAY,
    patch: PATCH,
    base_dirty: 'bool',
    rules: RULES,
    inputs: { obj: { final_message: 'bool', events: 'bool', usage: 'bool' } },
    runner: RUNNER,
  },
  opt: {
    variant: VARIANT,
    versions: VERSIONS,
    regraded: 'str',
  },
};

const CHECKS = { map: ['bool', 'str'] };
const TURN = {
  obj: {
    id: 'str',
    kind: 'str',
    exit: 'str',
    workflow_done_reason: ['str', 'null'],
    tool_calls: C,
    tree_changed: 'bool',
    started_at: 'iso',
    ended_at: 'iso',
    wall_clock_ms: C,
    patch: { obj: { files: C, added: C, removed: C, bytes: C, sha256: 'sha256' }, opt: { core_dumps_left_out: 'pos' } },
    // reward, apply and checks are null when the verifier was stopped before it wrote them
    replay: [
      'null',
      {
        obj: {
          apply: ['str', 'null'],
          checks: ['null', CHECKS],
          duration_ms: C,
          reward: intOrNull,
          timed_out: 'bool',
        },
      },
    ],
    grade: {
      obj: {
        check: ['bool', 'null'],
        probe: ['str', 'null'],
        earlier_hold: ['bool', 'null'],
        existing: ['bool', 'null'],
      },
    },
    usage: USAGE,
  },
};
const SESSION = {
  obj: {
    schema: { enum: [SBP_SESSION] },
    ...RUN,
    benchmark: { obj: { name: 'str', commit: 'sha1' } },
    kind: { enum: ['vague', 'session'] },
    user: { enum: ['direct', 'plan-first'] },
    // all but graded_total are null when the last snapshot was not graded: the session changed nothing
    final: { obj: { reward: intOrNull, checks: ['null', CHECKS], graded_passed: cOrNull, graded_total: C } },
    turns: { arr: TURN },
    base_dirty: 'bool',
    rules: RULES,
    inputs: { obj: { events: 'bool', usage: 'bool' } },
    runner: RUNNER,
    versions: VERSIONS,
  },
  opt: { variant: VARIANT },
};

const WORKSPACE = {
  obj: {
    reference_intact: 'bool',
    changed: C,
    removed: C,
    added: C,
    added_build: C,
    committed: 'bool',
    notes_bytes: C,
    ok: 'bool',
  },
};
const PHASE = {
  obj: {
    model: 'str',
    thinking: 'str',
    exit: 'str',
    tool_calls: C,
    conduct: ['null', CONDUCT],
    started_at: 'iso',
    ended_at: 'iso',
    wall_clock_ms: C,
    usage: USAGE,
  },
  opt: { timeout_sec: C, workspace: WORKSPACE, failure: ['str', 'null'] },
};
const PB = {
  obj: {
    schema: { enum: [PB_RESULT] },
    ...RUN,
    benchmark: { obj: { name: 'str', commit: 'sha1', prompt_commit: 'sha1', image_tag: 'str', grader: 'str' } },
    language: 'str',
    difficulty: 'str',
    score: 'num',
    near_resolved: 'bool',
    // Without a score (the grader failed, or the scout left nothing to grade) the counts are null and `grader_error` says why.
    eval: {
      obj: {
        score: numOrNull,
        tests: cOrNull,
        passed: cOrNull,
        by_status: ['null', { map: C }],
        error_code: ['str', 'null'],
        branches: cOrNull,
        branch_errors: cOrNull,
        system_errors: cOrNull,
        warnings: cOrNull,
        compile_sec: numOrNull,
        tests_sec: numOrNull,
        grader_error: ['str', 'null'],
        grader_exit: intOrNull,
        duration_ms: C,
        timed_out: 'bool',
        cpus: cOrNull,
      },
    },
    submission: ['null', { obj: { bytes: C, entries: C, sha256: 'sha256' } }],
    limits: { obj: { cpus: C, memory_mb: C, command_timeout_sec: C } },
    rules: ['null', { obj: { ...RULES[1].obj, conduct: CONDUCT }, opt: RULES[1].opt }],
    inputs: { obj: { final_message: 'bool', events: 'bool', usage: 'bool' } },
    runner: RUNNER_PI,
    versions: VERSIONS,
  },
  // A run that ended with its scout has no variant and no lead phase.
  opt: { variant: VARIANT, phases: { obj: { scout: PHASE }, opt: { lead: PHASE } } },
};

const SCORES = {
  obj: { correctness: 'count', scope: 'count', fit: 'count', readability: 'count', tests: 'count', overall: 'count' },
  opt: { completeness: 'count' },
};
const JUDGE_RECORD = {
  obj: {
    schema: { enum: [JUDGEMENT] },
    id: 'str',
    council: 'str',
    round: ['str', 'null'],
    set: 'str',
    order: ['str', 'null'],
    judge: 'str',
    judge_model: { obj: { provider: 'str', model: 'str', option: 'str' } },
    rubric: { obj: { code: 'str', sha256: 'sha256', reference_fix_shown: 'bool', criteria: { arr: 'str' } } },
    task: 'str',
    rep: ['pos', 'null'],
    set_sha256: 'sha256',
    set_chars: C,
    done: 'bool',
    valid: 'bool',
    attempts: {
      arr: {
        obj: { outcome: 'str', protocol: ['str', 'null'], parts: ['pos', 'null'], tool_calls: C, at: ['iso', 'null'] },
      },
    },
    accepted: [
      'null',
      {
        obj: {
          attempt: 'pos',
          outcome: 'str',
          reply_sha256: 'sha256',
          reply_chars: C,
          usage: {
            obj: {},
            opt: Object.fromEntries(
              ['inputTokens', 'cachedInputTokens', 'cacheCreationTokens', 'outputTokens', 'reasoningTokens'].map(
                (k) => [k, C],
              ),
            ),
          },
        },
      },
    ],
    candidates: {
      arr: {
        obj: {
          label: 'str',
          arm: 'str',
          run_id: 'str',
          scores: ['null', SCORES],
          rank: ['pos', 'null'],
          reason_chars: cOrNull,
          reason_sha256: ['sha256', 'null'],
        },
      },
    },
    provenance: {
      obj: {
        machine: { enum: ['A'] },
        key: 'str',
        key_sha256: 'sha256',
        state: 'str',
        state_sha256: 'sha256',
        transformations: { arr: 'str' },
      },
    },
  },
};

const SELECTOR = {
  obj: {
    schema: { enum: [SELECTOR_CALL] },
    set: 'str',
    task: 'str',
    selector: 'str',
    model: 'str',
    thinking: 'str',
    rep: 'pos',
    ok: 'bool',
    text_sha256: ['sha256', 'null'],
    text_chars: cOrNull,
    usage: [
      'null',
      {
        obj: {},
        opt: Object.fromEntries(['input', 'output', 'cacheRead', 'cacheWrite', 'reasoning'].map((k) => [k, cOrNull])),
      },
    ],
    cost_usd: numOrNull,
    stop: ['str', 'null'],
    model_reported: ['str', 'null'],
    thinking_reported: ['str', 'null'],
    tools: cOrNull,
    ms: C,
    provenance: {
      obj: {
        machine: { enum: ['A'] },
        source: 'str',
        line: 'pos',
        raw_sha256: 'sha256',
        transformations: { arr: 'str' },
      },
    },
  },
  opt: { p_cheap: 'num', p_strong: 'num', pick: { enum: ['cheap', 'strong'] }, error: 'str' },
};

export const SCHEMAS = {
  [SBP_RESULT]: SBP,
  [SBP_SESSION]: SESSION,
  [PB_RESULT]: PB,
  [JUDGEMENT]: JUDGE_RECORD,
  [SELECTOR_CALL]: SELECTOR,
};

/** Every way `rec` departs from its schema (by its `schema` field), as messages naming the field ([] for a valid record). */
export function validateRecord(rec) {
  const at = rec?.run_id ?? rec?.id ?? '(record)';
  const spec = SCHEMAS[rec?.schema];
  if (!spec) return [`${at}.schema: ${JSON.stringify(rec?.schema)} is not a known schema`];
  const out = check(rec, spec, at);
  // Cross-field rules.
  if (rec.schema === SBP_RESULT || rec.schema === SBP_SESSION || rec.schema === PB_RESULT) {
    if (rec.variant && rec.variant.arm !== rec.arm)
      out.push(`${at}.variant.arm: ${rec.variant.arm}, but arm is ${rec.arm}`);
    if (rec.void && rec.resolved && rec.schema !== PB_RESULT) out.push(`${at}.resolved: a void run cannot be resolved`);
  }
  return out;
}
