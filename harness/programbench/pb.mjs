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
//   leaves the workspace unusable or is cut off, the arm's model does not start, and the record has no score.
//   node harness/programbench/pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory> [--eval-cpus <n>]
//        grade any submission (a published one checks the grader on this machine); prints the score
//   node harness/programbench/pb.mjs regrade --run-id <id> [--eval-cpus <n>]
//        grade the saved submission again (prints the score; appends nothing)
//   node harness/programbench/pb.mjs grade-saved --run-id <id> [--out <file>] [--keep] [--eval-cpus <n>] [--uvx <binary>]
//        finish a run that stopped before it was graded (see exit code 3) with the inputs run-pi saved in
//        <results dir>/grade-inputs.json, and append the record that call would have appended
//   node harness/programbench/pb.mjs rerule [--run-id <id> ...] [--out <file>] [--arms-file <file>]
//        re-derive the rules and void reason of runs from their saved Pi sessions with the current
//        classifier; appends a superseding record for each run whose rules or ending change
//   node harness/programbench/pb.mjs prompt
//        print the task text every arm gets
//
// The checkouts of ProgramBench and mini-swe-agent are in $PLAN_EXECUTE_PB_HOME (default ~/.cache/pb).
// Records go to <evals home>/pb-results.jsonl unless --out names another file.
// Exit codes: 0 graded, 2 graded but the run did not finish cleanly (or the grader timed out),
// 3 not runnable, or the submission could not be packed or the grader did not run: not a grade, so nothing
// is appended and the call's inputs are kept; after fixing the cause, `grade-saved --run-id <id>` finishes
// the job. 64 usage.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { composeMessage, loadArms, suiteArmsFile } from '../lib/arms.mjs';
import { evalsHome, runPaths } from '../lib/paths.mjs';
import { NotRunnable, preparePiAgent, preparePiRun, runPiSession } from '../lib/pi-cell.mjs';
import { piVariant } from '../lib/pi-runner.mjs';
import { loadPrices } from '../lib/telemetry/cost.mjs';
import { pathOptsFor } from '../lib/telemetry/internals.mjs';
import { normalisePiSession, piEndedOn } from '../lib/telemetry/pi.mjs';
import { readJsonl, scriptArgs } from '../lib/util.mjs';
import { SBP_PRICES } from '../swebench/record.mjs';
import { runVersions } from '../swebench/versions.mjs';
import { GRADE_INPUTS } from '../swebench/workspace.mjs';
import { defaultEvalCpus, gradeSubmission, graderDidNotRun, graderSpec } from './grade.mjs';
import { conduct, voidReason } from './conduct.mjs';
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
const a = scriptArgs(rest, {
  keep: 'bool',
  force: 'bool',
  arm: 'value',
  task: 'value',
  'run-id': cmd === 'rerule' ? 'list' : 'value',
  rep: 'value',
  faux: 'value',
  'faux-scout': 'value',
  timeout: 'value',
  cpus: 'value',
  'memory-gb': 'value',
  'eval-cpus': 'value',
  out: 'value',
  pi: 'value',
  uvx: 'value',
  'arms-file': 'value',
  submission: 'value',
  dir: 'value',
});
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

const arms = () => loadArms(undefined, { armsFile: suiteArmsFile(a['arms-file'], import.meta.url) });
const benchmark = () => ({
  commit: commitOf(benchRoot()),
  prompt_commit: commitOf(promptRoot()),
  image_tag: IMAGE_TAG,
  grader: process.env.PLAN_EXECUTE_PB_GRADER ? 'override' : 'commit',
});

function grade({ task, submission, dir, cpus = evalCpus() }) {
  log(`${task.id}: grading with ${cpus} CPU(s)`);
  const g = gradeSubmission({ task, submission, dir, evalCpus: cpus, uvx: a.uvx ?? 'uvx' });
  return { ...g, cpus };
}
/** Print the grade of a submission that gets no record, and exit. */
function printGrade(g) {
  console.log(JSON.stringify(g, null, 2));
  process.exit(g.score ? 0 : graderDidNotRun(g) ? 3 : 2);
}
function append(out, record) {
  mkdirSync(dirname(out), { recursive: true });
  appendFileSync(out, JSON.stringify(record) + '\n');
  log(`record appended to ${out}`);
}

/**
 * Pack the workspace, grade the submission, append the run's record and exit.
 * `inputs` is plain JSON, saved before anything can fail, so `grade-saved` can
 * finish the job; `inputs.submission` is null until the workspace is packed.
 */
