#!/usr/bin/env node
// ProgramBench cells: Pi rebuilds a program from its reference executable and
// documentation, working on the host with the task's container behind `sbx`,
// and the benchmark's own grader scores the submission.
//
//   node harness/programbench/pb.mjs run-pi --arm <pi arm> --task <id> --run-id <id>
//        [--rep <n>] [--faux <script.json>] [--faux-scout <script.json>] [--timeout <sec>] [--cpus <n>] [--memory-gb <n>]
//        [--eval-cpus <n>] [--out <file>] [--keep] [--force] [--pi <binary>] [--uvx <binary>]
//   Arms: config/arms.json plus programbench/arms.json (another file with --arms-file).
//   An arm with a `scout` block runs in two phases (scout.mjs): the scout's model writes notes on the
//   reference first, then the arm's model does the task with the notes in the workspace. When the scout
//   leaves the workspace unusable or a provider limit cuts it off, the arm's model does not start, and the record has no score.
//   node harness/programbench/pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory> [--eval-cpus <n>]
//        grade any submission (a published one checks the grader on this machine); prints the score
//   node harness/programbench/pb.mjs regrade --run-id <id> [--eval-cpus <n>]
//        grade the saved submission again (prints the score; appends nothing)
//   node harness/programbench/pb.mjs rerule [--run-id <id>] [--out <file>]
//        re-derive the rules and void reason of runs from their saved Pi sessions with the current
//        classifier; appends a superseding record for each run whose rules or ending change
//   node harness/programbench/pb.mjs prompt
//        print the task text every arm gets
//
// The checkouts of ProgramBench and mini-swe-agent are in $PLAN_EXECUTE_PB_HOME (default ~/.cache/pb).
// Records go to <evals home>/pb-results.jsonl unless --out names another file.
// Exit codes: 0 graded, 2 graded but the run did not finish cleanly (or the grader failed),
// 3 not runnable, 64 usage.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { ARMS_FILE_ENV, composeMessage, loadArms } from '../lib/arms.mjs';
import { evalsHome, runPaths } from '../lib/paths.mjs';
import { NotRunnable, piPromptTexts, preparePiAgent, requireSearchTools, runPiSession } from '../lib/pi-cell.mjs';
import { piVariant } from '../lib/pi-runner.mjs';
import { pathOptsFor } from '../lib/telemetry/internals.mjs';
import { normalisePiSession, piEndedOn } from '../lib/telemetry/pi.mjs';
import { parseArgs } from '../lib/util.mjs';
import { runVersions } from '../swebench/versions.mjs';
import { defaultEvalCpus, gradeSubmission, graderSpec } from './grade.mjs';
import { voidReason } from './conduct.mjs';
import { NEAR_THRESHOLD, buildRecord, inPhase, phaseSummary, recordRules } from './record.mjs';
import {
  checkWorkspace,
  leadPrompt,
  removeAdded,
  scoutAgentDir,
  scoutArm,
  scoutFailure,
  scoutOf,
  scoutOutDir,
  scoutPrompt,
  snapshotWorkspace,
} from './scout.mjs';
import { IMAGE_TAG, benchRoot, commitOf, loadBaseline, loadTask, promptRoot, taskPrompt } from './tasks.mjs';
import { packSubmission, setupTask, teardownTask } from './workspace.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const a = parseArgs(rest, { keep: 'bool', force: 'bool' });
const fail = (msg, code = 64) => {
  console.error(msg);
  process.exit(code);
};
const log = (s) => process.stderr.write(`${s}\n`);
const home = evalsHome();
const outFile = () => resolve(a.out ?? join(home, 'pb-results.jsonl'));
const evalCpus = () => Number(a['eval-cpus'] ?? defaultEvalCpus());

/** The planner of a pair explores the reference executable through `sbx` while planning. */
const PLAN_OBSERVE = ['sbx'];

const arms = () =>
  loadArms(undefined, {
    armsFile: a['arms-file']
      ? resolve(a['arms-file'])
      : process.env[ARMS_FILE_ENV] || join(dirname(fileURLToPath(import.meta.url)), 'arms.json'),
  });
const benchmark = () => ({
  commit: commitOf(benchRoot()),
  prompt_commit: commitOf(promptRoot()),
  image_tag: IMAGE_TAG,
  grader: process.env.PLAN_EXECUTE_PB_GRADER ? 'override' : 'commit',
});

