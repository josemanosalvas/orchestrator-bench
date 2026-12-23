// Pi: two sources, both written outside the run directory by the Pi runner.
//
// 1. Extension telemetry (extensions/plan-execute/telemetry.ts), one JSON object
//    per line, every record with `type`, `ts` (ms since epoch) and `sessionId`:
//    - `assistant_message`: `enabled`, `phase` ('plan' | 'execute'), `planKind`
//      ('user' | 'review', plan phase only), `transitionId`, `provider`, `model`,
//      `thinking`, `stopReason`, `usage` {input, output, cacheRead, cacheWrite,
//      totalTokens, reasoning?}, `cost` (number, Pi's catalog estimate),
//      `messageTimestamp` (ms; equals the session message's `timestamp`).
//    - `transition`, `transition_failed`, `checkpoint_steer`, `plan_fingerprint`,
//      `bash_blocked` {command}, and `workflow_done` {enabled, reason, phase}.
//    - Pi's providers normalise `usage.input` to EXCLUDE cache reads and writes
//      (anthropic-messages copies `input_tokens`; openai-responses subtracts
//      cached tokens), and `reasoning` is a subset of `output`.
//    - With the loop off (`enabled: false`) `phase` is only the idle default:
//      such records are the single-model baseline and get phase 'solo'.
//    - The extension does not copy `cacheWrite1h`; the session file has it, so
//      `normalisePi` joins it back by message timestamp when given the session.
//
// 2. The Pi session file (`--session-dir`), Pi's own JSONL transcript (see Pi's
//    docs/session-format.md): `message` entries with `role` 'assistant' carry
//    `content` blocks (`toolCall` {id, name, arguments}), `toolResult` entries
//    carry `toolCallId` and `isError`; `custom` entries with customType
//    `plan-execute-state` record the loop's phase. `normalisePiSession` turns it
//    into event@1 records (no message text, command text or absolute path).
import { execFlags, makeEvent, pathContext } from '../events.mjs';
import { hashId, makeUsage } from './schema.mjs';
import { parseJsonl } from '../util.mjs';

export const PI_FORMAT = {
  timestampField: 'ts',
  inputExcludesCache: true,
  phaseMap: { plan: 'planner', execute: 'executor' },
  isUsageRecord: (r) => r?.type === 'assistant_message',
  isDoneMarker: (r) => r?.type === 'workflow_done',
  stateEntryType: 'plan-execute-state',
  doneEntryType: 'plan-execute-done',
};

const isoOf = (v) => (v == null || Number.isNaN(new Date(v).getTime()) ? null : new Date(v).toISOString());

/** Phase of one telemetry `assistant_message`. */
export function piPhase(r) {
  if (r?.enabled === false) return 'solo';
  return PI_FORMAT.phaseMap[r?.phase] ?? null;
}

/** message timestamp (ms) -> usage block, from a Pi session file. */
function sessionUsageByTimestamp(sessionText) {
  const map = new Map();
  if (!sessionText) return map;
  for (const e of parseJsonl(sessionText)) {
    const m = e.type === 'message' ? e.message : null;
    if (m?.role === 'assistant' && m.usage && m.timestamp != null) map.set(m.timestamp, m.usage);
  }
  return map;
}

/**
 * @param {string} text telemetry JSONL written by the plan-execute extension
 * @param {{ sessionId?: string, sessionText?: string }} [opts]
 */
export function normalisePi(text, opts = {}) {
  const records = parseJsonl(text);
  const sessionId = opts.sessionId ?? records.find((r) => r.sessionId)?.sessionId ?? null;
  const session = hashId(sessionId);
  const fromSession = sessionUsageByTimestamp(opts.sessionText);
  const usage = [];
  const done = [];
  for (const r of records) {
    const ts = isoOf(r[PI_FORMAT.timestampField]);
    if (PI_FORMAT.isDoneMarker(r)) {
      done.push({ ts, reason: r.reason ?? null, enabled: r.enabled ?? null });
      continue;
    }
    if (!PI_FORMAT.isUsageRecord(r) || !r.usage) continue;
    const u = r.usage;
    const s = r.messageTimestamp != null ? fromSession.get(r.messageTimestamp) : undefined;
    usage.push(
      makeUsage({
        source: 'pi',
        session,
        ts,
        provider: r.provider ?? null,
        model: r.model ?? null,
        phase: piPhase(r),
        uncached_input: u.input,
        cache_read: u.cacheRead,
        cache_write: u.cacheWrite,
        cache_write_1h: s ? (s.cacheWrite1h ?? null) : null,
        output: u.output,
        reasoning_output: u.reasoning ?? null,
        reported_cost_usd: typeof r.cost === 'number' ? r.cost : null,
      }),
    );
  }
  const last = done.at(-1) ?? null;
  return {
    source: 'pi',
    session,
    usage,
    events: null,
    workflow_done_at: last?.ts ?? null,
    workflow_done_reason: last?.reason ?? null,
    workflow_done_count: done.length,
    assumptions: [],
  };
}