function gradeRun(manifest, inputs) {
  const p = runPaths(manifest.runId);
  const task = loadTask(manifest.task);
  const inputsFile = join(p.outDir, GRADE_INPUTS);
  const save = () => {
    writeFileSync(`${inputsFile}.tmp`, JSON.stringify(inputs) + '\n');
    renameSync(`${inputsFile}.tmp`, inputsFile);
  };
  const notGraded = (why) =>
    fail(
      `${manifest.runId}: ${why}; nothing was recorded, and the run's inputs are kept; after fixing the cause, run: node harness/programbench/pb.mjs grade-saved --run-id ${manifest.runId}`,
      3,
    );
  const submissionFile = join(p.outDir, 'grade', task.id, 'submission.tar.gz');
  save();
  if (!inputs.submission) {
    try {
      inputs.submission = packSubmission({ manifest, dest: submissionFile });
    } catch (e) {
      notGraded(`the workspace could not be packed (${e.message})`);
    }
    save();
  }
  log(`${manifest.runId}: submission ${inputs.submission.entries} entries, ${inputs.submission.bytes} bytes`);
  // The container goes before grading: what the agent left running must not disturb the tests' timing.
  teardownTask({ manifest, keepRunDir: inputs.keep });
  let g;
  try {
    g = grade({ task, submission: submissionFile, dir: join(p.outDir, 'grade'), cpus: inputs.eval_cpus });
  } catch (e) {
    notGraded(`the grader did not run (${e.message})`);
  }
  if (graderDidNotRun(g)) notGraded(`the grader did not run (${g.error}, exit ${g.grader_exit})`);
  const record = {
    ...buildRecord({
      manifest,
      task,
      benchmark: benchmark(),
      armDef: null,
      submission: inputs.submission,
      grade: g,
      ...inputs.run,
    }),
    ...inputs.extra,
  };
  append(inputs.out, record);
  rmSync(inputsFile, { force: true });
  const scoutCost = record.phases ? ` (scout $${record.phases.scout.usage?.cost_usd_est ?? '?'})` : '';
  log(
    `${record.run_id}: ${scoreLine(g)}${record.void ? ` (void: ${record.void})` : ''}; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; est $${record.usage?.cost_usd_est ?? '?'}${scoutCost}`,
  );
  process.exit(record.runner.exit === 'done' && !record.runner.ended_on && g.score ? 0 : 2);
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
async function runScout({ arm, scout, agent, manifest, outDir, faux, pi }) {
  const before = snapshotWorkspace(manifest.runDir);
  const sArm = scoutArm(arm);
  const s = await runPiSession({
    arm: sArm,
    agent,
    manifest,
    message: composeMessage({ arm: sArm, prompt: scoutPrompt(scout), runDir: manifest.runDir }),
    pathPrepend: manifest.pathPrepend,
    outDir: scoutOutDir(outDir),
    faux,
    pi,
    timeoutSec: scout.timeoutSec,
    prices: loadPrices(SBP_PRICES),
    log,
  });
  const { check, added } = checkWorkspace(before, manifest.runDir);
  const failure = scoutFailure(check, s.runner);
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
    ({ promptTexts, agent } = preparePiRun({ home, cfg, arm, faux, pi, observe: PLAN_OBSERVE, runId: a['run-id'] }));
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
  let sc = null;
  if (scout) {
    log(`${a['run-id']}: scout ${modelName(scoutAgent.models.planner)} on ${task.id}${faux ? ' (faux provider)' : ''}`);
    sc = await runScout({ arm, scout, agent: scoutAgent, manifest, outDir: p.outDir, faux: fauxScout, pi });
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
      append(out, record);
      log(`${record.run_id}: no score: ${sc.failure}; est $${record.usage?.cost_usd_est ?? '?'}`);
      process.exit(2);
    }
  }
  const message = composeMessage({ arm, prompt: scout ? leadPrompt(prompt) : prompt, runDir: manifest.runDir });
  log(`${a['run-id']}: ${arm.id} on ${task.id}${faux ? ' (faux provider)' : ''}`);
  const s = await runPiSession({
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
    prices: loadPrices(SBP_PRICES),
    log,
  });
  const variant = piVariant({
    arm,
    settings: agent.extension,
    telemetryText: s.telemetryText,
    envVersion: faux ? null : (cfg.pi?.env_version ?? null),
  });
  const leadSession = savedSession(p.outDir);
  // A two-phase run is judged as one: rules, conduct, usage and time cover the scout and the lead.
  const events = sc ? (s.events ? [...(sc.events ?? []), ...s.events] : null) : s.events;
  const usage = sc ? (s.usage ? [...(sc.usage ?? []), ...s.usage] : null) : s.usage;
  gradeRun(manifest, {
    out,
    keep: !!a.keep,
    eval_cpus: evalCpus(),
    submission: null,
    run: {
      rep: a.rep ? Number(a.rep) : 1,
      timing: { started_at: (sc?.s ?? s).run.started_at, ended_at: s.run.ended_at },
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
    },
    extra: { variant, versions: runVersions({ harness: 'pi', pi }) },
  });
}

