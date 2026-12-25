#!/usr/bin/env node
// Scripted multi-message sessions for T3 arms, driven by a caller agent as in
// docs/guides/t3-runs.md: `delegate_task` with the first message, `t3_thread_send`
// to the same child thread with each later one.
//
//   node harness/swebench/sbp-session-t3.mjs prepare --arm <t3 arm> --task <id> --run-id <id> [--rep <n>] [--arms-file <file>] [--force]
//        workspace, container and sbx; prints the exact delegate_task arguments
//   node harness/swebench/sbp-session-t3.mjs turn --run-id <id> --thread <child thread id> [--force]
//        after each finished turn: snapshots the tree and prints the next step,
//        { action: 'send', threadId, message } or { action: 'collect' }; safe to repeat
//   node harness/swebench/sbp-session-t3.mjs collect --run-id <id> --thread <child thread id> [--out <file>] [--arms-file <file>] [--keep] [--force]
//        usage and events per turn, replays each distinct snapshot, appends the record
//
// A turn runs from the first root run a message started after the previous
// turn's end to the latest completion in the thread tree when `turn` is called
// (in skill-t3 the planner delegates and is woken to review within one turn).
// Records go to <evals home>/sbp-session-results.jsonl unless --out names another file; the
// publisher takes the suite from the file's name, so write session runs with
// --out <evals home>/session-results.jsonl (harness/scripts/publish-records.mjs, RUN_SOURCES).
// Exit codes: 0 done, 2 not settled (or the session did not reach the end of the script),
// 3 not runnable, or the grading container did not start for a snapshot (`docker run` exit
// 125-127 without a reward: not a grade, so no record is appended; the turns' patches and the
// session state are saved, so run the same `collect` command again after fixing Docker), 64 usage.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { composeMessage, loadArms, suiteArmsFile } from '../lib/arms.mjs';
import { evalsHome, runPaths } from '../lib/paths.mjs';
import { cellState, delegateArgs, withState } from '../lib/t3-cell.mjs';
import { NotCollected, collectT3Cell } from '../lib/t3-collect.mjs';
import { defaultRoots } from '../lib/telemetry/locate.mjs';
import { scriptArgs } from '../lib/util.mjs';
import { graderDidNotRun, replayPatch } from './replay.mjs';
import { LOCATION_SENTENCE, buildSessionRecord, loadSession, readChecks, snapshotTree } from './session.mjs';
import {
  STATE_FILE,
  newState,
  nextAction,
  nextMessage,
  planTurn,
  readState,
  sbxOnPath,
  splitByTurns,
  t3Path,
  treeRuns,
  writeState,
} from './session-t3.mjs';
import { loadTask, sbpCommit, taskPrompt } from './tasks.mjs';
import { runVersions } from './versions.mjs';
import { releaseWorkTree, setupTask, teardownTask } from './workspace.mjs';

const USAGE = [
  'usage: sbp-session-t3.mjs prepare --arm <t3 arm> --task <id> --run-id <id> [--rep n] [--arms-file file] [--force]',
  '       sbp-session-t3.mjs turn --run-id <id> --thread <child thread id> [--force]',
  '       sbp-session-t3.mjs collect --run-id <id> --thread <child thread id> [--out file] [--arms-file file] [--keep] [--force]',
].join('\n');

const [cmd, ...rest] = process.argv.slice(2);
const a = scriptArgs(rest, {
  keep: 'bool',
  force: 'bool',
  arm: 'value',
  task: 'value',
  'run-id': 'value',
  rep: 'value',
  'arms-file': 'value',
  thread: 'value',
  out: 'value',
});
const fail = (msg, code = 64) => {
  console.error(msg);
  process.exit(code);
};
const log = (s) => process.stderr.write(`${s}\n`);
const home = evalsHome();
const arms = () => loadArms(undefined, { armsFile: suiteArmsFile(a['arms-file'], import.meta.url) });

