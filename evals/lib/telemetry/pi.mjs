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
    if (PI_FORMAT.isDoneMarker(r)) { done.push({ ts, reason: r.reason ?? null, enabled: r.enabled ?? null }); continue; }
    if (!PI_FORMAT.isUsageRecord(r) || !r.usage) continue;
    const u = r.usage;
    const s = r.messageTimestamp != null ? fromSession.get(r.messageTimestamp) : undefined;
    usage.push(makeUsage({
      source: 'pi', session, ts, provider: r.provider ?? null, model: r.model ?? null,
      phase: piPhase(r),
      uncached_input: u.input, cache_read: u.cacheRead, cache_write: u.cacheWrite,
      cache_write_1h: s ? s.cacheWrite1h ?? null : null,
      output: u.output, reasoning_output: u.reasoning ?? null,
      reported_cost_usd: typeof r.cost === 'number' ? r.cost : null,
    }));
  }
  const last = done.at(-1) ?? null;
  return {
    source: 'pi', session, usage, events: null,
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

function resultText(m) {
  if (typeof m.content === 'string') return m.content;
  return (m.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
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
    const phase = loop.enabled ? PI_FORMAT.phaseMap[loop.phase] ?? null : 'solo';
    const ts = isoOf(e.timestamp) ?? isoOf(m.timestamp);
    const base = { ts, source: 'pi', provider: m.provider ?? null, model: m.model ?? null, phase };
    const blocks = Array.isArray(m.content) ? m.content : [];
    const calls = blocks.filter((b) => b.type === 'toolCall');
    for (const c of calls) {
      const cls = classifyPiTool(c.name, c.arguments, ctx);
      const res = results.get(c.id);
      const blocked = !!res?.isError && NOT_RUN.some((re) => re.test(resultText(res)));
      events.push(makeEvent({ ...base, kind: cls.kind ?? 'tool_call', tool: c.name, ...cls, blocked }));
    }
    const hasText = blocks.some((b) => b.type === 'text' && b.text?.trim());
    if (calls.length) lastFinal = null;
    else if (hasText) lastFinal = base;
  }
  if (lastFinal) events.push(makeEvent({ ...lastFinal, kind: 'final' }));
  return { source: 'pi', session: hashId(header?.id ?? null), events };
}

/**
 * What the model was shown at the first request: prompt section names with a
 * hash of each section's text, and the tool names. Used to prove that two Pi
 * arms differ only by the extension (no text is kept).
 */
export function piPromptFingerprint(text) {
  for (const e of parseJsonl(text)) {
    const m = e.type === 'message' ? e.message : null;
    if (m?.role !== 'system') continue;
    const sections = Object.fromEntries(Object.entries(m.sections ?? {}).map(([k, v]) => [k, v == null ? null : hashId(v)]));
    return { sections, tools: (m.toolsAdded ?? []).map((t) => t.name).sort() };
  }
  return null;
}
