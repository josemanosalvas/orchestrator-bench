#!/usr/bin/env node
// Scripted multi-message sessions on tasks that carry a session.json (see session.mjs).
//
//   node harness/swebench/sbp-session.mjs run --arm <pi arm> --task <id> --run-id <id> [--user direct|plan-first]
//        [--rep <n>] [--faux <script.json>] [--turn-timeout <sec>] [--pi <path>] [--arms-file <file>] [--out <file>] [--keep] [--force]
//
// One Pi session gets the script's messages one after another from a scripted
// user; the work tree is snapshotted after every turn, and after the session
// each distinct non-empty snapshot is replayed against the task's verifier.
// Records go to <evals home>/sbp-session-results.jsonl unless --out names
// another file; each turn's patch and verifier logs stay in the results directory.
//
// The publisher takes the suite from the file's name, so write session runs with
// --out <evals home>/session-results.jsonl (harness/scripts/publish-records.mjs, RUN_SOURCES).
// Exit codes: 0 the session ran to the end of the script, 2 it did not,
// 3 not runnable, or the grading container did not start for a snapshot (`docker run` exit
// 125-127 without a reward: not a grade, so no record is appended; the work tree is already
// torn down and nothing re-grades the saved turns/*/model.patch files), 64 usage.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { ARMS_FILE_ENV, composeMessage, loadArms } from '../lib/arms.mjs';
import { evalsHome, runPaths } from '../lib/paths.mjs';
import { NotRunnable, piPromptTexts, preparePiAgent, requireSearchTools } from '../lib/pi-cell.mjs';
import { runPiTurnSession } from '../lib/pi-turns.mjs';
import { piVariant } from '../lib/pi-runner.mjs';
import { parseArgs } from '../lib/util.mjs';
import { graderDidNotRun, replayPatch } from './replay.mjs';
import {
  LOCATION_SENTENCE,
  USER_MODES,
  buildSessionRecord,
  loadSession,
  nextUserMessage,
  readChecks,
  snapshotTree,
} from './session.mjs';
import { loadTask, sbpCommit, taskPrompt } from './tasks.mjs';
import { runVersions } from './versions.mjs';
import { releaseWorkTree, setupTask, teardownTask } from './workspace.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const a = parseArgs(rest, { keep: 'bool', force: 'bool' });
const fail = (msg, code = 64) => {
  console.error(msg);
  process.exit(code);
};
const log = (s) => process.stderr.write(`${s}\n`);
const home = evalsHome();

/** Observe commands the Pi planner may run while planning: the task's tests, through sbx. */
const PLAN_OBSERVE = [
  'sbx go test',
  'sbx go vet',
  'sbx go build',
  'sbx python -m pytest',
  'sbx pytest',
  'sbx npx mocha',
  'sbx npm test',
  'sbx npx jest',
  'sbx git status',
  'sbx git diff',
];

if (cmd !== 'run')
  fail(
    'usage: sbp-session.mjs run --arm <pi arm> --task <id> --run-id <id> [--user direct|plan-first] [--rep n] [--faux script.json] [--turn-timeout sec] [--pi path] [--out file] [--keep] [--force]',
  );
if (!a.arm || !a.task || !a['run-id'])
  fail('usage: sbp-session.mjs run --arm <pi arm> --task <id> --run-id <id> [--user direct|plan-first]');
const mode = a.user ?? 'direct';
if (!USER_MODES.includes(mode)) fail(`--user must be one of ${USER_MODES.join(', ')}`);

const cfg = loadArms(undefined, {
  armsFile: a['arms-file']
    ? resolve(a['arms-file'])
    : process.env[ARMS_FILE_ENV] || join(dirname(fileURLToPath(import.meta.url)), 'arms.json'),
});
const arm = cfg.arms.find((x) => x.id === a.arm);
if (!arm || arm.harness !== 'pi') fail(`not a Pi arm: ${a.arm}`);
const task = loadTask(a.task);
const session = loadSession(task);
if (mode === 'plan-first' && session.turns.length < 2) fail('plan-first needs a script of at least two messages');
const faux = a.faux ? resolve(a.faux) : null;
const pi = a.pi ?? 'pi';
const runId = a['run-id'];
let promptTexts, agent;
try {
  promptTexts = piPromptTexts(cfg, arm);
  if (!faux) requireSearchTools();
  // One agent dir per run: runs may go in parallel, and each rebuilds its dir.
  agent = preparePiAgent({
    home,
    cfg,
    arm,
    faux: !!faux,
    pi,
    observeCommands: PLAN_OBSERVE,
    dir: join(home, 'pi-agent-runs', runId),
  });
} catch (e) {
  if (e instanceof NotRunnable) fail(e.message, 3);
  throw e;
}

log(`${runId}: setting up ${task.id}`);
const manifest = setupTask({ task, runId, arm: arm.id, force: a.force });
const p = runPaths(runId);
log(
  `${runId}: ${arm.id} on ${task.id}, ${session.turns.length} scripted messages, user ${mode}${faux ? ' (faux provider)' : ''}`,
);