if (cmd === 'grade-saved') {
  if (!a['run-id']) fail('usage: pb.mjs grade-saved --run-id <id> [--out <file>] [--keep] [--eval-cpus n]');
  const p = runPaths(a['run-id']);
  const file = join(p.outDir, GRADE_INPUTS);
  if (!existsSync(p.manifest) || !existsSync(file)) fail(`no ${GRADE_INPUTS} for ${a['run-id']}: nothing to finish`, 3);
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  gradeRun(JSON.parse(readFileSync(p.manifest, 'utf8')), {
    ...saved,
    out: a.out ? resolve(a.out) : saved.out,
    keep: a.keep || saved.keep,
    eval_cpus: Number(a['eval-cpus'] ?? saved.eval_cpus),
  });
}

if (cmd === 'grade') {
  if (!a.task || !a.submission || !a.dir)
    fail('usage: pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory> [--eval-cpus n]');
  printGrade(grade({ task: loadTask(a.task), submission: resolve(a.submission), dir: resolve(a.dir) }));
}

if (cmd === 'regrade') {
  if (!a['run-id']) fail('usage: pb.mjs regrade --run-id <id> [--eval-cpus n]');
  const p = runPaths(a['run-id']);
  const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
  printGrade(
    grade({
      task: loadTask(manifest.task),
      submission: join(p.outDir, 'grade', manifest.task, 'submission.tar.gz'),
      dir: join(p.outDir, 'regrade'),
    }),
  );
}

if (cmd === 'rerule') {
  const out = outFile();
  const only = a['run-id'] ?? null;
  const latest = new Map(readJsonl(out, { strict: true }).map((r) => [r.run_id, r]));
  const cfg = arms();
  let changed = 0;
  for (const r of latest.values()) {
    if (only && !only.includes(r.run_id)) continue;
    const p = runPaths(r.run_id);
    // Only the phases of this attempt: the directory can hold the sessions of an earlier one with the same id.
    const leadText = r.phases && !r.phases.lead ? null : savedSession(p.outDir);
    const scoutText = r.phases ? savedSession(scoutOutDir(p.outDir)) : null;
    const sessionText = sessionsText(scoutText, leadText);
    if (!existsSync(p.manifest) || sessionText == null) {
      log(`${r.run_id}: no manifest or saved session here; skipped`);
      continue;
    }
    const arm = cfg.arms.find((x) => x.id === r.arm);
    if (!arm) {
      log(`${r.run_id}: arm ${r.arm} is not in the arms config (give the --arms-file the run used); skipped`);
      continue;
    }
    const pathOpts = pathOptsFor(JSON.parse(readFileSync(p.manifest, 'utf8')));
    const eventsOf = (text) => (text == null ? [] : normalisePiSession(text, pathOpts).events);
    const events = [...inPhase(eventsOf(scoutText), 'scout'), ...eventsOf(leadText)];
    const rules = recordRules(events, arm, sessionText);
    const phases = r.phases && {
      ...r.phases,
      ...(scoutText != null ? { scout: { ...r.phases.scout, conduct: conduct(scoutText) } } : {}),
      ...(leadText != null ? { lead: { ...r.phases.lead, conduct: conduct(leadText) } } : {}),
    };
    // Runs from before `runner.ended_on` was recorded get it here. A limit in either phase cut the run off.
    const endings = [scoutText, leadText].filter((t) => t != null).map(piEndedOn);
    const endedOn = endings.includes('provider-limit') ? 'provider-limit' : endings.at(-1);
    const runner = (r.runner?.ended_on ?? null) === endedOn ? r.runner : { ...r.runner, ended_on: endedOn };
    if (JSON.stringify([rules, phases]) === JSON.stringify([r.rules, r.phases]) && runner === r.runner) continue;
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
        ...(phases ? { phases } : {}),
      }) + '\n',
    );
    changed++;
    log(`${r.run_id}: void ${r.void ?? 'none'} -> ${why ?? 'none'}; score ${r.score} -> ${score}`);
  }
  log(`${changed} record(s) superseded`);
  process.exit(0);
}

fail('usage: pb.mjs run-pi|grade|regrade|grade-saved|rerule|prompt ... (see the header of this file)');
