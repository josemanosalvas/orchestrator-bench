// Codex rollout log: ~/.codex/sessions/YYYY/MM/DD/rollout-*-<thread>.jsonl and
// ~/.codex/archived_sessions/rollout-*-<thread>.jsonl.
//
// - `token_usage_record` (newer CLIs) carries per-response `usage`; older files
//   only have `event_msg/token_count` with cumulative `total_token_usage` and a
//   per-response `last_token_usage`, sometimes emitted twice: use the per-response
//   numbers, deduped on the cumulative total.
// - input_tokens INCLUDES cached_input_tokens; output_tokens includes
//   reasoning_output_tokens (total_tokens = input + output).
// - The model comes from the latest `turn_context`.
import { makeEvent, execFlags, pathContext } from '../events.mjs';
import { hashId, makeUsage } from './schema.mjs';
import { parseJsonl } from '../util.mjs';

/** Calls that run commands or edit files; newer CLIs log what they did a second time, as items. */
const RUNS = new Set(['exec', 'apply_patch', 'shell', 'exec_command', 'local_shell']);

function usageFrom(u) {
  if (!u) return null;
  const input = u.input_tokens ?? null;
  const cached = u.cached_input_tokens ?? 0;
  return {
    uncached_input: input == null ? null : input - cached,
    cache_read: u.cached_input_tokens ?? null,
    cache_write: u.cache_write_input_tokens ?? null,
    output: u.output_tokens ?? null,
    reasoning_output: u.reasoning_output_tokens ?? null,
  };
}

function classifyCode(input, ctx) {
  // Code-mode `exec` wraps tool calls in a JS snippet. Only coarse signals are safe.
  if (typeof input !== 'string') return { class: 'other' };
  if (/\bdelegate_task\b/.test(input)) return { kind: 'handoff', class: 'delegate' };
  if (/\bapply_patch\b/.test(input)) return { class: 'edit', ...ctx.text(input) };
  if (/\bexec_command\b|\bshell\b/.test(input)) return { class: 'exec', ...execFlags(input), ...ctx.text(input) };
  return { class: 'other' };
}

function classifyCommandItem(item, ctx) {
  const types = (item.parsed_cmd ?? []).map((p) => p.type);
  const cmd = Array.isArray(item.command) ? item.command.join(' ') : item.command;
  if (types.length && types.every((t) => t === 'read')) return { class: 'read', mutates: false, ...ctx.text(cmd) };
  if (types.length && types.every((t) => ['read', 'list_files', 'search'].includes(t)))
    return { class: 'search', mutates: false, ...ctx.text(cmd) };
  return { class: 'exec', ...execFlags(cmd), ...ctx.text(cmd) };
}

/**
 * @param {string} text JSONL content of one rollout file
 * @param {{ phase?: string, runDir?: string, internals?: string[], launchers?: string[] }} [opts]
 */
export function normaliseCodex(text, opts = {}) {
  const ctx = pathContext(opts);
  const phase = opts.phase ?? 'solo';
  const records = parseJsonl(text);
  let model = null,
    provider = 'openai',
    threadId = null;
  const usage = [],
    events = [],
    calls = [],
    itemTimes = [];
  const hasRecords = records.some((r) => r.type === 'token_usage_record');
  let lastTotal = null,
    lastFinal = null;

  for (const r of records) {
    const p = r.payload ?? {};
    if (r.type === 'session_meta') {
      threadId = p.id ?? p.session_id ?? threadId;
      provider = p.model_provider ?? provider;
    }
    if (r.type === 'turn_context' && p.model) model = p.model;
    if (r.type === 'token_usage_record' && p.usage) {
      usage.push({ ts: r.timestamp, model, ...usageFrom(p.usage) });
    }
    if (!hasRecords && r.type === 'event_msg' && p.type === 'token_count' && p.info?.last_token_usage) {
      const total = JSON.stringify(p.info.total_token_usage ?? null);
      if (total !== lastTotal) usage.push({ ts: r.timestamp, model, ...usageFrom(p.info.last_token_usage) });
      lastTotal = total;
    }
    if (r.type === 'response_item' && (p.type === 'custom_tool_call' || p.type === 'function_call')) {
      const name = p.name;
      let cls;
      if (name === 'exec') cls = classifyCode(p.input, ctx);
      else if (name === 'apply_patch') cls = { class: 'edit', ...ctx.text(p.input ?? p.arguments) };
      else if (name === 'shell' || name === 'exec_command' || name === 'local_shell') {
        let a = p.arguments;
        try {
          a = JSON.parse(a);
        } catch {
          /* raw */
        }
        const cmd = Array.isArray(a?.command) ? a.command.join(' ') : (a?.cmd ?? a?.command ?? null);
        cls = { class: 'exec', ...execFlags(cmd), ...ctx.text(cmd) };
      } else if (/delegate_task$/.test(name ?? '')) cls = { kind: 'handoff', class: 'delegate' };
      else if (name === 'exit_plan_mode') cls = { kind: 'handoff', class: 'delegate' };
      else if (name === 'request_plan_review') cls = { kind: 'handback', class: 'other' };
      else cls = { class: 'other' };
      const event = makeEvent({
        ts: r.timestamp,
        source: 'codex',
        provider,
        model,
        phase,
        kind: 'tool_call',
        tool: name,
        ...cls,
      });
      events.push(event);
      if (RUNS.has(name)) calls.push({ at: Date.parse(r.timestamp), event });
      lastFinal = null;
    }
    if (r.type === 'event_msg' && p.type === 'item_completed' && p.item) {
      const it = p.item;
      const ts = p.started_at_ms ? new Date(p.started_at_ms).toISOString() : r.timestamp;
      if (/^(CommandExecution|FileChange|PatchApply)/.test(it.type)) itemTimes.push(Date.parse(ts));
      if (it.type === 'CommandExecution') {
        events.push(
          makeEvent({
            ts,
            source: 'codex',
            provider,
            model,
            phase,
            kind: 'tool_call',
            tool: 'command',
            ...classifyCommandItem(it, ctx),
          }),
        );
      } else if (/^(FileChange|PatchApply)/.test(it.type)) {
        const file = it.changes?.[0]?.path ?? it.path ?? null;
        events.push(
          makeEvent({
            ts,
            source: 'codex',
            provider,
            model,
            phase,
            kind: 'tool_call',
            tool: it.type,
            class: 'edit',
            ...ctx.file(file, 'write'),
          }),
        );
      } else if (it.type === 'AgentMessage') {
        lastFinal = { ts: p.completed_at_ms ? new Date(p.completed_at_ms).toISOString() : r.timestamp, model };
      }
    }
  }
  if (lastFinal) events.push(makeEvent({ ...lastFinal, source: 'codex', provider, phase, kind: 'final' }));

  // An item says more than its call: a call is left out when an item started before the next call.
  const itemised = new Set(
    calls
      .filter(({ at, event }, i) => {
        const next = calls[i + 1]?.at ?? Infinity;
        return event.kind === 'tool_call' && itemTimes.some((t) => t >= at && t < next);
      })
      .map(({ event }) => event),
  );
  const session = hashId(threadId);
  return {
    source: 'codex',
    session,
    usage: usage.map((u) => makeUsage({ source: 'codex', session, provider, phase, ...u })),
    events: events.filter((e) => !itemised.has(e)),
  };
}
