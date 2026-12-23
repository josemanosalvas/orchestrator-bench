#!/usr/bin/env node
// SWE-bench Pro V2 cells with the benchmark's harnesses: the agent works on the
// host (Pi directly, T3 arms through a caller agent, as in docs/guides/t3-runs.md),
// and the patch is graded by replaying it on a fresh task image.
//
//   node harness/swebench/sbp.mjs gate (--set <name> | --task <id> ...)
//        the grader's own check: the reference patch resolves, an empty patch does not
//   node harness/swebench/sbp.mjs run-pi --arm <pi arm> --task <id> --run-id <id>
//        [--rep <n>] [--faux <script.json>] [--timeout <sec>] [--pi <binary>] [--out <file>] [--keep] [--force]
//   Arms: config/arms.json plus swebench/arms.json (another file with --arms-file).
//   node harness/swebench/sbp.mjs prepare --arm <t3 arm> --task <id> --run-id <id> [--force]
//        workspace, container and sbx; prints the exact delegate_task arguments
//   node harness/swebench/sbp.mjs collect-t3 --run-id <id> --thread <child thread id> [--rep <n>] [--out <file>] [--keep] [--force]
//   node harness/swebench/sbp.mjs install-sbx [--force]
//        put sbx in ~/.local/bin, where T3's children find it (Pi runs get it on their own PATH)
//   node harness/swebench/sbp.mjs regrade --run-id <id>
//        replay the saved patch again (prints the grade; appends nothing)
//   node harness/swebench/sbp.mjs grade-saved --run-id <id> [--out <file>] [--keep] [--arms-file <file>]
//        finish a run that stopped before it was graded (see exit code 3): grades the kept
//        workspace with the inputs run-pi or collect-t3 saved in <results dir>/grade-inputs.json
//        and appends the record that call would have appended (to the saved --out unless --out is given)
//   node harness/swebench/sbp.mjs reprice [--out <file>]
//        recompute every record's cost from its saved usage.jsonl with swebench/prices.json,
//        and fill missing per-test counts from its saved verifier logs
//        (not while a run is appending to the same file)
//   node harness/swebench/sbp.mjs rerule [--run-id <id> ...] [--out <file>]
//        re-derive the rules, the way the session ended and the void reason of Pi runs from their
//        saved Pi sessions with the current classifier; appends a superseding record for each run
//        whose rules or ending change
//        (needs the run's manifest, so run it on the machine that ran the cell)
//
// The SWE-bench Pro checkout is $PLAN_EXECUTE_SBP_ROOT (default ~/.cache/sbp/SWE-bench_Pro-os).
// Records go to <evals home>/sbp-results.jsonl unless --out names another file. The publisher
// takes the suite from the file's name (harness/scripts/publish-records.mjs, RUN_SOURCES), so runs
// of other task sources are written with --out <evals home>/reb-results.jsonl (SWE-rebench) or
// long-results.jsonl (tasks/long).
// Exit codes: 0 graded, 2 graded but the run did not finish cleanly (a timeout, a failure, or a
// session that ended on a provider error; or a gate failed),
// 3 not runnable, or the patch could not be collected or the grading container did not start
// (`docker run` exit 125-127 without a reward): not a grade, so nothing is appended and the
// workspace and the call's inputs are kept; after fixing the cause, `grade-saved --run-id <id>`
// finishes the job. 64 usage.
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { basename, delimiter, dirname, join, resolve } from 'node:path';
import { ARMS_FILE_ENV, composeMessage, loadArms } from '../lib/arms.mjs';
import { evalsHome, runPaths } from '../lib/paths.mjs';
import { NotRunnable, piPromptTexts, preparePiAgent, requireSearchTools, runPiSession } from '../lib/pi-cell.mjs';
import { piVariant } from '../lib/pi-runner.mjs';
import { pathOptsFor } from '../lib/telemetry/internals.mjs';
import { normalisePiSession, piEndedOn } from '../lib/telemetry/pi.mjs';
import { delegateArgs } from '../lib/t3-cell.mjs';
import { NotSettled, collectT3Cell } from '../lib/t3-collect.mjs';
import { defaultRoots } from '../lib/telemetry/locate.mjs';
import { parseArgs } from '../lib/util.mjs';
import { beforeFinalReview, buildRecord, recordRules, usageSummary, voidReason } from './record.mjs';
import { graderDidNotRun, replayPatch, testSummary } from './replay.mjs';
import { runVersions } from './versions.mjs';
import { loadSet, loadTask, sbpCommit, taskPrompt } from './tasks.mjs';
import {
  BEFORE_FINAL_REVIEW,
  GRADE_INPUTS,
  SBX_SCRIPT,
  collectPatch,
  releaseWorkTree,
  setupTask,
  teardownTask,
} from './workspace.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const BOOLS = { keep: 'bool', force: 'bool' };
const a = parseArgs(rest, BOOLS);
// Only `gate` takes several --task and only `rerule` several --run-id; elsewhere the last one would win silently.
const repeats = parseArgs(rest, { ...BOOLS, task: 'list', 'run-id': 'list' });
for (const [key, many] of [
  ['task', cmd === 'gate'],
  ['run-id', cmd === 'rerule'],
]) {
  if (!many && (repeats[key]?.length ?? 0) > 1) {
    console.error(`${cmd}: --${key} given more than once`);
    process.exit(64);
  }
}
const fail = (msg, code = 64) => {
  console.error(msg);
  process.exit(code);
};
const log = (s) => process.stderr.write(`${s}\n`);
const home = evalsHome();
const outFile = () => resolve(a.out ?? join(home, 'sbp-results.jsonl'));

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