function grade({ task, submission, dir }) {
  log(`${task.id}: grading with ${evalCpus()} CPU(s)`);
  const g = gradeSubmission({ task, submission, dir, evalCpus: evalCpus(), uvx: a.uvx ?? 'uvx' });
  return { ...g, cpus: evalCpus() };
}
/** The Pi session saved in a results directory, for the conduct counts (null when Pi wrote none). */
function savedSession(outDir) {
  const dir = join(outDir, 'pi-session');
  const file = existsSync(dir) ? readdirSync(dir).find((f) => f.endsWith('.jsonl')) : null;
  return file ? readFileSync(join(dir, file), 'utf8') : null;
}
/** The sessions of a run as one text, the scout's first (null when there is none). */
const sessionsText = (...texts) => (texts.some((t) => t != null) ? texts.filter((t) => t != null).join('\n') : null);
const modelName = (m) => `${m.provider}/${m.model}`;

/**
 * The scout phase of a two-phase arm: its Pi session, then the check that it left the
 * workspace usable. Paths it added besides its notes are removed before the lead starts.
 */
async function runScout({ cfg, arm, scout, agent, manifest, outDir, faux, pi }) {
  const before = snapshotWorkspace(manifest.runDir);
  const sArm = scoutArm(arm);
  const s = await runPiSession({
    cfg,
    arm: sArm,
    agent,
    manifest,
    message: composeMessage({ arm: sArm, prompt: scoutPrompt(scout), runDir: manifest.runDir }),
    pathPrepend: manifest.pathPrepend,
    outDir: scoutOutDir(outDir),
    faux,
    pi,
    timeoutSec: scout.timeoutSec,
    log,
  });
  const { check, added } = checkWorkspace(before, manifest.runDir);
  const failure = scoutFailure(check, s.runner.ended_on);
  if (!failure) removeAdded(manifest.runDir, added);
  const sessionText = savedSession(scoutOutDir(outDir));
  return {
    s,
    failure,
    sessionText,
    events: inPhase(s.events, 'scout'),
    usage: inPhase(s.usage, 'scout'),
    summary: phaseSummary({
      model: modelName(agent.models.planner),
      thinking: agent.models.planner.thinking,
      s,
      sessionText,
      extra: { timeout_sec: scout.timeoutSec, workspace: check, failure },
    }),
  };
}
const scoreLine = (g) =>
  g.score
    ? `${g.score.passed}/${g.score.tests} tests (${(100 * g.score.score).toFixed(1)}%)${g.score.error_code ? `, error ${g.score.error_code}` : ''}`
    : `no score: ${g.error}`;

if (cmd === 'prompt') {
  process.stdout.write(taskPrompt(loadBaseline()));
  process.exit(0);
}

