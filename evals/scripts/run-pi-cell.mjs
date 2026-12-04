#!/usr/bin/env node
// Run one benchmark cell in Pi, end to end: set up, run headless, collect,
// normalise, grade, archive, append one result record.
//
//   node scripts/run-pi-cell.mjs --arm <pi arm> --fixture <id> --run-id <id>
//        [--arms-file <arms.json>] [--out <results.jsonl>] [--timeout <sec>]
//        [--rep <n>] [--pi <cmd>] [--faux <script.json>] [--keep] [--force]
//
// --arms-file (or $PLAN_EXECUTE_EVALS_ARMS_FILE) adds the arms of an external
// file to the public config/arms.json (docs/pi-runner.md, "Variant arms").
// --faux runs against the scripted faux provider (no network, no credentials)
// instead of the models in config/arms.json; everything else is identical.
// Exit codes: 0 graded (pass or fail), 2 the run did not finish cleanly but was
// graded, 3 not runnable (rg or fd missing, credentials, setup), 64 usage.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ARMS_FILE_ENV, loadArms } from '../lib/arms.mjs';
import { archiveRun } from '../lib/archive.mjs';
import { gradeRun } from '../lib/grade.mjs';
import { EVALS_ROOT, evalsHome, runPaths } from '../lib/paths.mjs';
import { armExtensionSettings, armPromptTexts, authReady, piArgs, piEnv, piVariant, prepareAgentDir, redactPiSession, redactText, runPiRpc, searchToolsOnPath } from '../lib/pi-runner.mjs';
import { pathOptsFor } from '../lib/telemetry/internals.mjs';
import { estimateCost, loadPrices } from '../lib/telemetry/cost.mjs';
import { normalisePi, normalisePiSession, piLoopSummary, piPromptFingerprint } from '../lib/telemetry/pi.mjs';
import { cleanEnv, parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { keep: 'bool', force: 'bool' });
if (!a.arm || !a.fixture || !a['run-id']) {
  console.error('usage: run-pi-cell.mjs --arm <pi arm> --fixture <id> --run-id <id> [--arms-file arms.json] [--out results.jsonl] [--timeout sec] [--faux script.json] [--keep] [--force]');
  process.exit(64);
}
// Named in the environment so setup-run and grading (child process and library) see the same arms.
if (a['arms-file']) process.env[ARMS_FILE_ENV] = resolve(a['arms-file']);
let cfg;
try { cfg = loadArms(); } catch (e) { console.error(`arms: ${e.message}`); process.exit(64); }
const arm = cfg.arms.find((x) => x.id === a.arm);
if (!arm || arm.harness !== 'pi') { console.error(`not a Pi arm: ${a.arm}`); process.exit(64); }
let promptTexts;
try { promptTexts = armPromptTexts(armExtensionSettings(cfg, arm)); } catch (e) { console.error(`arm ${arm.id}: ${e.message}; not running`); process.exit(3); }
const faux = a.faux ? resolve(a.faux) : null;
const pi = a.pi ?? 'pi';
const home = evalsHome();
const out = resolve(a.out ?? join(home, 'results.jsonl'));
const log = (s) => process.stderr.write(`${s}\n`);

// 0. Pi's grep and find tools need rg and fd on the PATH Pi gets (the run's prepend only adds the fixture's tool).
if (!faux) {
  const tools = searchToolsOnPath(piEnv(cleanEnv()).PATH);
  const missing = Object.keys(tools).filter((t) => !tools[t]);
  if (missing.length) { console.error(`${missing.join(' and ')} not found on PATH: Pi's grep and find tools would fail; not running (install them, or use --faux for a dry run)`); process.exit(3); }
}

// 1. Agent dir (shared by both arms, rebuilt per cell) and credentials.
const agent = prepareAgentDir({ dir: join(home, 'pi-agent'), cfg, faux: !!faux, arm });
if (!faux) {
  const providers = [...new Set([agent.models.planner.provider, ...(arm.protocol ? [agent.models.executor.provider] : [])])];
  for (const provider of providers) {
    const r = authReady({ pi, agentDir: agent.dir, provider, env: cleanEnv() });
    if (!r.ready) { console.error(`pi auth check --provider ${provider}: ${r.status}; not running (use --faux for a dry run)`); process.exit(3); }
  }
}

// 2. Fresh run directory and the exact message, as setup-run prints it.
const setupArgs = [join(EVALS_ROOT, 'scripts', 'setup-run.mjs'), '--fixture', a.fixture, '--run-id', a['run-id'], '--arm', a.arm];
if (a.force) setupArgs.push('--force');
const setup = spawnSync(process.execPath, setupArgs, { encoding: 'utf8', env: cleanEnv() });
if (setup.status !== 0) { console.error(setup.stderr.trim()); process.exit(3); }
const printed = JSON.parse(setup.stdout);
const p = runPaths(a['run-id']);
const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
mkdirSync(p.outDir, { recursive: true });
const files = {
  telemetry: join(p.outDir, 'pi-telemetry.jsonl'),
  sessionDir: join(p.outDir, 'pi-session'),
  final: join(p.outDir, 'final.md'),
  usage: join(p.outDir, 'usage.jsonl'),
  events: join(p.outDir, 'events.jsonl'),
  runner: join(p.outDir, 'runner.json'),
};
// A results dir can survive from an earlier attempt with this run id: start clean.
for (const f of Object.values(files)) rmSync(f, { recursive: true, force: true });