/** The public arms plus the cross-family pairs of swebench/arms.json (or the file --arms-file / $PLAN_EXECUTE_EVALS_ARMS_FILE names). */
const arms = () =>
  loadArms(undefined, {
    armsFile: a['arms-file']
      ? resolve(a['arms-file'])
      : process.env[ARMS_FILE_ENV] || join(dirname(fileURLToPath(import.meta.url)), 'arms.json'),
  });

/**
 * PATH T3 gives the agents it starts: that of the first process of a T3 agent
 * scope (its descendants may have changed theirs), or this process's PATH when
 * none is found. The T3 server's own PATH is not it.
 */
function t3Path() {
  const scope = (pid) => {
    try {
      return readFileSync(`/proc/${pid}/cgroup`, 'utf8').match(/\/app-t3code-agents[^\n]*\.scope$/m)?.[0] ?? null;
    } catch {
      return null;
    }
  };
  const ppid = (pid) => {
    try {
      return readFileSync(`/proc/${pid}/stat`, 'utf8')
        .replace(/^.*\) /s, '')
        .split(' ')[1];
    } catch {
      return null;
    }
  };
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    const s = scope(pid);
    if (!s || scope(ppid(pid)) === s) continue;
    try {
      const line = readFileSync(`/proc/${pid}/environ`, 'utf8')
        .split('\0')
        .find((l) => l.startsWith('PATH='));
      if (line) return line.slice(5);
    } catch {
      /* gone or not ours */
    }
  }
  return process.env.PATH ?? '';
}

/** The first `sbx` on a PATH value must be this version of the script. */
function sbxOnPath(pathValue) {
  for (const d of pathValue.split(delimiter).filter(Boolean)) {
    const f = join(d, 'sbx');
    if (!existsSync(f)) continue;
    return readFileSync(f, 'utf8') === SBX_SCRIPT ? { ok: true } : { ok: false, problem: `${f} is another version` };
  }
  return { ok: false, problem: 'not on the PATH T3 children get' };
}

const GRADE_INPUTS_SCHEMA = 'plan-execute-evals/sbp-grade-inputs@1';

