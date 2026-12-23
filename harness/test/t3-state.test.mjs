import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openState, threadTree } from '../lib/telemetry/t3-state.mjs';
import { collectThread, coverageRow } from '../lib/telemetry/collect.mjs';

const samples = new URL('./samples/', import.meta.url).pathname;

function fakeWorld() {
  const root = mkdtempSync(join(tmpdir(), 'pe-t3-'));
  const dbFile = join(root, 'state.sqlite');
  const db = new DatabaseSync(dbFile);
  db.exec(`
    CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT, default_provider TEXT, created_at TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_subagents (subagent_id TEXT, thread_id TEXT, provider TEXT, child_thread_id TEXT, origin TEXT, status TEXT, started_at TEXT, completed_at TEXT);
    CREATE TABLE orchestration_v2_projection_provider_threads (thread_id TEXT, provider TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_provider_sessions (thread_id TEXT, model TEXT, updated_at TEXT);
  `);
  const thread = db.prepare('INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?)');
  const sub = db.prepare('INSERT INTO orchestration_v2_projection_subagents VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const pt = db.prepare('INSERT INTO orchestration_v2_projection_provider_threads VALUES (?, ?, ?)');
  const ps = db.prepare('INSERT INTO orchestration_v2_projection_provider_sessions VALUES (?, ?, ?)');
  thread.run(
    'parent',
    'claudeAgent',
    '2026-01-10T09:00:00Z',
    JSON.stringify({ modelSelection: { model: 'claude-opus-5-5' } }),
  );
  pt.run(
    'parent',
    'claudeAgent',
    JSON.stringify({ driver: 'claudeAgent', nativeThreadRef: { nativeId: 'sess-cc-1' } }),
  );
  const kids = [
    ['child-cc', 'claudeAgent', 'sess-cc-1'],
    ['child-cx', 'codex', 'thread-codex-1'],
    ['child-ag', 'antigravity', 'conv-1'],
  ];
  kids.forEach(([id, provider, native], i) => {
    sub.run(
      `node:delegated-task:command%3Amcp%3A0000aaaa-1111-2222-3333-444455556666%3Adelegate-task%3A${i}`,
      'parent',
      provider,
      id,
      'app_owned',
      'completed',
      `2026-01-10T10:0${i}:00Z`,
      null,
    );
    // Two provider-thread rows for the same native id, as T3 keeps a pending one.
    pt.run(id, provider, JSON.stringify({ driver: provider, nativeThreadRef: { nativeId: native } }));
    pt.run(id, provider, JSON.stringify({ driver: provider, nativeThreadRef: { nativeId: native } }));
    ps.run(id, provider === 'codex' ? 'gpt-6-astra' : '', '2026-01-10T10:00:00Z');
  });
  db.close();

  const claude = join(root, 'claude', 'projects', '-work-run1');
  mkdirSync(claude, { recursive: true });
  copyFileSync(join(samples, 'claude-code.jsonl'), join(claude, 'sess-cc-1.jsonl'));
  const codex = join(root, 'codex', 'sessions', '2026', '01', '10');
  mkdirSync(codex, { recursive: true });
  copyFileSync(join(samples, 'codex-rollout.jsonl'), join(codex, 'rollout-2026-01-10T11-00-00-thread-codex-1.jsonl'));
  const ag = join(root, 'agy', 'brain', 'conv-1', '.system_generated', 'logs');
  mkdirSync(ag, { recursive: true });
  copyFileSync(join(samples, 'antigravity-transcript.jsonl'), join(ag, 'transcript.jsonl'));
  return {
    root,
    roots: {
      claudeProjects: join(root, 'claude', 'projects'),
      codexHome: join(root, 'codex'),
      antigravity: [join(root, 'agy')],
      t3State: dbFile,
    },
  };
}

test('t3 state: thread -> children -> native session ids (deduped), opened read-only', () => {
  const w = fakeWorld();
  try {
    const db = openState(w.roots.t3State);
    assert.throws(() => db.exec('CREATE TABLE x (y)'), /readonly/);
    const tree = threadTree(db, 'parent');
    db.close();
    assert.equal(tree.children.length, 3);
    assert.deepEqual(
      tree.children.map((c) => [c.link.provider, c.sessions.map((s) => s.nativeId)]),
      [
        ['claudeAgent', ['sess-cc-1']],
        ['codex', ['thread-codex-1']],
        ['antigravity', ['conv-1']],
      ],
    );
    assert.equal(tree.children[0].link.command, '0000aaaa-1111-2222-3333-444455556666');
  } finally {
    rmSync(w.root, { recursive: true, force: true });
  }
});

test('coverage: every source found, counters reported per source', () => {
  const w = fakeWorld();
  try {
    const { nodes } = collectThread({ threadId: 'parent', roots: w.roots });
    const rows = nodes.map(coverageRow);
    assert.equal(rows.length, 4);
    assert.ok(rows.every((r) => r.log_found === r.native_sessions && r.model_calls > 0));
    const byProvider = Object.fromEntries(rows.slice(1).map((r) => [r.provider, r]));
    assert.equal(byProvider.claudeAgent.counters.cache_write, true);
    assert.equal(byProvider.codex.counters.reasoning_output, true);
    assert.equal(byProvider.codex.model_in_t3, 'gpt-6-astra');
    assert.deepEqual(byProvider.codex.models_in_log, ['gpt-6.2-sol']);
    assert.equal(byProvider.antigravity.counters.cache_write, false);
    assert.equal(byProvider.antigravity.counters.reasoning_output, false);
    assert.deepEqual(byProvider.antigravity.phases_in_log.sort(), ['executor', 'planner']);
  } finally {
    rmSync(w.root, { recursive: true, force: true });
  }
});