if (cmd === 'prepare') {
  if (!a.arm || !a.task || !a['run-id']) fail(USAGE);
  const cfg = arms();
  const arm = cfg.arms.find((x) => x.id === a.arm);
  if (!arm || arm.harness !== 't3') fail(`not a T3 arm: ${a.arm}`);
  // A T3 child gets T3's own PATH, not the run's: sbx must be installed where T3 finds it.
  const sbx = sbxOnPath(t3Path());
  if (!sbx.ok) fail(`sbx: ${sbx.problem} (run: node harness/swebench/sbp.mjs install-sbx)`, 3);
  const task = loadTask(a.task);
  const session = loadSession(task);
  const runId = a['run-id'];
  const p = runPaths(runId);
  if (existsSync(join(p.outDir, STATE_FILE)) && !a.force)
    fail(`run ${runId} already has a session state (use --force to start over)`, 3);
  const manifest = setupTask({ task, runId, arm: arm.id, force: a.force });
  const state = newState({
    runId,
    arm: arm.id,
    task: task.id,
    rep: a.rep ? Number(a.rep) : 1,
    baseTree: manifest.baseTree,
  });
  // The first message names the project directory and how to run code; later ones are the user's words only.
  const message = composeMessage({
    arm,
    prompt: taskPrompt(`${LOCATION_SENTENCE}\n\n${nextMessage(state, session).text}`),
    runDir: manifest.runDir,
  });
  const delegate = delegateArgs({ arm, cfg, message, title: p.key });
  mkdirSync(p.outDir, { recursive: true });
  writeFileSync(join(p.outDir, 't3-delegate.json'), JSON.stringify(delegate, null, 2) + '\n');
  writeState(join(p.outDir, STATE_FILE), state);
  log(`${runId}: ${arm.id} on ${task.id}, ${session.turns.length} scripted messages, user direct`);
  console.log(JSON.stringify({ runId, arm: arm.id, delegate }, null, 2));
  process.exit(0);
}

if (cmd !== 'turn' && cmd !== 'collect') fail(USAGE);
if (!a['run-id'] || !a.thread) fail(USAGE);

const runId = a['run-id'];
const p = runPaths(runId);
const stateFile = join(p.outDir, STATE_FILE);
if (!existsSync(p.manifest)) fail(`no manifest for ${runId}`, 3);
const state = readState(stateFile);
if (!state) fail(`no session state for ${runId} (run prepare first)`, 3);
if (state.thread && state.thread !== a.thread) fail(`${runId} runs on another thread`, 3);
const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
const task = loadTask(manifest.task);
const session = loadSession(task);
const roots = defaultRoots();

/** Record the turn that just finished (or nothing, if it is already recorded). Exits 2 when the tree is not settled. */
function recordTurn() {
  const { cs, runs } = withState(roots.t3State, (db) => ({
    cs: cellState(db, a.thread),
    runs: treeRuns(db, a.thread),
  }));
  if (!cs.settled && !a.force)
    fail(`not settled: ${cs.problems.join('; ')} (wait for the completion wake-up, or --force)`, 2);
  const plan = planTurn(state, runs);
  if (plan.op === 'none') {
    if (!state.turns.length) fail(`no turn to record: ${plan.reason}`, 2);
    return;
  }
  const exit = cs.settled ? 'done' : 'forced';
  let turn;
  if (plan.op === 'add') {
    const m = nextMessage(state, session);
    if (!m) fail('the thread has a turn beyond the end of the script', 2);
    turn = { id: m.id, kind: m.kind, script_index: m.script_index, ...plan.window };
    turn.ended_at ??= new Date().toISOString();
    state.turns.push(turn);
  } else {
    turn = Object.assign(state.turns.at(-1), plan.window);
  }
  const n = state.turns.length;
  releaseWorkTree(manifest, { stop: cmd === 'collect', log });
  const snap = snapshotTree(manifest, `turn-${n}`);
  const dir = join('turns', `${String(n).padStart(2, '0')}-${turn.id}`);
  mkdirSync(join(p.outDir, dir), { recursive: true });
  writeFileSync(join(p.outDir, dir, 'model.patch'), snap.patch);
  Object.assign(turn, {
    exit,
    problems: cs.problems,
    tree: snap.tree,
    stats: snap.stats,
    dir,
    recorded_at: new Date().toISOString(),
  });
  state.thread = a.thread;
  writeState(stateFile, state);
  log(
    `${runId}: turn ${n} (${turn.id}) ${plan.op === 'add' ? 'recorded' : 'extended'}, ${exit}; ${turn.root_runs} root run(s), ${turn.child_runs} child run(s); tree +${snap.stats.added} -${snap.stats.removed} in ${snap.stats.files} file(s)`,
  );
}