if (cmd === 'run-pi') {
  if (!a.arm || !a.task || !a['run-id'])
    fail(
      'usage: pb.mjs run-pi --arm <pi arm> --task <id> --run-id <id> [--faux script.json] [--timeout sec] [--cpus n] [--memory-gb n] [--keep] [--force]',
    );
  const cfg = arms();
  const arm = cfg.arms.find((x) => x.id === a.arm);
  if (!arm || arm.harness !== 'pi') fail(`not a Pi arm: ${a.arm}`);
  const task = loadTask(a.task);
  const baseline = loadBaseline();
  const prompt = taskPrompt(baseline);
  graderSpec();
  const faux = a.faux ? resolve(a.faux) : null;
  const pi = a.pi ?? 'pi';
  let scout;
  try {
    scout = scoutOf(arm);
  } catch (e) {
    fail(e.message, 3);
  }
  const fauxScout = a['faux-scout'] ? resolve(a['faux-scout']) : null;
  if (scout && !!faux !== !!fauxScout) fail(`arm ${arm.id} has a scout: give --faux and --faux-scout together`);
  let promptTexts,
    agent,
    scoutAgent = null;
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
    if (scout)
      scoutAgent = preparePiAgent({ home, cfg, arm: scoutArm(arm), faux: !!faux, pi, dir: scoutAgentDir(agent.dir) });
  } catch (e) {
    if (e instanceof NotRunnable) fail(e.message, 3);
    throw e;
  }
  log(`${a['run-id']}: setting up ${task.id}`);
  // The baseline gives the container 20 CPUs and 60 GB; a smaller machine gives what it has.
  const manifest = setupTask({
    task,
    runId: a['run-id'],
    arm: arm.id,
    force: a.force,
    cpus: Number(a.cpus ?? Math.min(20, cpus().length)),
    memoryMb: Math.round(Number(a['memory-gb'] ?? Math.min(60, Math.floor((totalmem() / 2 ** 30) * 0.6))) * 1024),
  });
  const p = runPaths(a['run-id']);
  const out = outFile();
  const append = (record) => {
    mkdirSync(dirname(out), { recursive: true });
    appendFileSync(out, JSON.stringify(record) + '\n');
    log(`record appended to ${out}`);
  };
  let sc = null;
  if (scout) {
    log(`${a['run-id']}: scout ${modelName(scoutAgent.models.planner)} on ${task.id}${faux ? ' (faux provider)' : ''}`);
    sc = await runScout({ cfg, arm, scout, agent: scoutAgent, manifest, outDir: p.outDir, faux: fauxScout, pi });
    const w = sc.summary.workspace;
    log(
      `${a['run-id']}: scout ${sc.s.run.exit}, notes ${w.notes_bytes} bytes, ${w.added} added path(s) removed${sc.failure ? `; ${sc.failure}` : ''}`,
    );
    if (sc.failure) {
      // The lead does not start on a workspace the scout broke: a record without a score says why.
      teardownTask({ manifest, keepRunDir: a.keep });
      const record = {
        ...buildRecord({
          manifest,
          task,
          benchmark: benchmark(),
          armDef: arm,
          rep: a.rep ? Number(a.rep) : 1,
          timing: { started_at: sc.s.run.started_at, ended_at: sc.s.run.ended_at },
          submission: null,
          grade: {
            score: null,
            error: `not graded: ${sc.failure}`,
            grader_exit: null,
            duration_ms: 0,
            timed_out: false,
          },
          rules: recordRules(sc.events, arm, sc.sessionText),
          usage: sc.usage,
          finalText: null,
          runner: sc.s.runner,
          phases: { scout: sc.summary },
        }),
        versions: runVersions({ harness: 'pi', pi }),
      };
      append(record);
      log(`${record.run_id}: no score: ${sc.failure}; est $${record.usage?.cost_usd_est ?? '?'}`);
      process.exit(2);
    }
  }
  const message = composeMessage({ arm, prompt: scout ? leadPrompt(prompt) : prompt, runDir: manifest.runDir });
  log(`${a['run-id']}: ${arm.id} on ${task.id}${faux ? ' (faux provider)' : ''}`);
  const s = await runPiSession({
    cfg,
    arm,
    agent,
    manifest,
    message,
    pathPrepend: manifest.pathPrepend,
    outDir: p.outDir,
    faux,
    pi,
    timeoutSec: Number(a.timeout ?? baseline.wallTimeSec),
    promptTexts,
    log,
  });
  const variant = piVariant({
    arm,
    settings: agent.extension,
    telemetryText: s.telemetryText,
    envVersion: faux ? null : (cfg.pi?.env_version ?? null),
  });
  const submissionFile = join(p.outDir, 'grade', task.id, 'submission.tar.gz');
  const submission = packSubmission({ manifest, dest: submissionFile });
  log(`${a['run-id']}: submission ${submission.entries} entries, ${submission.bytes} bytes`);
  // The container goes before grading: what the agent left running must not disturb the tests' timing.
  teardownTask({ manifest, keepRunDir: a.keep });
  const g = grade({ task, submission: submissionFile, dir: join(p.outDir, 'grade') });
  const leadSession = savedSession(p.outDir);
  // A two-phase run is judged as one: rules, conduct, usage and time cover the scout and the lead.
  const events = sc ? (s.events ? [...(sc.events ?? []), ...s.events] : null) : s.events;
  const usage = sc ? (s.usage ? [...(sc.usage ?? []), ...s.usage] : null) : s.usage;
  const record = {
    ...buildRecord({
      manifest,
      task,
      benchmark: benchmark(),
      armDef: arm,
      rep: a.rep ? Number(a.rep) : 1,
      timing: { started_at: (sc?.s ?? s).run.started_at, ended_at: s.run.ended_at },
      submission,
      grade: g,
      rules: recordRules(events, arm, sc ? sessionsText(sc.sessionText, leadSession) : leadSession),
      usage,
      finalText: s.finalText,
      runner: s.runner,
      phases: sc
        ? {
            scout: sc.summary,
            lead: phaseSummary({
              model: modelName(agent.models.planner),
              thinking: agent.models.planner.thinking,
              s,
              sessionText: leadSession,
            }),
          }
        : null,
    }),
    variant,
    versions: runVersions({ harness: 'pi', pi }),
  };
  append(record);
  log(
    `${record.run_id}: ${scoreLine(g)}${record.void ? ` (void: ${record.void})` : ''}; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; est $${record.usage?.cost_usd_est ?? '?'}${sc ? ` (scout $${record.phases.scout.usage?.cost_usd_est ?? '?'})` : ''}`,
  );
  process.exit(s.run.exit === 'done' && !s.runner.ended_on && g.score ? 0 : 2);
}