// 3. Run Pi headless in the run directory.
const model = agent.models.planner;
const env = piEnv(cleanEnv(), { pathPrepend: printed.pathPrepend, fauxScript: faux });
const searchTools = searchToolsOnPath(env.PATH);
const args = piArgs({ agentDir: agent.dir, sessionDir: files.sessionDir, telemetryPath: files.telemetry, configFile: agent.configFile, model, thinking: model.thinking, faux: !!faux });
const activation = arm.activation?.type === 'command' ? arm.activation.text : null;
log(`${a['run-id']}: ${a.arm} on ${a.fixture}${faux ? ' (faux provider)' : ''}`);
const run = await runPiRpc({
  pi, args, cwd: printed.runDir,
  env,
  activation, message: printed.message, telemetryPath: files.telemetry,
  timeoutMs: Number(a.timeout ?? 1800) * 1000, log,
});
// A custom prompt's text stays out of the results directory (here and in the saved session file below).
const secrets = Object.values(promptTexts);
writeFileSync(files.final, redactText(run.final_text ?? '', secrets));

// 4. Normalise (telemetry -> usage, session -> events).
const sessionFile = run.session_file && existsSync(run.session_file) ? run.session_file
  : existsSync(files.sessionDir) ? readdirSync(files.sessionDir).filter((f) => f.endsWith('.jsonl')).map((f) => join(files.sessionDir, f))[0] ?? null : null;
let sessionText = sessionFile ? readFileSync(sessionFile, 'utf8') : null;
const telemetryText = existsSync(files.telemetry) ? readFileSync(files.telemetry, 'utf8') : '';
const usage = normalisePi(telemetryText, { sessionText });
const events = sessionText ? normalisePiSession(sessionText, pathOptsFor(manifest)).events : null;
const dump = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
writeFileSync(files.usage, dump(usage.usage));
if (events) writeFileSync(files.events, dump(events));
const promptFingerprint = sessionText ? piPromptFingerprint(sessionText) : null;
// The saved session file keeps a hash in place of a custom prompt's text.
if (sessionFile && secrets.length) {
  sessionText = redactPiSession(sessionText, secrets);
  writeFileSync(sessionFile, sessionText);
}

// 5. Grade, record, archive.
const prices = loadPrices();
const runner = {
  harness: 'pi',
  exit: run.exit,
  error: run.error,
  faux: !!faux,
  workflow_done_reason: run.done_reason,
  activation: activation ? (run.activation_ok ? 'ok' : 'failed') : null,
  tool_calls: run.tool_calls,
  search_tools: searchTools,
  prompt: promptFingerprint,
  loop: piLoopSummary(telemetryText, { sessionText, estimate: (row) => estimateCost(row, prices).usd }),
  models: { planner: `${agent.models.planner.provider}/${agent.models.planner.model}`, executor: arm.protocol ? `${agent.models.executor.provider}/${agent.models.executor.model}` : null },
};
writeFileSync(files.runner, JSON.stringify({ ...runner, notices: run.notices, stderr_tail: run.stderr_tail ?? null }, null, 2) + '\n');
const record = await gradeRun({
  manifest, finalText: run.final_text, events, usage: usage.usage, arm: a.arm, armDef: arm,
  rep: a.rep ? Number(a.rep) : 1, timing: { started_at: run.started_at, ended_at: run.ended_at },
});
record.runner = runner;
// A faux run skips the rg/fd check, so it carries no environment label.
record.variant = piVariant({ arm, settings: agent.extension, telemetryText, envVersion: faux ? null : (cfg.pi?.env_version ?? null) });
mkdirSync(dirname(out), { recursive: true });
appendFileSync(out, JSON.stringify(record) + '\n');
if (!a.keep) archiveRun(manifest);

const failed = record.primary.filter((k) => record.checks[k]?.pass !== true);
// A counter no source of the run reports prints as `-`, not 0.
const tok = (k) => {
  const rows = record.usage?.by_model_phase ?? [];
  return rows.some((r) => r[k] != null) ? rows.reduce((s, r) => s + (r[k] ?? 0), 0) : '-';
};
log(`${record.run_id}: ${record.pass ? 'PASS' : 'FAIL'}${failed.length ? ` (${failed.join(', ')})` : ''}; exit ${run.exit}; ${Math.round((record.wall_clock_ms ?? 0) / 1000)}s; tokens in ${tok('uncached_input')} cr ${tok('cache_read')} cw ${tok('cache_write')} out ${tok('output')}; est $${record.usage?.cost_usd_est ?? '?'}`);
log(`record appended to ${out}`);
process.exit(run.exit === 'done' ? 0 : 2);
