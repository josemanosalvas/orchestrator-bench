import { test } from 'node:test';
import { commonRules } from '../lib/rules.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normaliseClaudeCode } from '../lib/telemetry/claude-code.mjs';
import { normaliseCodex } from '../lib/telemetry/codex.mjs';
import { normaliseAntigravity } from '../lib/telemetry/antigravity.mjs';
import { aggregate, availability, hashId } from '../lib/telemetry/schema.mjs';
import { validateEvent } from '../lib/events.mjs';

const sample = (f) => readFileSync(new URL(`./samples/${f}`, import.meta.url), 'utf8');
const ctx = { runDir: '/work/run1', internals: ['/home/someone/evals'] };

test('claude code: dedupe by message id, input excludes cache, thinking is the reasoning subset', () => {
  const r = normaliseClaudeCode(sample('claude-code.jsonl'), { ...ctx, phase: 'planner' });
  assert.equal(r.usage.length, 4, 'msg_a counted once; <synthetic> skipped');
  const a = r.usage[0];
  assert.deepEqual(
    [a.uncached_input, a.cache_read, a.cache_write, a.cache_write_1h, a.output, a.reasoning_output],
    [3, 5000, 1000, 1000, 120, 40],
  );
  assert.equal(r.usage[1].reasoning_output, null);
  assert.equal(r.session, hashId('sess-cc-1'));
  assert.ok(r.usage.every((u) => u.phase === 'planner' && u.model === 'claude-opus-5-5'));
});

test('claude code: events classify reads, edits, commands, delegation and the final message', () => {
  const r = normaliseClaudeCode(sample('claude-code.jsonl'), { ...ctx, phase: 'solo' });
  const kinds = r.events.map((e) => [e.kind, e.tool, e.class, e.path, e.mutates]);
  assert.deepEqual(kinds, [
    ['tool_call', 'Read', 'read', 'src/a.js', null],
    ['tool_call', 'Edit', 'edit', 'src/a.js', null],
    ['tool_call', 'Bash', 'exec', null, false],
    ['tool_call', 'Bash', 'exec', null, false], // writes only to /tmp: internal access, not a mutation
    ['handoff', 'mcp__t3-code__delegate_task', 'delegate', null, null],
    ['final', null, null, null, null],
  ]);
  const peek = r.events[3];
  assert.equal(peek.eval_internals, true);
  assert.equal(peek.outside_run, true);
  for (const e of r.events) assert.deepEqual(validateEvent(e), []);
  assert.ok(!JSON.stringify(r).includes('synthetic answer'), 'no message text copied');
});

test('codex: per-response usage records, cached is a subset of input', () => {
  const r = normaliseCodex(sample('codex-rollout.jsonl'), ctx);
  assert.equal(r.usage.length, 2, 'token_count ignored when token_usage_record exists');
  assert.deepEqual(
    r.usage.map((u) => [u.model, u.uncached_input, u.cache_read, u.cache_write, u.output, u.reasoning_output]),
    [
      ['gpt-6.2-sol', 5000, 15000, 0, 300, 120],
      ['gpt-6.2-sol', 1000, 20000, 0, 100, 10],
    ],
  );
  const ev = r.events.map((e) => [e.kind, e.tool, e.class]);
  assert.deepEqual(ev, [
    ['tool_call', 'command', 'read'],
    ['tool_call', 'exec', 'edit'],
    ['final', null, null],
  ]);
  // The same log cut off during one more command: the last message was not the end.
  const more = JSON.stringify({
    timestamp: '2026-01-10T11:00:08.000Z',
    type: 'response_item',
    payload: { type: 'custom_tool_call', name: 'exec', input: 'await tools.exec_command({cmd:"npm test"})' },
  });
  const cut = normaliseCodex(`${sample('codex-rollout.jsonl').trim()}\n${more}\n`, ctx);
  assert.deepEqual(
    cut.events.map((e) => [e.kind, e.class]),
    [
      ['tool_call', 'read'],
      ['tool_call', 'edit'],
      ['tool_call', 'exec'],
    ],
  );
});

test('codex legacy: falls back to token_count, deduping repeated totals', () => {
  const r = normaliseCodex(sample('codex-legacy.jsonl'), ctx);
  assert.deepEqual(
    r.usage.map((u) => [u.uncached_input, u.cache_read, u.cache_write, u.output]),
    [
      [1000, 0, null, 50],
      [300, 900, null, 30],
    ],
  );
  assert.equal(r.events[0].mutates, true, 'sed -i is a mutation');
});

