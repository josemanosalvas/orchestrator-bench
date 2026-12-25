#!/usr/bin/env node
// Run one benchmark cell in Pi, end to end: set up, run headless, collect,
// normalise, grade, archive, append one result record.
//
//   node harness/scripts/run-pi-cell.mjs --arm <pi arm> --fixture <id> --run-id <id>
//        [--arms-file <arms.json>] [--out <results.jsonl>] [--timeout <sec>]
//        [--rep <n>] [--pi <cmd>] [--faux <script.json>] [--keep] [--force]
//
// --arms-file (or $PLAN_EXECUTE_EVALS_ARMS_FILE) adds the arms of an external
// file to the public config/arms.json (format: loadArms in lib/arms.mjs).
// --faux runs against the scripted faux provider (no network, no credentials)
// instead of the models in config/arms.json; everything else is identical.
// Exit codes: 0 graded (pass or fail), 2 the run did not finish cleanly but was
// graded, 3 not runnable (rg or fd missing, credentials, setup), 64 usage.
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ARMS_FILE_ENV, loadArms } from '../lib/arms.mjs';
import { archiveRun } from '../lib/archive.mjs';
import { gradeRun } from '../lib/grade.mjs';
import { EVALS_ROOT, evalsHome, runPaths } from '../lib/paths.mjs';
import { NotRunnable, piPromptTexts, preparePiAgent, requireSearchTools, runPiSession } from '../lib/pi-cell.mjs';
import { piVariant } from '../lib/pi-runner.mjs';
import { cutOffReason } from '../lib/rules.mjs';
import { runVersions } from '../swebench/versions.mjs';
import { cleanEnv, scriptArgs } from '../lib/util.mjs';

const a = scriptArgs(process.argv.slice(2), {
  keep: 'bool',
  force: 'bool',
  arm: 'value',
  fixture: 'value',
  'run-id': 'value',
  'arms-file': 'value',
  out: 'value',
  timeout: 'value',
  rep: 'value',
  pi: 'value',
  faux: 'value',
});
if (!a.arm || !a.fixture || !a['run-id']) {
  console.error(
    'usage: run-pi-cell.mjs --arm <pi arm> --fixture <id> --run-id <id> [--arms-file arms.json] [--out results.jsonl] [--timeout sec] [--faux script.json] [--keep] [--force]',
  );
  process.exit(64);
}
// Named in the environment so setup-run and grading (child process and library) see the same arms.
if (a['arms-file']) process.env[ARMS_FILE_ENV] = resolve(a['arms-file']);
let cfg;
try {
  cfg = loadArms();
} catch (e) {
  console.error(`arms: ${e.message}`);
  process.exit(64);
}
const arm = cfg.arms.find((x) => x.id === a.arm);
if (!arm || arm.harness !== 'pi') {
  console.error(`not a Pi arm: ${a.arm}`);
  process.exit(64);
}
const faux = a.faux ? resolve(a.faux) : null;
const pi = a.pi ?? 'pi';
const home = evalsHome();
const out = resolve(a.out ?? join(home, 'results.jsonl'));
const log = (s) => process.stderr.write(`${s}\n`);

// 0-1. Prompts, rg and fd, the agent dir (shared by both arms, rebuilt per cell) and credentials.
let promptTexts, agent;
try {
  promptTexts = piPromptTexts(cfg, arm);
  if (!faux) requireSearchTools();
  agent = preparePiAgent({ home, cfg, arm, faux: !!faux, pi });
} catch (e) {
  if (e instanceof NotRunnable) {
    console.error(e.message);
    process.exit(3);
  }
  throw e;
}

// 2. Fresh run directory and the exact message, as setup-run prints it.
const setupArgs = [
  join(EVALS_ROOT, 'scripts', 'setup-run.mjs'),
  '--fixture',
  a.fixture,
  '--run-id',
  a['run-id'],
  '--arm',
  a.arm,
];
if (a.force) setupArgs.push('--force');
const setup = spawnSync(process.execPath, setupArgs, { encoding: 'utf8', env: cleanEnv() });
if (setup.status !== 0) {
  console.error(setup.stderr.trim());
  process.exit(3);
}
const printed = JSON.parse(setup.stdout);
const p = runPaths(a['run-id']);
const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));

// 3-4. Run Pi headless in the run directory; normalise its telemetry.
log(`${a['run-id']}: ${a.arm} on ${a.fixture}${faux ? ' (faux provider)' : ''}`);
const { run, usage, events, runner, telemetryText } = await runPiSession({
  arm,
  agent,
  manifest,
  message: printed.message,
  pathPrepend: printed.pathPrepend,
  outDir: p.outDir,
  faux,
  pi,
  timeoutSec: Number(a.timeout ?? 1800),
  promptTexts,
  log,
});

// 5. Grade, record, archive.
const record = await gradeRun({
  manifest,
  finalText: run.final_text,
  events,
  usage,
  arm: a.arm,
  armDef: arm,
  rep: a.rep ? Number(a.rep) : 1,
  timing: { started_at: run.started_at, ended_at: run.ended_at },
});
record.runner = runner;
record.void ??= cutOffReason(runner);
if (record.void) record.pass = false;
// A faux run skips the rg/fd check, so it carries no environment label.
record.variant = piVariant({
  arm,
  settings: agent.extension,
  telemetryText,
  envVersion: faux ? null : (cfg.pi?.env_version ?? null),
});
// This repository's and the extension's commits and the extension's prompt hashes, as they are now.
record.versions = runVersions({ harness: 'pi', pi });
mkdirSync(dirname(out), { recursive: true });
appendFileSync(out, JSON.stringify(record) + '\n');
if (!a.keep) archiveRun(manifest);

const failed = record.primary.filter((k) => record.checks[k]?.pass !== true);
// A counter no source of the run reports prints as `-`, not 0.
const tok = (k) => {
  const rows = record.usage?.by_model_phase ?? [];
  return rows.some((r) => r[k] != null) ? rows.reduce((s, r) => s + (r[k] ?? 0), 0) : '-';
};
log(
  `${record.run_id}: ${record.pass ? 'PASS' : 'FAIL'}${failed.length ? ` (${failed.join(', ')})` : ''}; exit ${run.exit}; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; tokens in ${tok('uncached_input')} cr ${tok('cache_read')} cw ${tok('cache_write')} out ${tok('output')}; est $${record.usage?.cost_usd_est ?? '?'}`,
);
log(`record appended to ${out}`);
process.exit(run.exit === 'done' ? 0 : 2);