function grade({
  manifest,
  task,
  armDef,
  timing,
  events,
  usage,
  finalText,
  runner,
  extra = {},
  beforeReview,
  rep = a.rep ? Number(a.rep) : 1,
  out = outFile(),
  keep = a.keep,
}) {
  const p = runPaths(manifest.runId);
  // The agent's run exists only in memory: save what this call was given before anything can fail, for grade-saved.
  // `beforeReview` is `{ stats }` of the patch saved when the final review started, or undefined without one.
  // Everything here is plain JSON; the arm is saved by id and found again in the arms config.
  const inputs = {
    schema: GRADE_INPUTS_SCHEMA,
    run_id: manifest.runId,
    arm: armDef?.id ?? null,
    rep,
    out,
    keep: !!keep,
    timing,
    events,
    usage,
    finalText,
    runner,
    extra,
    beforeReview,
    saved_at: new Date().toISOString(),
  };
  // Renamed into place: a failed write must not cost grade-saved the copy it was called with.
  const inputsFile = join(p.outDir, GRADE_INPUTS);
  writeFileSync(`${inputsFile}.tmp`, JSON.stringify(inputs) + '\n');
  renameSync(`${inputsFile}.tmp`, inputsFile);
  const finish = `run: node harness/swebench/sbp.mjs grade-saved --run-id ${manifest.runId}`;
  releaseWorkTree(manifest, { stop: true, log });
  let patch, stats;
  try {
    ({ patch, stats } = collectPatch(manifest));
  } catch (e) {
    fail(
      `${manifest.runId}: the patch could not be collected (${e.message}); nothing was recorded, and the workspace and the run's inputs are kept; after fixing the cause, ${finish}`,
      3,
    );
  }
  writeFileSync(join(p.outDir, 'model.patch'), patch);
  log(
    `${manifest.runId}: patch ${stats.files.length} file(s), +${stats.added} -${stats.removed}${stats.core_dumps_left_out ? `, ${stats.core_dumps_left_out} core dump(s) left out` : ''}; replaying`,
  );
  const replay = replayPatch({ task, patch, outDir: p.outDir, name: `pe-grade-${p.key}` });
  // The container never ran the verifier: this is not a grade. Keep the workspace and record nothing.
  if (graderDidNotRun(replay)) {
    fail(
      `${manifest.runId}: the grading container did not start (docker run exited ${replay.verifier_exit}, no reward written); nothing was recorded, and the workspace, ${join(p.outDir, 'model.patch')} and the run's inputs are kept; after fixing Docker, ${finish}`,
      3,
    );
  }
  // The patch before the final review is graded too when the review changed it.
  let before = {};
  if (beforeReview) {
    let again = null;
    if (beforeReview.stats && beforeReview.stats.sha256 !== stats.sha256) {
      log(`${manifest.runId}: the final review changed the patch; replaying the one before it`);
      const dir = join(p.outDir, BEFORE_FINAL_REVIEW);
      mkdirSync(dir, { recursive: true });
      again = replayPatch({
        task,
        patch: readFileSync(`${dir}.patch`, 'utf8'),
        outDir: dir,
        name: `pe-grade-${p.key}-before`,
      });
      if (graderDidNotRun(again)) {
        fail(
          `${manifest.runId}: the grading container for the patch before the final review did not start (docker run exited ${again.verifier_exit}, no reward written); nothing was recorded, and the workspace and the run's inputs are kept; after fixing Docker, ${finish}`,
          3,
        );
      }
    }
    before = { before_final_review: beforeFinalReview({ stats: beforeReview.stats, replay: again }) };
  }
  const record = {
    ...buildRecord({
      manifest,
      task,
      sbpCommit: sbpCommit(),
      armDef,
      rep,
      timing,
      patchStats: stats,
      replay,
      events,
      usage,
      finalText,
      runner,
    }),
    ...before,
    ...extra,
  };
  mkdirSync(dirname(out), { recursive: true });
  appendFileSync(out, JSON.stringify(record) + '\n');
  rmSync(inputsFile, { force: true });
  teardownTask({ manifest, keepRunDir: keep });
  log(
    `${record.run_id}: ${record.resolved ? 'RESOLVED' : 'NOT RESOLVED'}${record.void ? ` (void: ${record.void})` : ''}; apply ${replay.apply}; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; est $${record.usage?.cost_usd_est ?? '?'}`,
  );
  log(`record appended to ${out}`);
  return record;
}

if (cmd === 'gate') {
  const ids = a.set ? loadSet(a.set).tasks : (repeats.task ?? []);
  if (!ids.length) fail('usage: sbp.mjs gate (--set <name> | --task <id>)');
  let ok = true;
  for (const id of ids) {
    const task = loadTask(id);
    const dir = join(home, 'sbp-gate', id);
    const gold = replayPatch({ task, patch: readFileSync(task.goldPatchFile, 'utf8'), outDir: join(dir, 'gold') });
    const empty = replayPatch({ task, patch: '', outDir: join(dir, 'empty') });
    if (graderDidNotRun(gold) || graderDidNotRun(empty))
      fail(
        `gate ${id}: the grading container did not start (docker run exited ${graderDidNotRun(gold) ? gold.verifier_exit : empty.verifier_exit}, no reward written); that is not a result: fix Docker and run the gate again`,
        3,
      );
    const pass = gold.resolved && !empty.resolved;
    ok &&= pass;
    console.log(
      `${pass ? 'ok  ' : 'FAIL'} ${id}: reference ${gold.resolved ? 'resolves' : `does NOT resolve (reward ${gold.reward}, apply ${gold.apply})`} in ${Math.round(gold.duration_ms / 1000)}s; empty patch ${empty.resolved ? 'RESOLVES' : 'does not'} (${Math.round(empty.duration_ms / 1000)}s)`,
    );
  }
  process.exit(ok ? 0 : 2);
}

