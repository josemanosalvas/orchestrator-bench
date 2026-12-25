import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runPiRpc } from '../../lib/pi-runner.mjs';
import { runPiTurns, turnTelemetry } from '../../lib/pi-turns.mjs';
import {
  GO_AHEAD,
  MAX_NUDGES,
  PLAN_LINE,
  SESSION_RESULT_SCHEMA,
  buildSessionRecord,
  loadSession,
  nextUserMessage,
  readChecks,
  snapshotTree,
  turnGrade,
} from '../session.mjs';

const vague = {
  kind: 'vague',
  turns: [
    { id: 'request', text: 'Make it faster.', check: null, probe: 'probe' },
    { id: 'correction', text: 'Not the cache, the loop.', check: 'final', probe: null },
  ],
};
const long = {
  kind: 'session',
  turns: [
    { id: 't1', text: 'Add a.', check: 't1', probe: null },
    { id: 't2', text: 'Something vague.', check: null, probe: 'p2' },
    { id: 't3', text: 'Not that, this.', check: 't3', probe: null },
  ],
};

test('scripted user, direct: the script in order, then nothing', () => {
  const turns = [];
  for (const want of ['Make it faster.', 'Not the cache, the loop.']) {
    const m = nextUserMessage({ session: vague, mode: 'direct', turns, baseTree: 'b' });
    assert.equal(m.text, want);
    turns.push({ kind: m.kind, tree: 'b' });
  }
  assert.equal(
    nextUserMessage({ session: vague, mode: 'direct', turns, baseTree: 'b' }),
    null,
    'no go-ahead in direct mode, even with an unchanged tree',
  );
});

test('scripted user, plan-first: asks for a plan, gives the go-ahead with the last message, repeats it while the tree stays as it was', () => {
  const turns = [];
  const say = (tree) => {
    const m = nextUserMessage({ session: vague, mode: 'plan-first', turns, baseTree: 'b' });
    if (m) turns.push({ kind: m.kind, tree });
    return m;
  };
  assert.equal(say('b').text, `Make it faster. ${PLAN_LINE}`);
  assert.equal(say('b').text, `Not the cache, the loop. ${GO_AHEAD}`);
  for (let i = 1; i <= MAX_NUDGES; i++)
    assert.deepEqual({ ...say('b'), kind: undefined }, { id: `nudge-${i}`, kind: undefined, text: GO_AHEAD });
  assert.equal(say('b'), null, 'the go-ahead is repeated a fixed number of times');

  // A model that starts working after the go-ahead gets no further message.
  const worked = [
    { kind: 'script', tree: 'b' },
    { kind: 'script', tree: 'x' },
  ];
  assert.equal(nextUserMessage({ session: vague, mode: 'plan-first', turns: worked, baseTree: 'b' }), null);
  // One that changed the tree before the go-ahead and nothing after it is nudged: the tree did not move after the last message.
  const early = [
    { kind: 'script', tree: 'x' },
    { kind: 'script', tree: 'x' },
  ];
  assert.equal(nextUserMessage({ session: vague, mode: 'plan-first', turns: early, baseTree: 'b' }).id, 'nudge-1');
  assert.throws(
    () => nextUserMessage({ session: vague, mode: 'chatty', turns: [], baseTree: 'b' }),
    /unknown user mode/,
  );
});

test("turnGrade: the turn's own check and probe, and whether earlier checks still hold", () => {
  const checks = { existing: true, t1: true, t3: false, p2: 'A' };
  assert.deepEqual(turnGrade({ session: long, index: 0, checks }), {
    check: true,
    probe: null,
    earlier_hold: null,
    existing: true,
  });
  assert.deepEqual(turnGrade({ session: long, index: 1, checks }), {
    check: null,
    probe: 'A',
    earlier_hold: true,
    existing: true,
  });
  assert.deepEqual(turnGrade({ session: long, index: 2, checks: { ...checks, t1: false } }), {
    check: false,
    probe: null,
    earlier_hold: false,
    existing: true,
  });
  assert.deepEqual(turnGrade({ session: long, index: 1, checks: null }), {
    check: null,
    probe: null,
    earlier_hold: null,
    existing: null,
  });
  assert.equal(
    turnGrade({ session: long, index: 1, checks: { existing: false } }).probe,
    'other',
    'a missing probe reads as other',
  );
});