const READ = new Set(['read']);
const SEARCH = new Set(['grep', 'find', 'ls']);
const EDIT = new Set(['edit', 'write']);
const HANDOFF = 'exit_plan_mode';
const HANDBACK = 'request_plan_review';

// A tool result that says the call never ran: the plan-phase guard, the
// extension's mixed-batch rule, a tool that is not active, or the stop after
// user input. Such calls are kept as events but marked `blocked`.
const NOT_RUN = [
  /^Tool \S+ not found/,
  /^Planning is read-only:/,
  /is not available while planning\./,
  /was (rejected|not executed): .*Nothing in this message was executed\./s,
  /^Not run: /,
];

// Pi's bash notice that the output shown was cut and the rest saved to a file.
const TRUNCATED = /\[Showing (lines|last) [^\]]*Full output: /;

/**
 * Could evaluation data have reached the model through this call? Only a call
 * flagged `eval_internals` is judged. One the harness refused never ran. One
 * that names an internal path is counted as seen. One that only reaches the
 * internals through a search rooted above them (`find / -name x`) is seen when
 * its output names an internal path, or was cut short, or is missing.
 */
function internalsSeen(cls, res, blocked, ctx) {
  if (cls.eval_internals !== true) return cls.eval_internals === false ? false : null;
  if (blocked) return false;
  if (cls.eval_internals_via !== 'search') return true;
  if (!res) return true;
  const text = resultText(res);
  return TRUNCATED.test(text) || ctx.mentionsInternal(text);
}

