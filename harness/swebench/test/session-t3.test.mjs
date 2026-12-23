import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  newState,
  nextAction,
  nextMessage,
  planTurn,
  readState,
  splitByTurns,
  treeRuns,
  turnWindow,
  writeState,
} from '../session-t3.mjs';

const script = {
  kind: 'session',
  turns: [
    { id: 't1', text: 'Add a.', check: 't1', probe: null },
    { id: 't2', text: 'Something vague.', check: null, probe: 'p2' },
    { id: 't3', text: 'Not that, this.', check: 't3', probe: null },
  ],
};
const at = (m, s = 0) => `2030-01-01T10:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.000Z`;
const run = (level, ordinal, req, done, trigger = 'message', status = 'completed') => ({
  level,
  ordinal,
  status,
  requested_at: req,
  completed_at: done,
  trigger,
});

// skill-t3, two user messages: each time the planner delegates, ends its run, and is woken to review.
const turn1 = [run(0, 1, at(0), at(1)), run(1, 1, at(0, 50), at(5)), run(0, 2, at(5, 1), at(6), 'wake')];
const turn2 = [run(0, 3, at(8), at(9)), run(1, 1, at(8, 30), at(12)), run(0, 4, at(12, 1), at(13), 'wake')];

test('turnWindow: from the first message-started root run after the previous end to the latest completion in the tree', () => {
  assert.deepEqual(turnWindow(turn1, null), {
    started_at: at(0),
    ended_at: at(6),
    root_runs: 2,
    wake_runs: 1,
    child_runs: 1,
  });
  const both = [...turn1, ...turn2];
  assert.deepEqual(turnWindow(both, at(6)), {
    started_at: at(8),
    ended_at: at(13),
    root_runs: 2,
    wake_runs: 1,
    child_runs: 1,
  });
  assert.equal(turnWindow(both, at(13)), null, 'nothing after the last turn');
  assert.equal(turnWindow([], null), null);
  // A wake-up after a turn recorded early belongs to that turn, not to a new one.
  assert.equal(turnWindow(turn1, at(5)), null);
  // base-cc: one root run per message, no children.
  assert.deepEqual(turnWindow([run(0, 1, at(0), at(3)), run(0, 2, at(4), at(7))], at(3)), {
    started_at: at(4),
    ended_at: at(7),
    root_runs: 1,
    wake_runs: 0,
    child_runs: 0,
  });
  // Unknown trigger counts as a message; a running run has no end yet.
  assert.deepEqual(turnWindow([run(0, 1, at(0), null, null, 'running')], null), {
    started_at: at(0),
    ended_at: null,
    root_runs: 1,
    wake_runs: 0,
    child_runs: 0,
  });
});

test('planTurn: adds a turn once, extends it after later activity, and is a no-op when repeated', () => {
  const state = newState({ runId: 'r', arm: 'skill-t3', task: 'instance_x__y-1', rep: 1, baseTree: 'base' });
  assert.equal(planTurn(state, []).op, 'none');
  // Turn 1 recorded early: the wake-up had not happened yet.
  const early = planTurn(state, turn1.slice(0, 2));
  assert.equal(early.op, 'add');
  assert.equal(early.window.ended_at, at(5));
  state.turns.push({ id: 't1', kind: 'script', script_index: 0, ...early.window, tree: 'x1' });
  assert.equal(planTurn(state, turn1.slice(0, 2)).op, 'none', 'same turn again');
  const grown = planTurn(state, turn1);
  assert.equal(grown.op, 'extend');
  assert.deepEqual(grown.window, { started_at: at(0), ended_at: at(6), root_runs: 2, wake_runs: 1, child_runs: 1 });
  Object.assign(state.turns[0], grown.window);
  assert.equal(planTurn(state, turn1).op, 'none');
  const next = planTurn(state, [...turn1, ...turn2]);
  assert.equal(next.op, 'add');
  assert.equal(next.window.started_at, at(8));
});

test('nextMessage and nextAction: the script in order, bare text, then collect', () => {
  const state = newState({ runId: 'r', arm: 'base-cc', task: 'instance_x__y-1', rep: 1, baseTree: 'base' });
  const seen = [];
  for (;;) {
    const m = nextMessage(state, script);
    if (!m) break;
    seen.push(m);
    state.turns.push({ id: m.id, kind: m.kind, script_index: m.script_index, tree: 'base' });
    const act = nextAction(state, script, 'thread-a');
    if (state.turns.length < script.turns.length)
      assert.deepEqual(act, { action: 'send', threadId: 'thread-a', message: script.turns[state.turns.length].text });
    else assert.deepEqual(act, { action: 'collect' });
  }
  assert.deepEqual(
    seen.map((m) => [m.id, m.script_index, m.text]),
    [
      ['t1', 0, 'Add a.'],
      ['t2', 1, 'Something vague.'],
      ['t3', 2, 'Not that, this.'],
    ],
  );
});