if (cmd === 'run-pi') {
  if (!a.arm || !a.task || !a['run-id'])
    fail(
      'usage: sbp.mjs run-pi --arm <pi arm> --task <id> --run-id <id> [--faux script.json] [--timeout sec] [--pi binary] [--keep] [--force]',
    );
  const cfg = arms();
  const arm = cfg.arms.find((x) => x.id === a.arm);
  if (!arm || arm.harness !== 'pi') fail(`not a Pi arm: ${a.arm}`);
  const task = loadTask(a.task);
  const faux = a.faux ? resolve(a.faux) : null;
  const pi = a.pi ?? 'pi';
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
      dir: join(home, 'pi-agent-runs', a['run-id']),
    });
  } catch (e) {
    if (e instanceof NotRunnable) fail(e.message, 3);
    throw e;
  }
  log(`${a['run-id']}: setting up ${task.id}`);
  const manifest = setupTask({ task, runId: a['run-id'], arm: arm.id, force: a.force });
  const message = composeMessage({ arm, prompt: taskPrompt(task.instruction), runDir: manifest.runDir });
  log(`${a['run-id']}: ${arm.id} on ${task.id}${faux ? ' (faux provider)' : ''}`);
  const outDir = runPaths(a['run-id']).outDir;
  // Of an earlier attempt with this run id.
  for (const f of [`${BEFORE_FINAL_REVIEW}.patch`, BEFORE_FINAL_REVIEW])
    rmSync(join(outDir, f), { recursive: true, force: true });
  let beforeReview;
  const onFinalReview = (correctionsStarted) => {
    beforeReview = { stats: null };
    // As between the turns of a session: what the executor left running stays.
    releaseWorkTree(manifest, { log });
    try {
      const { patch, stats } = collectPatch(manifest, { index: `${BEFORE_FINAL_REVIEW}.index` });
      // The patch may then hold some of the corrections: no patch is better than a wrong one.
      if (correctionsStarted()) throw new Error('the corrections started before it was saved');
      writeFileSync(join(outDir, `${BEFORE_FINAL_REVIEW}.patch`), patch);
      beforeReview = { stats };
      log(
        `${manifest.runId}: final review starts; patch so far ${stats.files.length} file(s), +${stats.added} -${stats.removed}`,
      );
    } catch (e) {
      log(`${manifest.runId}: the patch before the final review could not be collected (${e.message})`);
    }
  };
  const s = await runPiSession({
    cfg,
    arm,
    agent,
    manifest,
    message,
    pathPrepend: manifest.pathPrepend,
    outDir,
    onFinalReview,
    faux,
    pi,
    timeoutSec: Number(a.timeout ?? task.agentTimeoutSec),
    promptTexts,
    log,
  });
  const variant = piVariant({
    arm,
    settings: agent.extension,
    telemetryText: s.telemetryText,
    envVersion: faux ? null : (cfg.pi?.env_version ?? null),
  });
  grade({
    manifest,
    task,
    armDef: arm,
    timing: { started_at: s.run.started_at, ended_at: s.run.ended_at },
    events: s.events,
    usage: s.usage,
    finalText: s.finalText,
    runner: s.runner,
    beforeReview,
    extra: { variant, versions: runVersions({ harness: 'pi', pi }) },
  });
  process.exit(s.run.exit === 'done' && !s.runner.ended_on ? 0 : 2);
}