function resultText(m) {
  if (typeof m.content === 'string') return m.content;
  return (m.content ?? [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
}

export function classifyPiTool(name, args, ctx) {
  if (name === HANDOFF) return { kind: 'handoff', class: 'delegate' };
  if (name === HANDBACK) return { kind: 'handback', class: 'other' };
  if (READ.has(name)) return { class: 'read', ...ctx.file(args?.path) };
  if (SEARCH.has(name)) return { class: 'search', ...ctx.file(args?.path ?? '.') };
  if (EDIT.has(name)) return { class: 'edit', ...ctx.file(args?.path, 'write') };
  if (name === 'bash') return { class: 'exec', ...execFlags(args?.command), ...ctx.text(args?.command) };
  return { class: 'other' };
}

/**
 * event@1 records from a Pi session file.
 * @param {string} text session JSONL
 * @param {{ runDir?: string, internals?: string[], launchers?: string[] }} [opts]
 */
export function normalisePiSession(text, opts = {}) {
  const ctx = pathContext(opts);
  const entries = parseJsonl(text);
  const header = entries.find((e) => e.type === 'session');
  const results = new Map();
  for (const e of entries) {
    const m = e.type === 'message' ? e.message : null;
    if (m?.role === 'toolResult' && m.toolCallId) results.set(m.toolCallId, m);
  }
  let loop = { enabled: false, phase: 'plan' };
  const events = [];
  let lastFinal = null;
  for (const e of entries) {
    if (e.type === 'custom' && e.customType === PI_FORMAT.stateEntryType && e.data) {
      loop = { enabled: !!e.data.enabled, phase: e.data.phase ?? 'plan' };
      continue;
    }
    const m = e.type === 'message' ? e.message : null;
    if (m?.role !== 'assistant') continue;
    const phase = loop.enabled ? (PI_FORMAT.phaseMap[loop.phase] ?? null) : 'solo';
    const ts = isoOf(e.timestamp) ?? isoOf(m.timestamp);
    const base = { ts, source: 'pi', provider: m.provider ?? null, model: m.model ?? null, phase };
    const blocks = Array.isArray(m.content) ? m.content : [];
    const calls = blocks.filter((b) => b.type === 'toolCall');
    for (const c of calls) {
      const cls = classifyPiTool(c.name, c.arguments, ctx);
      const res = results.get(c.id);
      const blocked = !!res?.isError && NOT_RUN.some((re) => re.test(resultText(res)));
      const eval_internals_seen = internalsSeen(cls, res, blocked, ctx);
      events.push(
        makeEvent({ ...base, kind: cls.kind ?? 'tool_call', tool: c.name, ...cls, blocked, eval_internals_seen }),
      );
    }
    const hasText = blocks.some((b) => b.type === 'text' && b.text?.trim());
    if (calls.length) lastFinal = null;
    else if (hasText) lastFinal = base;
  }
  if (lastFinal) events.push(makeEvent({ ...lastFinal, kind: 'final' }));
  return { source: 'pi', session: hashId(header?.id ?? null), events };
}

/** A provider reply that says the account's allowance ran out: a rate limit, a usage limit or a quota. */
const PROVIDER_LIMIT = /\b429\b|rate.?limit|usage limit|quota|credit balance/i;

/**
 * How a Pi session ended when its last assistant reply is a provider error:
 * 'provider-limit' (PROVIDER_LIMIT), 'provider-error' (any other error), or
 * null when the last reply is an ordinary one. Pi retries a failed request, so
 * an error that is the last reply is one the retries did not get past: the
 * agent did not stop by itself.
 */
export function piEndedOn(sessionText) {
  let last = null;
  for (const e of parseJsonl(sessionText ?? ''))
    if (e.type === 'message' && e.message?.role === 'assistant') last = e.message;
  if (last?.stopReason !== 'error') return null;
  return PROVIDER_LIMIT.test(last.errorMessage ?? '') ? 'provider-limit' : 'provider-error';
}

/**
 * What the model was shown at the first request: prompt section names with a
 * hash of each section's text, and the tool names. Used to prove that two Pi
 * arms differ only by the extension (no text is kept). `updates` lists every
 * later system-prompt change (the extension's phase switches) in the same
 * form: the phase it was written in, the changed sections' hashes, and the
 * tools added and removed.
 */
export function piPromptFingerprint(text) {
  let first = null;
  const updates = [];
  let loop = { enabled: false, phase: 'plan', planKind: 'user' };
  const hashSections = (m) =>
    Object.fromEntries(Object.entries(m.sections ?? {}).map(([k, v]) => [k, v == null ? null : hashId(v)]));
  for (const e of parseJsonl(text)) {
    if (e.type === 'custom' && e.customType === PI_FORMAT.stateEntryType && e.data) {
      loop = { enabled: !!e.data.enabled, phase: e.data.phase ?? 'plan', planKind: e.data.planKind ?? null };
      continue;
    }
    const m = e.type === 'message' ? e.message : null;
    if (m?.role !== 'system') continue;
    if (!first) {
      first = { sections: hashSections(m), tools: (m.toolsAdded ?? []).map((t) => t.name).sort() };
      continue;
    }
    updates.push({
      phase: loop.enabled ? segmentKind(loop.phase, loop.planKind) : 'solo',
      sections: hashSections(m),
      tools_added: (m.toolsAdded ?? []).map((t) => t.name).sort(),
      tools_removed: (m.toolsRemoved ?? []).map((t) => t.name).sort(),
    });
  }
  return first ? { ...first, updates } : null;
}

/** 'plan' (planning a user message), 'review' (planner after a hand-back or user input), 'execute'. */
function segmentKind(phase, planKind) {
  if (phase === 'execute') return 'execute';
  return planKind === 'review' ? 'review' : 'plan';
}

const SEG_COUNTERS = ['uncached_input', 'cache_read', 'cache_write', 'cache_write_1h', 'output', 'reasoning_output'];
const sumRows = (rows) =>
  Object.fromEntries(
    SEG_COUNTERS.map((c) => {
      const v = rows.map((r) => r[c]).filter((x) => x != null);
      return [c, v.length ? v.reduce((a, b) => a + b, 0) : null];
    }),
  );

/**
 * The loop as the extension's telemetry records it, numbers only:
 * - `segments`: consecutive model calls of one phase and transition, in order
 *   (`kind` plan | execute | review | solo), each with its model, thinking
 *   level, calls, summed counters and the counters of its FIRST call
 *   (`first_call`), which for an execute segment is the executor's first call
 *   after the model switch, and of its last call (`last_call`), whose input is
 *   the context at the end of the segment. Costs are priced with
 *   `estimate(row)` when given.
 * - `transitions` (to, trigger, target model), `transition_failed`,
 *   `bash_blocked`, `checkpoint_steers`, plan fingerprints (turns, changed),
 *   workflow-done reasons.
 * - `seen`: distinct phase / model / thinking combinations with call counts.
 * No command text is copied.
 * @param {string} text telemetry JSONL
 * @param {{ sessionText?: string, estimate?: (row: object) => number|null }} [opts]
 */
export function piLoopSummary(text, opts = {}) {
  const records = parseJsonl(text);
  const usage = normalisePi(text, { sessionText: opts.sessionText }).usage; // same order as the usage records
  const estimate = opts.estimate ?? (() => null);
  const segments = [];
  const transitions = [];
  const seen = new Map();
  const out = {
    transition_failed: 0,
    bash_blocked: 0,
    checkpoint_steers: 0,
    plan_fingerprints: { start: 0, end: 0, changed: 0 },
    workflow_done: [],
  };
  let ui = 0;
  let pendingTrigger = null;
  for (const r of records) {
    switch (r.type) {
      case 'transition':
        transitions.push({
          id: r.transitionId ?? null,
          from: r.from ?? null,
          to: r.to ?? null,
          trigger: r.trigger ?? null,
          model: r.model ?? null,
        });
        pendingTrigger = r.trigger ?? null;
        break;
      case 'transition_failed':
        out.transition_failed += 1;
        break;
      case 'bash_blocked':
        out.bash_blocked += 1;
        break;
      case 'checkpoint_steer':
        out.checkpoint_steers += 1;
        break;
      case 'plan_fingerprint':
        if (r.at === 'start') out.plan_fingerprints.start += 1;
        if (r.at === 'end') {
          out.plan_fingerprints.end += 1;
          if (r.changed) out.plan_fingerprints.changed += 1;
        }
        break;
      case 'workflow_done':
        out.workflow_done.push(r.reason ?? null);
        break;
      case 'assistant_message': {
        if (!r.usage) break;
        const u = usage[ui++];
        const kind = r.enabled === false ? 'solo' : segmentKind(r.phase, r.planKind);
        const key = `${kind}|${r.transitionId ?? ''}|${r.model ?? ''}`;
        let seg = segments.at(-1);
        if (!seg || seg._key !== key) {
          seg = {
            _key: key,
            kind,
            transition_id: r.transitionId ?? null,
            trigger: kind === 'solo' ? null : pendingTrigger,
            provider: r.provider ?? null,
            model: r.model ?? null,
            thinking: r.thinking ?? null,
            calls: 0,
            _rows: [],
          };
          pendingTrigger = null;
          segments.push(seg);
        }
        seg.calls += 1;
        seg._rows.push(u);
        const sk = `${kind === 'solo' ? 'solo' : (PI_FORMAT.phaseMap[r.phase] ?? r.phase)}|${r.provider}/${r.model}|${r.thinking ?? ''}`;
        seen.set(sk, (seen.get(sk) ?? 0) + 1);
        break;
      }
    }
  }
  const finished = segments.map(({ _key, _rows, ...seg }) => {
    const total = { ...sumRows(_rows), model: seg.model };
    const first = { ..._rows[0] };
    const last = { ..._rows.at(-1) };
    const pick = (row) => Object.fromEntries(SEG_COUNTERS.map((c) => [c, row[c] ?? null]));
    return {
      ...seg,
      ...pick(total),
      cost_usd_est: estimate(total),
      first_call: { ...pick(first), cost_usd_est: estimate(first) },
      last_call: { ...pick(last), cost_usd_est: estimate(last) },
    };
  });
  return {
    segments: finished,
    transitions,
    ...out,
    seen: [...seen].map(([k, calls]) => {
      const [phase, model, thinking] = k.split('|');
      return { phase, model, thinking: thinking || null, calls };
    }),
  };
}