if (cmd === 'turn') {
  recordTurn();
  console.log(JSON.stringify(nextAction(state, session, a.thread), null, 2));
  process.exit(0);
}

// collect
const cfg = arms();
const armDef = cfg.arms.find((x) => x.id === manifest.arm);
if (!armDef) fail(`${runId}: arm ${manifest.arm} is not in the arms config (give the --arms-file the run used)`, 3);
recordTurn();
let c;
try {
  c = collectT3Cell({ threadId: a.thread, roots, manifest, armDef, outDir: p.outDir, force: a.force });
} catch (e) {
  if (e instanceof NotCollected) fail(e.message, e.exitCode);
  throw e;
}
teardownTask({ manifest, keepRunDir: a.keep });

const usage = splitByTurns(c.usage, state.turns);
const events = c.events ? splitByTurns(c.events, state.turns) : null;
const turns = state.turns.map((x, i) => ({
  id: x.id,
  kind: x.kind,
  script_index: x.script_index,
  started_at: x.started_at,
  ended_at: x.ended_at,
  exit: x.exit,
  // Pi's workflow_done reason has no T3 counterpart.
  done_reason: null,
  tool_calls: events ? events.per[i].filter((e) => e.kind === 'tool_call').length : null,
  usage: usage.per[i],
  snapshot: { tree: x.tree, stats: x.stats, patch: readFileSync(join(p.outDir, x.dir, 'model.patch'), 'utf8') },
}));

// Replay each distinct non-empty snapshot once.
const replays = new Map();
for (const [i, x] of turns.entries()) {
  const dir = join(p.outDir, state.turns[i].dir);
  if (!x.snapshot.patch) {
    x.replay = null;
    continue;
  }
  if (!replays.has(x.snapshot.stats.sha256)) {
    log(`${runId}: replaying the tree after turn ${i + 1} (${x.id})`);
    const r = replayPatch({ task, patch: x.snapshot.patch, outDir: dir, name: `pe-grade-${p.key}-${i + 1}` });
    // The container never ran the verifier: not a grade, so no record. Everything collect reads again is on disk (state, turns' patches, the thread's logs).
    if (graderDidNotRun(r))
      fail(
        `${runId}: the grading container did not start for the tree after turn ${i + 1} (docker run exited ${r.verifier_exit}, no reward written); no record was appended; after fixing Docker, run the same collect command again (it re-reads the saved turns and the thread, and grades them)`,
        3,
      );
    replays.set(x.snapshot.stats.sha256, {
      reward: r.reward,
      apply: r.apply,
      duration_ms: r.duration_ms,
      timed_out: r.timed_out,
      checks: readChecks(dir),
    });
  }
  x.replay = replays.get(x.snapshot.stats.sha256);
}

const run = { started_at: turns[0]?.started_at ?? null, ended_at: turns.at(-1)?.ended_at ?? null };
const runner = {
  ...c.runner,
  user_turns: turns.length,
  // The session's wall clock includes the caller's time between turns; this is the turns' own.
  turns_wall_clock_ms: turns.reduce((s, x) => s + (Date.parse(x.ended_at) - Date.parse(x.started_at) || 0), 0),
  usage_rows_unplaced: usage.unplaced,
  events_unplaced: events?.unplaced ?? null,
};
const record = {
  ...buildSessionRecord({
    manifest,
    task,
    session,
    sbpCommit: sbpCommit(),
    armDef,
    mode: 'direct',
    rep: state.rep,
    run,
    turns,
    events: c.events,
    usage: c.usage,
    runner,
  }),
  versions: runVersions({ harness: 't3', provider: cfg.t3?.targets?.[manifest.arm]?.providerInstanceId }),
};
const out = resolve(a.out ?? join(home, 'sbp-session-results.jsonl'));
mkdirSync(dirname(out), { recursive: true });
appendFileSync(out, JSON.stringify(record) + '\n');
log(
  `${runId}: ${record.resolved ? 'RESOLVED' : 'NOT RESOLVED'}${record.void ? ` (void: ${record.void})` : ''}; ${record.turns.length} turns; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; est $${record.usage?.cost_usd_est ?? '?'}`,
);
log(`record appended to ${out}`);
const complete = c.runner.exit === 'done' && turns.filter((x) => x.kind === 'script').length === session.turns.length;
process.exit(complete ? 0 : 2);