if (cmd === 'prepare') {
  if (!a.arm || !a.task || !a['run-id'])
    fail('usage: sbp.mjs prepare --arm <t3 arm> --task <id> --run-id <id> [--force]');
  const cfg = arms();
  const arm = cfg.arms.find((x) => x.id === a.arm);
  if (!arm || arm.harness !== 't3') fail(`not a T3 arm: ${a.arm}`);
  // A T3 child gets T3's own PATH, not the run's: sbx must be installed where T3 finds it.
  const sbx = sbxOnPath(t3Path());
  if (!sbx.ok) fail(`sbx: ${sbx.problem} (run: node harness/swebench/sbp.mjs install-sbx)`, 3);
  const task = loadTask(a.task);
  const manifest = setupTask({ task, runId: a['run-id'], arm: arm.id, force: a.force });
  const message = composeMessage({ arm, prompt: taskPrompt(task.instruction), runDir: manifest.runDir });
  const p = runPaths(a['run-id']);
  const delegate = delegateArgs({ arm, cfg, message, title: p.key });
  mkdirSync(p.outDir, { recursive: true });
  writeFileSync(join(p.outDir, 't3-delegate.json'), JSON.stringify(delegate, null, 2) + '\n');
  console.log(JSON.stringify({ runId: a['run-id'], arm: arm.id, delegate }, null, 2));
  process.exit(0);
}

if (cmd === 'collect-t3') {
  if (!a['run-id'] || !a.thread)
    fail('usage: sbp.mjs collect-t3 --run-id <id> --thread <child thread id> [--rep n] [--keep] [--force]');
  const p = runPaths(a['run-id']);
  if (!existsSync(p.manifest)) fail(`no manifest for ${a['run-id']}`, 3);
  const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
  const cfg = arms();
  const armDef = cfg.arms.find((x) => x.id === manifest.arm) ?? null;
  const task = loadTask(manifest.task);
  let c;
  try {
    c = collectT3Cell({ threadId: a.thread, roots: defaultRoots(), manifest, outDir: p.outDir, force: a.force });
  } catch (e) {
    if (e instanceof NotSettled) fail(e.message, 2);
    throw e;
  }
  grade({
    manifest,
    task,
    armDef,
    timing: { started_at: c.state.started_at, ended_at: c.state.ended_at },
    events: c.events,
    usage: c.usage,
    finalText: c.finalText,
    runner: c.runner,
    extra: { versions: runVersions({ harness: 't3', provider: cfg.t3?.targets?.[manifest.arm]?.providerInstanceId }) },
  });
  process.exit(0);
}

if (cmd === 'install-sbx') {
  const dir = join(homedir(), '.local', 'bin');
  const file = join(dir, 'sbx');
  if (existsSync(file) && readFileSync(file, 'utf8') !== SBX_SCRIPT && !a.force)
    fail(`${file} exists with other content (--force to replace)`, 3);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, SBX_SCRIPT);
  chmodSync(file, 0o755);
  console.log(`installed ${file}`);
  process.exit(0);
}

if (cmd === 'reprice') {
  const out = outFile();
  const lines = readFileSync(out, 'utf8').split('\n').filter(Boolean);
  const kept = lines.map((line) => {
    const r = JSON.parse(line);
    const dir = runPaths(r.run_id).outDir;
    if (r.replay && r.replay.tests == null) r.replay.tests = testSummary(join(dir, 'verifier'));
    const file = join(dir, 'usage.jsonl');
    if (!existsSync(file)) {
      log(`${r.run_id}: no usage.jsonl; cost unchanged`);
      return JSON.stringify(r);
    }
    const usage = readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    const before = r.usage?.cost_usd_est ?? null;
    r.usage = usageSummary(usage);
    log(`${r.run_id}: $${before} -> $${r.usage.cost_usd_est} (${r.usage.price_table})`);
    return JSON.stringify(r);
  });
  writeFileSync(`${out}.tmp`, kept.join('\n') + '\n');
  renameSync(`${out}.tmp`, out);
  process.exit(0);
}

/**
 * The text of the saved Pi session a record was graded from: the only session
 * file, or with several the one that started with the record (its header
 * timestamp within ten seconds of `started_at`); null when none does.
 */