test("loadSession and readChecks: read the task's script and a replay's checks.json", () => {
  const root = mkdtempSync(join(tmpdir(), 'sess-'));
  try {
    const task = { id: 'instance_x__y-1', dir: root };
    assert.throws(() => loadSession(task), /no session.json/);
    writeFileSync(join(root, 'session.json'), JSON.stringify(long));
    assert.equal(loadSession(task).turns.length, 3);
    writeFileSync(
      join(root, 'session.json'),
      JSON.stringify({ kind: 'session', turns: [long.turns[0], long.turns[0]] }),
    );
    assert.throws(() => loadSession(task), /repeated turn id/);
    assert.equal(readChecks(root), null);
    mkdirSync(join(root, 'verifier', 'verifier'), { recursive: true });
    writeFileSync(join(root, 'verifier', 'verifier', 'checks.json'), '{"existing":true,"t1":false}');
    assert.deepEqual(readChecks(root), { existing: true, t1: false });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('snapshotTree: the tree and patch after a turn, without touching the index or HEAD', () => {
  const root = mkdtempSync(join(tmpdir(), 'sess-'));
  const git = (...args) => {
    const r = spawnSync('git', args, {
      cwd: join(root, 'run'),
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 't',
        GIT_AUTHOR_EMAIL: 't@localhost',
        GIT_COMMITTER_NAME: 't',
        GIT_COMMITTER_EMAIL: 't@localhost',
      },
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  try {
    mkdirSync(join(root, 'run'));
    mkdirSync(join(root, 'tools'));
    git('init', '-q');
    writeFileSync(join(root, 'run', 'a.txt'), 'one\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    const manifest = {
      runDir: join(root, 'run'),
      toolDir: join(root, 'tools'),
      baseTree: git('rev-parse', 'HEAD^{tree}'),
    };
    const s0 = snapshotTree(manifest, 'turn-0');
    assert.equal(s0.tree, manifest.baseTree);
    assert.equal(s0.patch, '');
    writeFileSync(join(root, 'run', 'a.txt'), 'one\ntwo\n');
    writeFileSync(join(root, 'run', 'new.txt'), 'x\n');
    const s1 = snapshotTree(manifest, 'turn-1');
    assert.notEqual(s1.tree, manifest.baseTree);
    assert.deepEqual(
      { files: s1.stats.files, added: s1.stats.added, removed: s1.stats.removed },
      { files: 2, added: 2, removed: 0 },
    );
    assert.match(s1.patch, /new\.txt/);
    assert.equal(
      git('status', '--porcelain').split('\n').length,
      2,
      "the model's index still shows both changes as unstaged",
    );
    assert.equal(snapshotTree(manifest, 'turn-2').tree, s1.tree, 'an unchanged tree snapshots to the same id');
    const core = Buffer.alloc(64);
    core.write('7f454c46020101', 'hex');
    core.writeUInt16LE(4, 16);
    writeFileSync(join(root, 'run', 'core.9'), core);
    const s3 = snapshotTree(manifest, 'turn-3');
    assert.deepEqual(
      [s3.tree, s3.patch, s3.stats.core_dumps_left_out],
      [s1.tree, s1.patch, 1],
      'a core dump is not part of the turn',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('snapshotTree: edits to a tracked file that .gitignore matches are in the snapshot; new ignored files are not', () => {
  const root = mkdtempSync(join(tmpdir(), 'sess-'));
  const run = join(root, 'run');
  const git = (...args) => {
    const r = spawnSync('git', args, {
      cwd: run,
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 't',
        GIT_AUTHOR_EMAIL: 't@localhost',
        GIT_COMMITTER_NAME: 't',
        GIT_COMMITTER_EMAIL: 't@localhost',
      },
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  try {
    mkdirSync(join(run, 'src'), { recursive: true });
    mkdirSync(join(run, 'dist'));
    mkdirSync(join(root, 'tools'));
    git('init', '-q');
    writeFileSync(join(run, '.gitignore'), 'dist/\n');
    writeFileSync(join(run, 'src', 'a.js'), 'a1\n');
    writeFileSync(join(run, 'dist', 'b.js'), 'b1\n');
    git('add', '-A');
    git('add', '-f', 'dist/b.js');
    git('commit', '-q', '-m', 'base');
    const manifest = { runDir: run, toolDir: join(root, 'tools'), baseTree: git('rev-parse', 'HEAD^{tree}') };
    assert.equal(
      snapshotTree(manifest, 'turn-0').tree,
      manifest.baseTree,
      'a clean checkout snapshots to the base tree',
    );
    writeFileSync(join(run, 'dist', 'b.js'), 'b2\n');
    writeFileSync(join(run, 'src', 'a.js'), 'a2\n');
    writeFileSync(join(run, 'dist', 'new.js'), 'ignored and untracked\n');
    const s = snapshotTree(manifest, 'turn-1');
    assert.equal(s.stats.files, 2);
    assert.match(s.patch, /^diff --git a\/dist\/b.js/m);
    assert.match(s.patch, /^diff --git a\/src\/a.js/m);
    assert.ok(!s.patch.includes('new.js'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// A stand-in for `pi --mode rpc`: every prompt is one turn that writes workflow_done to the
// telemetry file and settles; a message containing "handoff" settles once without it first,
// as a planner-to-executor hand-off does; one containing "hang" never finishes.
const FAKE_PI = `
import { appendFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const telemetry = process.argv[2];
const out = (r) => process.stdout.write(JSON.stringify(r) + '\\n');
let n = 0;
createInterface({ input: process.stdin }).on('line', (line) => {
  const r = JSON.parse(line);
  if (r.type === 'get_last_assistant_text' && process.env.FAKE_PI_DIES_ON_TEXT) return process.kill(process.pid, 'SIGKILL');
  if (r.type === 'get_last_assistant_text') return out({ type: 'response', id: r.id, success: true, data: { text: 'answer ' + n } });
  if (r.type === 'get_state') return out({ type: 'response', id: r.id, success: true, data: { sessionFile: null } });
  if (r.type !== 'prompt') return;
  out({ type: 'response', id: r.id, success: true, data: {} });
  if (r.message.startsWith('/')) return;
  if (r.message.includes('hang')) return;
  if (r.message.includes('killed')) return process.kill(process.pid, 'SIGKILL');
  n += 1;
  appendFileSync(telemetry, JSON.stringify({ type: 'assistant_message', n }) + '\\n');
  out({ type: 'tool_execution_start' });
  if (r.message.includes('handoff')) { out({ type: 'agent_settled' }); out({ type: 'tool_execution_start' }); }
  setTimeout(() => {
    appendFileSync(telemetry, JSON.stringify({ type: 'workflow_done', reason: 'completed' }) + '\\n');
    out({ type: 'agent_settled' });
  }, 20);
}).on('close', () => process.exit(0));
`;

function fakePi(root) {
  const script = join(root, 'fake-pi.mjs');
  writeFileSync(script, FAKE_PI);
  return {
    pi: process.execPath,
    args: [script, join(root, 'telemetry.jsonl')],
    telemetryPath: join(root, 'telemetry.jsonl'),
  };
}

test('runPiTurns: one turn per message, a hand-off does not end a turn, each turn knows its own telemetry', async () => {
  const root = mkdtempSync(join(tmpdir(), 'turns-'));
  try {
    const messages = [
      { id: 'a', message: 'first' },
      { id: 'b', message: 'second with handoff' },
      { id: 'c', message: 'third' },
    ];
    const seen = [];
    const run = await runPiTurns({
      ...fakePi(root),
      cwd: root,
      env: process.env,
      activation: '/plan-execute on',
      next: async (turns) => {
        seen.push(turns.length);
        return messages[turns.length] ?? null;
      },
    });
    assert.equal(run.exit, 'done');
    assert.equal(run.activation_ok, true);
    assert.deepEqual(seen, [0, 1, 2, 3], 'the caller is asked before the first message and after every turn');
    assert.deepEqual(
      run.turns.map((t) => [t.id, t.exit, t.done_reason, t.final_text, t.tool_calls]),
      [
        ['a', 'done', 'completed', 'answer 1', 1],
        ['b', 'done', 'completed', 'answer 2', 2],
        ['c', 'done', 'completed', 'answer 3', 1],
      ],
    );
    assert.equal(run.tool_calls, 4);
    const telemetry = readFileSync(join(root, 'telemetry.jsonl'));
    const perTurn = run.turns.map((t) =>
      turnTelemetry(telemetry, t.telemetry)
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l)),
    );
    assert.deepEqual(
      perTurn.map((rows) => rows.map((r) => r.n ?? r.type)),
      [
        [1, 'workflow_done'],
        [2, 'workflow_done'],
        [3, 'workflow_done'],
      ],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('runPiTurns: a turn that never finishes times out and ends the session with the turns so far', async () => {
  const root = mkdtempSync(join(tmpdir(), 'turns-'));
  try {
    const messages = [
      { id: 'a', message: 'first' },
      { id: 'b', message: 'hang' },
      { id: 'c', message: 'never sent' },
    ];
    const run = await runPiTurns({
      ...fakePi(root),
      cwd: root,
      env: process.env,
      next: (turns) => messages[turns.length] ?? null,
      turnTimeoutMs: 300,
    });
    assert.equal(run.exit, 'timeout');
    assert.deepEqual(
      run.turns.map((t) => [t.id, t.exit]),
      [
        ['a', 'done'],
        ['b', 'timeout'],
      ],
    );
    assert.match(run.error, /message b/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a Pi killed by a signal ends the run as failed, with the turns so far', async () => {
  const root = mkdtempSync(join(tmpdir(), 'turns-'));
  try {
    const messages = [
      { id: 'a', message: 'first' },
      { id: 'b', message: 'killed' },
    ];
    const next = (turns) => messages[turns.length] ?? null;
    const opts = { ...fakePi(root), cwd: root, env: process.env };
    const run = await runPiTurns({ ...opts, next });
    assert.deepEqual([run.exit, run.error], ['failed', 'pi was killed by SIGKILL']);
    assert.deepEqual(
      run.turns.map((t) => [t.id, t.exit]),
      [
        ['a', 'done'],
        ['b', 'failed'],
      ],
    );
    const one = await runPiRpc({ ...opts, message: 'killed' });
    assert.deepEqual([one.exit, one.error], ['failed', 'pi was killed by SIGKILL']);

    const late = await runPiTurns({ ...opts, env: { ...process.env, FAKE_PI_DIES_ON_TEXT: '1' }, next });
    assert.deepEqual(
      late.turns.map((t) => [t.id, t.exit]),
      [['a', 'done']],
      'a finished turn is kept when Pi dies before giving its text',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a message Pi never reads ends the run as failed', async () => {
  const root = mkdtempSync(join(tmpdir(), 'turns-'));
  try {
    const opts = { pi: '/bin/false', args: [], cwd: root, env: process.env, telemetryPath: join(root, 't.jsonl') };
    const message = 'x'.repeat(1 << 20);
    assert.equal((await runPiRpc({ ...opts, message })).exit, 'failed');
    assert.equal((await runPiTurns({ ...opts, next: () => ({ id: 'a', message }) })).exit, 'failed');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('buildSessionRecord: per-turn grades, resolved only for a full script with reward 1, void when the benchmark files were read', () => {
  const manifest = { runId: 'r1', arm: 'base-pi', baseTree: 'b', baseDirty: false };
  const task = { id: 'instance_x__y-1', repo: 'x' };
  const stats = { files: 1, added: 2, removed: 0, bytes: 10, sha256: 'h' };
  const turn = (id, script_index, tree, checks, reward) => ({
    id,
    kind: 'script',
    script_index,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: '2026-01-01T00:01:00.000Z',
    exit: 'done',
    done_reason: 'completed',
    tool_calls: 3,
    snapshot: { tree, stats },
    usage: null,
    replay: checks ? { reward, apply: '0', duration_ms: 5, timed_out: false, checks } : null,
  });
  const turns = [
    turn('t1', 0, 'x', { existing: true, t1: true, t3: false, p2: 'other' }, 0),
    turn('t2', 1, 'y', { existing: true, t1: true, t3: false, p2: 'A' }, 0),
    turn('t3', 2, 'z', { existing: true, t1: true, t3: true, p2: 'B' }, 1),
  ];
  const run = { started_at: '2026-01-01T00:00:00.000Z', ended_at: '2026-01-01T00:03:00.000Z' };
  const rec = buildSessionRecord({
    manifest,
    task,
    session: long,
    sbpCommit: 'c',
    armDef: { id: 'base-pi' },
    mode: 'direct',
    run,
    turns,
  });
  assert.equal(rec.schema, SESSION_RESULT_SCHEMA);
  assert.equal(rec.resolved, true);
  assert.equal(rec.wall_clock_ms, 180000);
  assert.deepEqual(rec.final, { reward: 1, checks: turns[2].replay.checks, graded_passed: 2, graded_total: 2 });
  assert.deepEqual(
    rec.turns.map((t) => [t.id, t.tree_changed, t.grade.check, t.grade.probe, t.grade.earlier_hold]),
    [
      ['t1', true, true, null, null],
      ['t2', true, null, 'A', true],
      ['t3', true, true, null, true],
    ],
  );
  assert.ok(!JSON.stringify(rec).includes('Something vague'), 'no message text in a record');

  assert.equal(
    buildSessionRecord({
      manifest,
      task,
      session: long,
      armDef: { id: 'base-pi' },
      mode: 'direct',
      run,
      turns: turns.slice(0, 2),
    }).resolved,
    false,
    'a script cut short is not resolved',
  );
  const events = [{ type: 'tool_call', class: 'read', eval_internals: true, eval_internals_reached: true }];
  const voided = buildSessionRecord({
    manifest,
    task,
    session: long,
    armDef: { id: 'base-pi' },
    mode: 'direct',
    run,
    turns,
    events,
  });
  assert.deepEqual([voided.void, voided.resolved], ['read evaluation internals', false]);
  const cut = buildSessionRecord({
    manifest,
    task,
    session: long,
    armDef: { id: 'base-pi' },
    mode: 'direct',
    run,
    turns,
    runner: { harness: 'pi', exit: 'done', ended_on: 'provider-limit' },
  });
  assert.deepEqual([cut.void, cut.resolved], ['ended on a provider limit', false]);
});