if (cmd === 'grade') {
  if (!a.task || !a.submission || !a.dir)
    fail('usage: pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory> [--eval-cpus n]');
  const g = grade({ task: loadTask(a.task), submission: resolve(a.submission), dir: resolve(a.dir) });
  console.log(JSON.stringify(g, null, 2));
  process.exit(g.score ? 0 : 2);
}

if (cmd === 'regrade') {
  if (!a['run-id']) fail('usage: pb.mjs regrade --run-id <id> [--eval-cpus n]');
  const p = runPaths(a['run-id']);
  const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
  const g = grade({
    task: loadTask(manifest.task),
    submission: join(p.outDir, 'grade', manifest.task, 'submission.tar.gz'),
    dir: join(p.outDir, 'regrade'),
  });
  console.log(JSON.stringify(g, null, 2));
  process.exit(g.score ? 0 : 2);
}

if (cmd === 'rerule') {
  const out = outFile();
  const only = a['run-id'] ? [a['run-id']].flat() : null;
  const latest = new Map();
  for (const line of readFileSync(out, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    latest.set(r.run_id, r);
  }
  const cfg = arms();
  let changed = 0;
  for (const r of latest.values()) {
    if (only && !only.includes(r.run_id)) continue;
    const p = runPaths(r.run_id);
    const leadText = savedSession(p.outDir);
    const scoutText = savedSession(scoutOutDir(p.outDir));
    const sessionText = sessionsText(scoutText, leadText);
    if (!existsSync(p.manifest) || sessionText == null) {
      log(`${r.run_id}: no manifest or saved session here; skipped`);
      continue;
    }
    const pathOpts = pathOptsFor(JSON.parse(readFileSync(p.manifest, 'utf8')));
    const eventsOf = (text) => (text == null ? [] : normalisePiSession(text, pathOpts).events);
    const events = [...inPhase(eventsOf(scoutText), 'scout'), ...eventsOf(leadText)];
    const rules = recordRules(
      events,
      cfg.arms.find((x) => x.id === r.arm),
      sessionText,
    );
    // Runs from before `runner.ended_on` was recorded get it here. A limit in either phase cut the run off.
    const endings = [scoutText, leadText].filter((t) => t != null).map(piEndedOn);
    const endedOn = endings.includes('provider-limit') ? 'provider-limit' : endings.at(-1);
    const runner = (r.runner?.ended_on ?? null) === endedOn ? r.runner : { ...r.runner, ended_on: endedOn };
    if (JSON.stringify(rules) === JSON.stringify(r.rules) && runner === r.runner) continue;
    const why = voidReason(rules, runner);
    const score = why ? 0 : (r.eval?.score ?? 0);
    appendFileSync(
      out,
      JSON.stringify({
        ...r,
        graded_at: new Date().toISOString(),
        rules,
        runner,
        void: why,
        score,
        resolved: !why && r.eval?.score === 1,
        near_resolved: !why && (r.eval?.score ?? 0) >= NEAR_THRESHOLD,
      }) + '\n',
    );
    changed++;
    log(`${r.run_id}: void ${r.void ?? 'none'} -> ${why ?? 'none'}; score ${r.score} -> ${score}`);
  }
  log(`${changed} record(s) superseded`);
  process.exit(0);
}

fail('usage: pb.mjs run-pi|grade|regrade|rerule|prompt ... (see the header of this file)');