function sessionOfRecord(sessionDir, r) {
  const texts = readdirSync(sessionDir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort()
    .map((f) => readFileSync(join(sessionDir, f), 'utf8'));
  if (texts.length <= 1) return texts[0] ?? null;
  const started = Date.parse(r.started_at);
  const startOf = (text) => {
    try {
      return Date.parse(JSON.parse(text.split('\n')[0]).timestamp);
    } catch {
      return NaN;
    }
  };
  return texts.find((text) => Math.abs(startOf(text) - started) <= 10_000) ?? null;
}

if (cmd === 'rerule') {
  const out = outFile();
  const only = repeats['run-id'] ?? null;
  const latest = new Map();
  for (const line of readFileSync(out, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    latest.set(r.run_id, r);
  }
  const cfg = arms();
  let changed = 0;
  for (const r of latest.values()) {
    if (only && !only.includes(r.run_id)) continue;
    if (r.runner?.harness !== 'pi') continue;
    const p = runPaths(r.run_id);
    const sessionDir = join(p.outDir, 'pi-session');
    if (!existsSync(p.manifest) || !existsSync(sessionDir)) {
      log(`${r.run_id}: no manifest or saved session here; skipped`);
      continue;
    }
    const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
    // A directory from before each run cleared it can hold the session of an earlier attempt too: take the record's own.
    const sessionText = sessionOfRecord(sessionDir, r);
    if (sessionText == null) {
      log(`${r.run_id}: no saved session of this attempt; skipped`);
      continue;
    }
    // A manifest left by a cell that then ran on another machine names another run directory.
    const cwd = JSON.parse(sessionText.split('\n')[0]).cwd;
    if (cwd && basename(cwd) !== basename(manifest.runDir)) {
      log(`${r.run_id}: the manifest here is for another run directory; skipped`);
      continue;
    }
    const events = normalisePiSession(sessionText, pathOptsFor(manifest)).events;
    const rules = recordRules(
      events,
      cfg.arms.find((x) => x.id === r.arm),
    );
    // Runs from before `runner.ended_on` was recorded get it here; one that ended normally keeps its runner block as it is.
    const endedOn = piEndedOn(sessionText);
    const runner = (r.runner.ended_on ?? null) === endedOn ? r.runner : { ...r.runner, ended_on: endedOn };
    if (JSON.stringify(rules) === JSON.stringify(r.rules) && runner === r.runner) continue;
    const why = voidReason(rules, runner);
    const next = {
      ...r,
      graded_at: new Date().toISOString(),
      rules,
      runner,
      void: why,
      resolved: r.replay?.reward === 1 && !why,
    };
    appendFileSync(out, JSON.stringify(next) + '\n');
    changed++;
    log(`${r.run_id}: void ${r.void ?? 'none'} -> ${why ?? 'none'}; resolved ${r.resolved} -> ${next.resolved}`);
  }
  log(`${changed} record(s) superseded`);
  process.exit(0);
}

if (cmd === 'grade-saved') {
  if (!a['run-id']) fail('usage: sbp.mjs grade-saved --run-id <id> [--out <file>] [--keep]');
  const p = runPaths(a['run-id']);
  const file = join(p.outDir, GRADE_INPUTS);
  if (!existsSync(p.manifest)) fail(`no manifest for ${a['run-id']}`, 3);
  if (!existsSync(file))
    fail(
      `no ${GRADE_INPUTS} for ${a['run-id']}: nothing to finish (run-pi and collect-t3 keep it until the run's record is appended)`,
      3,
    );
  const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
  if (!existsSync(manifest.runDir))
    fail(`${a['run-id']}: the workspace is gone (${manifest.runDir}), so the patch cannot be collected again`, 3);
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  let armDef = null;
  if (saved.arm) {
    armDef = arms().arms.find((x) => x.id === saved.arm) ?? null;
    if (!armDef)
      fail(`${a['run-id']}: arm ${saved.arm} is not in the arms config (give the --arms-file the run used)`, 3);
  }
  const record = grade({
    manifest,
    task: loadTask(manifest.task),
    armDef,
    timing: saved.timing,
    events: saved.events,
    usage: saved.usage,
    finalText: saved.finalText,
    runner: saved.runner,
    extra: saved.extra,
    beforeReview: saved.beforeReview,
    rep: saved.rep,
    out: a.out ? resolve(a.out) : saved.out,
    keep: a.keep || saved.keep,
  });
  process.exit(record.runner?.harness === 'pi' && (record.runner.exit !== 'done' || record.runner.ended_on) ? 2 : 0);
}

if (cmd === 'regrade') {
  if (!a['run-id']) fail('usage: sbp.mjs regrade --run-id <id>');
  const p = runPaths(a['run-id']);
  const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
  const task = loadTask(manifest.task);
  const r = replayPatch({
    task,
    patch: readFileSync(join(p.outDir, 'model.patch'), 'utf8'),
    outDir: join(p.outDir, 'regrade'),
  });
  console.log(JSON.stringify(r, null, 2));
  process.exit(0);
}

fail(
  'usage: sbp.mjs gate|run-pi|prepare|collect-t3|install-sbx|regrade|grade-saved|reprice|rerule ... (see the header of this file)',
);
