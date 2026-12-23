// T3 cell helpers: settled check over a planner/executor tree, final message, delegate arguments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cellState, checkCallerCwd, delegateArgs, lastAssistantText, withState } from '../lib/t3-cell.mjs';
import { loadArms } from '../lib/arms.mjs';

function world({ plannerRuns, executor }) {
  const root = mkdtempSync(join(tmpdir(), 'pe-t3cell-'));
  const file = join(root, 'state.sqlite');
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT, default_provider TEXT, created_at TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_subagents (subagent_id TEXT, thread_id TEXT, provider TEXT, child_thread_id TEXT, origin TEXT, status TEXT, started_at TEXT, completed_at TEXT);
    CREATE TABLE orchestration_v2_projection_runs (thread_id TEXT, ordinal INTEGER, status TEXT, requested_at TEXT, completed_at TEXT);
    CREATE TABLE orchestration_v2_projection_messages (thread_id TEXT, role TEXT, streaming INTEGER, created_at TEXT, updated_at TEXT, payload_json TEXT);
  `);
  db.prepare('INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?)').run(
    'planner',
    'claudeAgent',
    '2026-01-10T10:00:00Z',
    JSON.stringify({ modelSelection: { model: 'claude-opus-5-5' } }),
  );
  const run = db.prepare('INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, ?, ?, ?)');
  plannerRuns.forEach(([status, a, b], i) => run.run('planner', i + 1, status, a, b));
  if (executor) {
    db.prepare('INSERT INTO orchestration_v2_projection_subagents VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      'node:x',
      'planner',
      'claudeAgent',
      'executor',
      'app_owned',
      executor.status,
      executor.start,
      executor.end,
    );
    run.run('executor', 1, executor.status === 'running' ? 'running' : 'completed', executor.start, executor.end);
  }
  const msg = db.prepare('INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)');
  msg.run(
    'planner',
    'assistant',
    0,
    '2026-01-10T10:00:30Z',
    '2026-01-10T10:00:31Z',
    JSON.stringify({ text: 'handing off' }),
  );
  msg.run(
    'planner',
    'assistant',
    0,
    '2026-01-10T10:05:30Z',
    '2026-01-10T10:05:31Z',
    JSON.stringify({ text: 'reviewed: done' }),
  );
  msg.run(
    'planner',
    'assistant',
    1,
    '2026-01-10T10:06:00Z',
    '2026-01-10T10:06:00Z',
    JSON.stringify({ text: 'still streaming' }),
  );
  db.close();
  return { root, file };
}

test('t3 cell: planner ended its turn while the executor runs -> not settled', () => {
  const w = world({
    plannerRuns: [['completed', '2026-01-10T10:00:00Z', '2026-01-10T10:01:00Z']],
    executor: { status: 'running', start: '2026-01-10T10:00:50Z', end: null },
  });
  try {
    const s = withState(w.file, (db) => cellState(db, 'planner'));
    assert.equal(s.settled, false);
    assert.ok(s.problems.some((p) => /running/.test(p)));
  } finally {
    rmSync(w.root, { recursive: true, force: true });
  }
});

test('t3 cell: executor finished but the planner has not reviewed it yet -> not settled', () => {
  const w = world({
    plannerRuns: [['completed', '2026-01-10T10:00:00Z', '2026-01-10T10:01:00Z']],
    executor: { status: 'completed', start: '2026-01-10T10:00:50Z', end: '2026-01-10T10:04:00Z' },
  });
  try {
    const s = withState(w.file, (db) => cellState(db, 'planner'));
    assert.equal(s.settled, false);
    assert.ok(s.problems.some((p) => /not reviewed/.test(p)));
  } finally {
    rmSync(w.root, { recursive: true, force: true });
  }
});

test('t3 cell: planner reviewed after the executor -> settled; times span the tree; final = last finished planner message', () => {
  const w = world({
    plannerRuns: [
      ['completed', '2026-01-10T10:00:00Z', '2026-01-10T10:01:00Z'],
      ['completed', '2026-01-10T10:04:05Z', '2026-01-10T10:05:40Z'],
    ],
    executor: { status: 'completed', start: '2026-01-10T10:00:50Z', end: '2026-01-10T10:04:00Z' },
  });
  try {
    const { s, text } = withState(w.file, (db) => ({
      s: cellState(db, 'planner'),
      text: lastAssistantText(db, 'planner'),
    }));
    assert.equal(s.settled, true, s.problems.join('; '));
    assert.equal(s.started_at, '2026-01-10T10:00:00.000Z');
    assert.equal(s.ended_at, '2026-01-10T10:05:40.000Z');
    assert.equal(s.children, 1);
    assert.equal(text, 'reviewed: done');
  } finally {
    rmSync(w.root, { recursive: true, force: true });
  }
});

test('t3 cell: delegate arguments carry explicit options and the message unchanged', () => {
  const cfg = loadArms();
  for (const id of ['base-cc', 'skill-t3', 'ref-agy']) {
    const arm = cfg.arms.find((a) => a.id === id);
    const d = delegateArgs({ arm, cfg, message: 'MSG\n', title: 'wkey' });
    assert.deepEqual(Object.keys(d).sort(), ['isolation', 'mode', 'target', 'task', 'title']);
    assert.equal(d.isolation, 'shared');
    assert.equal(d.mode, 'async');
    assert.equal(d.task, 'MSG\n');
    assert.ok(d.target.options && typeof d.target.options === 'object', 'options always present');
    const model = arm.planner;
    assert.equal(d.target.model, model.id);
    assert.equal(d.target.providerInstanceId, model.t3Provider);
  }
  const root = mkdtempSync(join(tmpdir(), 'pe-cwd-'));
  try {
    assert.deepEqual(checkCallerCwd(root), { ok: true, problems: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