// What the scripted user knows about each finished turn: its kind and the tree after it.
const said = [];
const next = (turns) => {
  if (turns.length) {
    const t = turns.at(-1);
    releaseWorkTree(manifest, { log });
    const snap = snapshotTree(manifest, `turn-${turns.length}`);
    Object.assign(said.at(-1), { tree: snap.tree, snapshot: snap });
    log(
      `${runId}: turn ${turns.length} (${t.id}) ${t.exit} in ${Math.round((Date.parse(t.ended_at) - Date.parse(t.started_at)) / 1000)}s; tree +${snap.stats.added} -${snap.stats.removed} in ${snap.stats.files} file(s)`,
    );
  }
  const m = nextUserMessage({ session, mode, turns: said, baseTree: manifest.baseTree });
  if (!m) return null;
  said.push({
    id: m.id,
    kind: m.kind,
    script_index: m.kind === 'script' ? said.filter((x) => x.kind === 'script').length : null,
  });
  // The first message names the project directory and how to run code; later ones are the user's words only.
  const message =
    said.length === 1
      ? composeMessage({ arm, prompt: taskPrompt(`${LOCATION_SENTENCE}\n\n${m.text}`), runDir: manifest.runDir })
      : m.text;
  return { id: m.id, message };
};

const s = await runPiTurnSession({
  arm,
  agent,
  manifest,
  next,
  pathPrepend: manifest.pathPrepend,
  outDir: p.outDir,
  faux,
  pi,
  turnTimeoutSec: Number(a['turn-timeout'] ?? task.agentTimeoutSec),
  promptTexts,
  log,
});

// A turn that timed out or failed was not snapshotted by `next`: take the tree as it stands.
const turns = s.run.turns.map((t, i) => ({ ...t, ...said[i] }));
if (turns.some((t) => !t.snapshot)) releaseWorkTree(manifest, { stop: true, log });
for (const [i, t] of turns.entries()) if (!t.snapshot) t.snapshot = snapshotTree(manifest, `turn-${i + 1}`);
teardownTask({ manifest, keepRunDir: a.keep });

// Every turn's patch is saved before any replay, so a replay that cannot run loses none of them.
const turnDir = (i, t) => join(p.outDir, 'turns', `${String(i + 1).padStart(2, '0')}-${t.id}`);
for (const [i, t] of turns.entries()) {
  mkdirSync(turnDir(i, t), { recursive: true });
  writeFileSync(join(turnDir(i, t), 'model.patch'), t.snapshot.patch);
}

// Replay each distinct non-empty snapshot once.
const replays = new Map();
for (const [i, t] of turns.entries()) {
  const dir = turnDir(i, t);
  if (!t.snapshot.patch) {
    t.replay = null;
    continue;
  }
  if (!replays.has(t.snapshot.stats.sha256)) {
    log(`${runId}: replaying the tree after turn ${i + 1} (${t.id})`);
    const r = replayPatch({ task, patch: t.snapshot.patch, outDir: dir, name: `pe-grade-${p.key}-${i + 1}` });
    // The container never ran the verifier: not a grade, so no record. The work tree is already gone (teardown precedes the replays).
    if (graderDidNotRun(r))
      fail(
        `${runId}: the grading container did not start for the tree after turn ${i + 1} (docker run exited ${r.verifier_exit}, no reward written); no record was appended; the turns' patches are kept under ${join(p.outDir, 'turns')}, but no command grades them again, so the session has to be run again after fixing Docker (--force)`,
        3,
      );
    replays.set(t.snapshot.stats.sha256, {
      reward: r.reward,
      apply: r.apply,
      duration_ms: r.duration_ms,
      timed_out: r.timed_out,
      checks: readChecks(dir),
    });
  }
  t.replay = replays.get(t.snapshot.stats.sha256);
}

const variant = piVariant({
  arm,
  settings: agent.extension,
  telemetryText: s.telemetryText,
  envVersion: faux ? null : (cfg.pi?.env_version ?? null),
});
const record = {
  ...buildSessionRecord({
    manifest,
    task,
    session,
    sbpCommit: sbpCommit(),
    armDef: arm,
    mode,
    rep: a.rep ? Number(a.rep) : 1,
    run: s.run,
    turns,
    events: s.events,
    usage: s.usage,
    runner: s.runner,
  }),
  variant,
  versions: runVersions({ harness: 'pi', pi }),
};
const out = resolve(a.out ?? join(home, 'sbp-session-results.jsonl'));
mkdirSync(dirname(out), { recursive: true });
appendFileSync(out, JSON.stringify(record) + '\n');
log(
  `${runId}: ${record.resolved ? 'RESOLVED' : 'NOT RESOLVED'}${record.void ? ` (void: ${record.void})` : ''}; ${record.turns.length} turns; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; est $${record.usage?.cost_usd_est ?? '?'}`,
);
log(`record appended to ${out}`);
const complete =
  s.run.exit === 'done' &&
  !s.runner.ended_on &&
  turns.filter((t) => t.kind === 'script').length === session.turns.length;
process.exit(complete ? 0 : 2);
