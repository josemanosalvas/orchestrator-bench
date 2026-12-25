// Antigravity per-conversation transcript:
//   <antigravity data dir>/brain/<conversation id>/.system_generated/logs/transcript.jsonl
//
// - One record per step. MODEL steps that called the model carry `model`,
//   `input_tokens`, `cache_read_tokens`, `output_tokens`.
// - input_tokens excludes cache reads (they grow in step with the cache).
// - No cache-write counter and no reasoning-token counter.
// - In Orchestrator mode the planner and the worker write to the same
//   transcript with different model ids, so phase is assigned by model id.
//   Hand-offs are `exit_plan_mode` calls; there is no hand-back tool, so a
//   hand-back is inferred at each worker -> planner model switch.
import { makeEvent, execFlags, pathContext } from '../events.mjs';
import { hashId, makeUsage } from './schema.mjs';
import { parseJsonl } from '../util.mjs';

const READ = new Set(['read_file', 'view_file', 'list_dir', 'view_file_outline']);
const SEARCH = new Set(['grep_search', 'find_by_name', 'codebase_search']);
const EDIT = new Set([
  'edit_file',
  'write_file',
  'write_to_file',
  'replace_file_content',
  'multi_replace_file_content',
  'create_file',
  'delete_file',
]);

// Real transcripts store each argument as a JSON-encoded string literal
// (`"\"/abs/path\""`); decode those so paths and commands are seen as given.
function decodeArg(v) {
  if (typeof v !== 'string' || v.length < 2 || v[0] !== '"' || v.at(-1) !== '"') return v;
  try {
    const d = JSON.parse(v);
    return typeof d === 'string' ? d : v;
  } catch {
    return v;
  }
}

export function classifyTool(name, rawArgs, ctx) {
  const args =
    rawArgs && typeof rawArgs === 'object'
      ? Object.fromEntries(Object.entries(rawArgs).map(([k, v]) => [k, decodeArg(v)]))
      : rawArgs;
  if (name === 'exit_plan_mode' || /delegate_task$/.test(name)) return { kind: 'handoff', class: 'delegate' };
  if (name === 'request_plan_review') return { kind: 'handback', class: 'other' };
  if (READ.has(name)) return { class: 'read', ...ctx.file(args?.Path ?? args?.path) };
  if (SEARCH.has(name)) return { class: 'search', ...ctx.file(args?.Path ?? args?.SearchPath ?? args?.path) };
  if (EDIT.has(name)) return { class: 'edit', ...ctx.file(args?.Path ?? args?.TargetFile ?? args?.path, 'write') };
  if (name === 'run_command') return { class: 'exec', ...execFlags(args?.CommandLine), ...ctx.text(args?.CommandLine) };
  if (name === 'search_web' || name === 'read_url_content') return { class: 'web' };
  return { class: 'other' };
}

/** Orchestrator mode names the phase in the model id; any other model has the phase of its thread. */
function phaseOf(model, threadPhase) {
  if (/orchestrator/i.test(model)) return 'planner';
  if (/worker/i.test(model)) return 'executor';
  return threadPhase;
}

/**
 * @param {string} text JSONL content of one transcript.jsonl
 * @param {{ conversationId?: string, phase?: string, runDir?: string, internals?: string[], launchers?: string[] }} [opts]
 */
export function normaliseAntigravity(text, opts = {}) {
  const ctx = pathContext(opts);
  const session = hashId(opts.conversationId ?? null);
  const usage = [],
    events = [];
  let prevPhase = null,
    lastFinal = null;

  for (const r of parseJsonl(text)) {
    if (r.source !== 'MODEL' || !r.model) continue;
    const ts = r.created_at ? new Date(r.created_at).toISOString() : null;
    const phase = phaseOf(r.model, opts.phase ?? 'solo');
    if (prevPhase === 'executor' && phase === 'planner') {
      events.push(
        makeEvent({
          ts,
          source: 'antigravity',
          provider: 'google',
          model: r.model,
          phase,
          kind: 'handback',
          inferred: true,
        }),
      );
    }
    prevPhase = phase;
    if (r.input_tokens != null || r.output_tokens != null) {
      usage.push(
        makeUsage({
          source: 'antigravity',
          session,
          ts,
          provider: 'google',
          model: r.model,
          phase,
          uncached_input: r.input_tokens,
          cache_read: r.cache_read_tokens ?? null,
          cache_write: null,
          output: r.output_tokens,
          reasoning_output: null,
        }),
      );
    }
    const calls = Array.isArray(r.tool_calls) ? r.tool_calls : [];
    for (const c of calls) {
      const cls = classifyTool(c.name, c.args, ctx);
      events.push(
        makeEvent({
          ts,
          source: 'antigravity',
          provider: 'google',
          model: r.model,
          phase,
          kind: cls.kind ?? 'tool_call',
          tool: c.name,
          ...cls,
        }),
      );
    }
    if (calls.length === 0 && typeof r.content === 'string' && r.content.trim())
      lastFinal = { ts, model: r.model, phase };
    else if (calls.length) lastFinal = null;
  }
  if (lastFinal) events.push(makeEvent({ ...lastFinal, source: 'antigravity', provider: 'google', kind: 'final' }));
  return { source: 'antigravity', session, usage, events };
}