test('splitByTurns: rows go to the turn they fall in; rows without a time are counted', () => {
  const turns = [
    { started_at: at(0), ended_at: at(6) },
    { started_at: at(8), ended_at: at(13) },
  ];
  const rows = [
    { ts: at(0, 30), model: 'planner-model', phase: 'planner' },
    { ts: at(3), model: 'executor-model', phase: 'executor' },
    { ts: at(5, 30), model: 'planner-model', phase: 'planner' },
    { ts: at(9), model: 'planner-model', phase: 'planner' },
    { ts: at(11), model: 'executor-model', phase: 'executor' },
    { ts: null, model: 'planner-model', phase: 'planner' },
  ];
  const { per, unplaced } = splitByTurns(rows, turns);
  assert.deepEqual(
    per.map((x) => x.map((r) => r.ts)),
    [
      [at(0, 30), at(3), at(5, 30)],
      [at(9), at(11)],
    ],
  );
  assert.equal(unplaced, 1);
  assert.deepEqual(
    splitByTurns([{ ts: '2029-12-31T23:59:00.000Z' }], turns).per[0].length,
    1,
    'before the first turn: the first turn',
  );
  assert.equal(splitByTurns(rows, []).unplaced, rows.length);
});

test('treeRuns: root and child runs with what started each', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE orchestration_v2_projection_runs (run_id TEXT PRIMARY KEY, thread_id TEXT, ordinal INTEGER, status TEXT, requested_at TEXT, completed_at TEXT, payload_json TEXT);
           CREATE TABLE orchestration_v2_projection_messages (message_id TEXT PRIMARY KEY, payload_json TEXT);
           CREATE TABLE orchestration_v2_projection_subagents (subagent_id TEXT PRIMARY KEY, thread_id TEXT, provider TEXT, child_thread_id TEXT, origin TEXT, status TEXT, started_at TEXT, completed_at TEXT);`);
  const addRun = (id, thread, ordinal, req, done, msg) =>
    db
      .prepare('INSERT INTO orchestration_v2_projection_runs VALUES (?,?,?,?,?,?,?)')
      .run(id, thread, ordinal, 'completed', req, done, JSON.stringify({ userMessageId: msg }));
  const addMsg = (id, p) =>
    db.prepare('INSERT INTO orchestration_v2_projection_messages VALUES (?,?)').run(id, JSON.stringify(p));
  addMsg('m1', { creationSource: 'mcp' });
  addMsg('m2', { creationSource: 'server', delegatedCompletion: { generation: 1 } });
  addMsg('m3', { creationSource: 'mcp' });
  addRun('r1', 'root', 1, at(0), at(1), 'm1');
  addRun('r2', 'root', 2, at(5), at(6), 'm2');
  addRun('r3', 'root', 3, at(8), at(9), 'm3');
  addRun('r4', 'root', 4, at(10), at(11), 'missing');
  addRun('c1', 'child', 1, at(0, 50), at(5), 'mc');
  db.prepare('INSERT INTO orchestration_v2_projection_subagents VALUES (?,?,?,?,?,?,?,?)').run(
    's1',
    'root',
    'p',
    'child',
    'app_owned',
    'completed',
    at(0, 50),
    at(5),
  );
  const runs = treeRuns(db, 'root');
  db.close();
  assert.deepEqual(
    runs.map((r) => [r.level, r.ordinal, r.trigger]),
    [
      [0, 1, 'message'],
      [0, 2, 'wake'],
      [0, 3, 'message'],
      [0, 4, null],
      [1, 1, null],
    ],
  );
  assert.equal(turnWindow(runs, null).ended_at, at(11));
});

test('state file: round trip, refuses another schema', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sess-t3-'));
  try {
    const file = join(dir, 'state.json');
    assert.equal(readState(file), null);
    const s = newState({ runId: 'r', arm: 'skill-t3', task: 'instance_x__y-1', rep: 2, baseTree: 'base' });
    writeState(file, s);
    assert.deepEqual(readState(file), s);
    writeState(file, { ...s, schema: 'other' });
    assert.throws(() => readState(file), /unknown schema/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sbp-session-t3.mjs: prints its usage and exits 64 without a subcommand', () => {
  const home = mkdtempSync(join(tmpdir(), 'sess-t3-home-'));
  try {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('../sbp-session-t3.mjs', import.meta.url))], {
      encoding: 'utf8',
      env: { ...process.env, PLAN_EXECUTE_EVALS_HOME: home },
    });
    assert.equal(r.status, 64);
    assert.match(r.stderr, /^usage: /m);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
