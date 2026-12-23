// Claude Code session log: ~/.claude/projects/<slug>/<session>.jsonl, plus
// <session>/subagents/agent-*.jsonl for native sub-agents.
//
// - One API response is written as several `assistant` records (one per content
//   block) that repeat the same `message.id` and usage: dedupe by message.id.
// - usage.input_tokens excludes cache reads and cache writes.
// - output_tokens includes thinking; output_tokens_details.thinking_tokens is the
//   reasoning subset when present.
import { makeEvent, execFlags, pathContext } from '../events.mjs';
import { hashId, makeUsage } from './schema.mjs';
import { parseJsonl } from '../util.mjs';

const READ = new Set(['Read', 'NotebookRead']);
const SEARCH = new Set(['Grep', 'Glob', 'LS', 'ToolSearch']);
const EDIT = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const WEB = new Set(['WebFetch', 'WebSearch']);
const DELEGATE = new Set(['Agent', 'Task']);
const HANDOFF = new Set(['mcp__t3-code__delegate_task', 'exit_plan_mode']);
const HANDBACK = new Set(['request_plan_review']);
// Reading T3 threads or projects can reach the caller's thread (which set the cell up) or other cells.
const T3_INTERNALS = /^mcp__t3-code__t3_(thread_(read|list|search)|project_(list|read)|worktree_list)$/;

export function classifyTool(name, input, ctx) {
  if (HANDOFF.has(name)) return { kind: 'handoff', class: 'delegate' };
  if (HANDBACK.has(name)) return { kind: 'handback', class: 'other' };
  if (T3_INTERNALS.test(name)) return { class: 'other', outside_run: true, eval_internals: true };
  if (READ.has(name)) return { class: 'read', ...ctx.file(input?.file_path ?? input?.notebook_path) };
  if (SEARCH.has(name)) return { class: 'search', ...ctx.file(input?.path) };
  if (EDIT.has(name)) return { class: 'edit', ...ctx.file(input?.file_path ?? input?.notebook_path, 'write') };
  if (WEB.has(name)) return { class: 'web' };
  if (DELEGATE.has(name)) return { class: 'delegate' };
  if (name === 'Bash') return { class: 'exec', ...execFlags(input?.command), ...ctx.text(input?.command) };
  return { class: 'other' };
}

/**
 * @param {string} text JSONL content of one session (or sub-agent) file
 * @param {{ phase?: string, runDir?: string, internals?: string[], launchers?: string[], sessionId?: string }} [opts]
 */
export function normaliseClaudeCode(text, opts = {}) {
  const ctx = pathContext(opts);
  const records = parseJsonl(text);
  const byId = new Map();
  const events = [];
  let sessionId = opts.sessionId ?? null;
  let lastText = null;
  // A hand-off the harness refused (the tool result is an error, e.g. an
  // invalid target) started no child: it is kept as `blocked`.
  const handoffById = new Map();

  for (const r of records) {
    sessionId ??= r.sessionId ?? null;
    if (r.type === 'user' && Array.isArray(r.message?.content)) {
      for (const b of r.message.content) {
        if (b?.type === 'tool_result' && b.is_error === true && handoffById.has(b.tool_use_id))
          handoffById.get(b.tool_use_id).blocked = true;
      }
      continue;
    }
    if (r.type !== 'assistant' || !r.message) continue;
    const m = r.message;
    if (m.model === '<synthetic>') continue;
    const id = m.id ?? r.uuid;
    if (!byId.has(id)) byId.set(id, { ts: r.timestamp, model: m.model, usage: m.usage, sidechain: !!r.isSidechain });
    else if (m.usage) byId.get(id).usage = m.usage; // keep the latest copy of the usage block

    const blocks = Array.isArray(m.content) ? m.content : [];
    for (const b of blocks) {
      if (b.type === 'tool_use') {
        const ev = makeEvent({
          ts: r.timestamp,
          source: 'claude-code',
          provider: 'anthropic',
          model: m.model,
          phase: opts.phase ?? 'solo',
          kind: 'tool_call',
          tool: b.name,
          ...classifyTool(b.name, b.input, ctx),
        });
        if (ev.kind === 'handoff' && b.id) handoffById.set(b.id, ev);
        events.push(ev);
      } else if (b.type === 'text' && b.text?.trim()) {
        lastText = { ts: r.timestamp, model: m.model };
      }
    }
    if (blocks.some((b) => b.type === 'tool_use')) lastText = null;
  }
  if (lastText)
    events.push(
      makeEvent({
        ...lastText,
        source: 'claude-code',
        provider: 'anthropic',
        phase: opts.phase ?? 'solo',
        kind: 'final',
      }),
    );

  const session = hashId(sessionId);
  const usage = [...byId.values()]
    .filter((v) => v.usage)
    .map((v) => {
      const u = v.usage;
      return makeUsage({
        source: 'claude-code',
        session,
        ts: v.ts,
        provider: 'anthropic',
        model: v.model,
        phase: opts.phase ?? 'solo',
        uncached_input: u.input_tokens,
        cache_read: u.cache_read_input_tokens ?? null,
        cache_write: u.cache_creation_input_tokens ?? null,
        cache_write_1h: u.cache_creation?.ephemeral_1h_input_tokens ?? null,
        output: u.output_tokens,
        reasoning_output: u.output_tokens_details?.thinking_tokens ?? null,
      });
    });
  return { source: 'claude-code', session, usage, events };
}