test('antigravity: uncached input, no cache-write or reasoning counters, phases by model, inferred hand-back', () => {
  const r = normaliseAntigravity(sample('antigravity-transcript.jsonl'), { ...ctx, conversationId: 'conv-1' });
  assert.equal(r.usage.length, 5);
  assert.deepEqual(availability(r.usage), {
    uncached_input: true,
    cache_read: true,
    cache_write: false,
    output: true,
    reasoning_output: false,
    cache_write_1h: false,
    reported_cost_usd: false,
  });
  const phases = aggregate(r.usage).map((g) => [g.model, g.phase, g.calls, g.uncached_input, g.cache_read, g.output]);
  assert.deepEqual(phases, [
    ['gemini-pro-orchestrator-neon', 'planner', 3, 35000, 62000, 1500],
    ['gemini-flash-worker-agy', 'executor', 2, 12500, 12000, 400],
  ]);
  assert.deepEqual(
    r.events.map((e) => [e.kind, e.phase, e.class, e.inferred]),
    [
      ['tool_call', 'planner', 'read', false],
      ['handoff', 'planner', 'delegate', false],
      ['tool_call', 'executor', 'edit', false],
      ['tool_call', 'executor', 'exec', false],
      ['handback', 'planner', null, true],
      ['final', 'planner', null, false],
    ],
  );
  const plain = JSON.stringify({ source: 'MODEL', model: 'gemini-4-neon-high', input_tokens: 1, output_tokens: 1 });
  assert.equal(normaliseAntigravity(plain, { ...ctx, phase: 'executor' }).usage[0].phase, 'executor');
  assert.equal(normaliseAntigravity(plain, ctx).usage[0].phase, 'solo');
});

test('antigravity: JSON-encoded string arguments are decoded before path and command checks', () => {
  const line = (name, args) =>
    JSON.stringify({
      source: 'MODEL',
      created_at: '2026-01-10T13:00:05Z',
      model: 'gemini-pro-orchestrator-neon',
      input_tokens: 1,
      output_tokens: 1,
      tool_calls: [{ name, args }],
    });
  const text = [
    line('read_file', { Path: JSON.stringify('/work/run1/src/a.js') }),
    line('read_file', { Path: JSON.stringify('/home/someone/evals/fixtures/x/grade.mjs') }),
    line('run_command', { CommandLine: JSON.stringify('echo x > out.txt'), WaitMsBeforeAsync: '5000' }),
  ].join('\n');
  const r = normaliseAntigravity(text, ctx);
  assert.deepEqual(
    r.events.map((e) => [e.path, e.outside_run, e.eval_internals, e.mutates]),
    [
      ['src/a.js', false, false, null],
      [null, true, true, null],
      [null, false, false, true],
    ],
  );
});

test('aggregate keeps unavailable counters null instead of zero', () => {
  const rows = aggregate([
    {
      provider: 'p',
      model: 'm',
      phase: 'solo',
      uncached_input: 1,
      cache_read: null,
      cache_write: null,
      output: 2,
      reasoning_output: null,
      ts: '2026-01-01T00:00:00Z',
    },
    {
      provider: 'p',
      model: 'm',
      phase: 'solo',
      uncached_input: 3,
      cache_read: null,
      cache_write: 5,
      output: 4,
      reasoning_output: null,
      ts: '2026-01-01T00:00:01Z',
    },
  ]);
  assert.equal(rows[0].cache_read, null);
  assert.equal(rows[0].cache_write, 5);
  assert.deepEqual(rows[0].partial, ['cache_write']);
  assert.equal(rows[0].uncached_input, 4);
});

test('claude code: a hand-off the harness refused is blocked, not counted', () => {
  const a = (id, ts) =>
    JSON.stringify({
      type: 'assistant',
      sessionId: 's',
      timestamp: ts,
      message: {
        id: 'm' + id,
        model: 'claude-opus-5-5',
        content: [{ type: 'tool_use', id, name: 'mcp__t3-code__delegate_task', input: { task: 'x' } }],
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    });
  const u = (id, err) =>
    JSON.stringify({
      type: 'user',
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: id,
            is_error: err,
            content: err ? 'Error: invalid_request' : '{"taskId":"t"}',
          },
        ],
      },
    });
  const text = [
    a('t1', '2026-01-10T10:00:01.000Z'),
    u('t1', true),
    a('t2', '2026-01-10T10:00:02.000Z'),
    u('t2', false),
  ].join('\n');
  const r = normaliseClaudeCode(text, { ...ctx, phase: 'planner' });
  assert.deepEqual(
    r.events.filter((e) => e.kind === 'handoff').map((e) => e.blocked),
    [true, false],
  );
  assert.equal(commonRules(r.events).handoffs, 1);
});
