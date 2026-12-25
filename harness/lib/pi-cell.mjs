// One Pi session for a prepared run directory: agent dir and credentials, the
// headless run, and its normalised telemetry. Grading is the caller's: the
// fixture benchmark grades the workspace, SWE-bench Pro replays the patch.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExtensionNotFound, extensionPaths, extensionReviewModes } from './extension.mjs';
import {
  armExtensionSettings,
  armPromptTexts,
  authReady,
  piArgs,
  piEnv,
  prepareAgentDir,
  redactPiSession,
  redactText,
  runPiRpc,
  searchToolsOnPath,
} from './pi-runner.mjs';
import { pathOptsFor } from './telemetry/internals.mjs';
import { estimateCost, loadPrices } from './telemetry/cost.mjs';
import { normalisePi, normalisePiSession, piEndedOn, piLoopSummary, piPromptFingerprint } from './telemetry/pi.mjs';
import { cleanEnv } from './util.mjs';

export class NotRunnable extends Error {}

/** The extension checkout a Pi cell loads (lib/extension.mjs); throws NotRunnable when PI_ORCHESTRATOR_MODE_DIR does not name one. */
export function requireExtension(env = process.env) {
  try {
    return extensionPaths(env, { need: 'a Pi cell' });
  } catch (e) {
    if (e instanceof ExtensionNotFound) throw new NotRunnable(`${e.message}; not running`);
    throw e;
  }
}

/** The arm's custom prompt texts; throws NotRunnable when one cannot be read. */
export function piPromptTexts(cfg, arm) {
  try {
    return armPromptTexts(armExtensionSettings(cfg, arm));
  } catch (e) {
    throw new NotRunnable(`arm ${arm.id}: ${e.message}; not running`);
  }
}

/** Pi's grep and find tools need rg and fd on the PATH Pi gets; throws NotRunnable when one is missing. */
export function requireSearchTools() {
  const tools = searchToolsOnPath(piEnv(cleanEnv()).PATH);
  const missing = Object.keys(tools).filter((t) => !tools[t]);
  if (missing.length)
    throw new NotRunnable(
      `${missing.join(' and ')} not found on PATH: Pi's grep and find tools would fail; not running (install them, or use --faux for a dry run)`,
    );
}

/**
 * Rebuild the agent dir for one cell (shared unless `dir` names one of its own, which
 * cells running at the same time need) and check credentials for every provider the
 * arm uses. Throws NotRunnable when one is not signed in, or when there is no
 * extension checkout to load (PI_ORCHESTRATOR_MODE_DIR) or it lacks the arm's review
 * setting: the extension ignores a setting it does not know, so the cell would run on the default.
 */
export function preparePiAgent({
  home,
  cfg,
  arm,
  faux = false,
  pi = 'pi',
  observeCommands = [],
  dir = join(home, 'pi-agent'),
}) {
  const extension = requireExtension();
  const review = arm.extension?.review;
  if (review && !extensionReviewModes(extension).includes(review)) {
    throw new NotRunnable(
      `arm ${arm.id}: the extension checkout has no review setting "${review}"; not running (it needs a newer pi-orchestrator-mode)`,
    );
  }
  const agent = prepareAgentDir({ dir, cfg, faux, arm, observeCommands });
  if (!faux) {
    const providers = [
      ...new Set([agent.models.planner.provider, ...(arm.protocol ? [agent.models.executor.provider] : [])]),
    ];
    for (const provider of providers) {
      const r = authReady({ pi, agentDir: agent.dir, provider, env: cleanEnv() });
      if (!r.ready)
        throw new NotRunnable(
          `pi auth check --provider ${provider}: ${r.status}; not running (use --faux for a dry run)`,
        );
    }
  }
  return agent;
}

/** What a run needs before its workspace is set up: the arm's prompt texts, and an agent dir of its own (runs may go in parallel, and each rebuilds its dir). */
export function preparePiRun({ home, cfg, arm, faux, pi, observe, runId }) {
  const promptTexts = piPromptTexts(cfg, arm);
  if (!faux) requireSearchTools();
  const dir = join(home, 'pi-agent-runs', runId);
  return { promptTexts, agent: preparePiAgent({ home, cfg, arm, faux: !!faux, pi, observeCommands: observe, dir }) };
}

/**
 * Run Pi headless in `manifest.runDir` with `message`, and write the run's files
 * to `outDir`: final.md, usage.jsonl, events.jsonl, runner.json and Pi's own
 * telemetry and session. Returns what grading needs. `prices` is the table the run's
 * usage is priced with.
 */
export async function runPiSession({
  arm,
  agent,
  manifest,
  message,
  pathPrepend = null,
  outDir,
  faux = null,
  pi = 'pi',
  timeoutSec = 1800,
  promptTexts = {},
  prices = loadPrices(),
  log = () => {},
}) {
  mkdirSync(outDir, { recursive: true });
  const files = {
    telemetry: join(outDir, 'pi-telemetry.jsonl'),
    sessionDir: join(outDir, 'pi-session'),
    final: join(outDir, 'final.md'),
    usage: join(outDir, 'usage.jsonl'),
    events: join(outDir, 'events.jsonl'),
    runner: join(outDir, 'runner.json'),
  };
  // A results dir can survive from an earlier attempt with this run id: start clean.
  for (const f of Object.values(files)) rmSync(f, { recursive: true, force: true });

  const env = piEnv(cleanEnv(), { pathPrepend, fauxScript: faux });
  const searchTools = searchToolsOnPath(env.PATH);
  const args = piArgs({
    agentDir: agent.dir,
    sessionDir: files.sessionDir,
    telemetryPath: files.telemetry,
    configFile: agent.configFile,
    model: agent.models.planner,
    faux: !!faux,
  });
  const activation = arm.activation?.type === 'command' ? arm.activation.text : null;
  const run = await runPiRpc({
    pi,
    args,
    cwd: manifest.runDir,
    env,
    activation,
    message,
    telemetryPath: files.telemetry,
    timeoutMs: timeoutSec * 1000,
    log,
  });
  // A custom prompt's text stays out of the results directory (here and in the saved session file below).
  const secrets = Object.values(promptTexts);
  writeFileSync(files.final, redactText(run.final_text ?? '', secrets));

  const sessionFile =
    run.session_file && existsSync(run.session_file)
      ? run.session_file
      : existsSync(files.sessionDir)
        ? (readdirSync(files.sessionDir)
            .filter((f) => f.endsWith('.jsonl'))
            .map((f) => join(files.sessionDir, f))[0] ?? null)
        : null;
  let sessionText = sessionFile ? readFileSync(sessionFile, 'utf8') : null;
  const telemetryText = existsSync(files.telemetry) ? readFileSync(files.telemetry, 'utf8') : '';
  const usage = normalisePi(telemetryText, { sessionText }).usage;
  const events = sessionText ? normalisePiSession(sessionText, pathOptsFor(manifest)).events : null;
  const dump = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
  writeFileSync(files.usage, dump(usage));
  if (events) writeFileSync(files.events, dump(events));
  const promptFingerprint = sessionText ? piPromptFingerprint(sessionText) : null;
  // The saved session file keeps a hash in place of a custom prompt's text.
  if (sessionFile && secrets.length) {
    sessionText = redactPiSession(sessionText, secrets);
    writeFileSync(sessionFile, sessionText);
  }

  const runner = {
    harness: 'pi',
    exit: run.exit,
    error: run.error,
    ...(run.signal ? { signal: run.signal } : {}),
    // The session's last reply was a provider error (lib/telemetry/pi.mjs piEndedOn): Pi settles and the extension reports `completed` all the same.
    ended_on: piEndedOn(sessionText),
    faux: !!faux,
    workflow_done_reason: run.done_reason,
    activation: activation ? (run.activation_ok ? 'ok' : 'failed') : null,
    tool_calls: run.tool_calls,
    search_tools: searchTools,
    prompt: promptFingerprint,
    loop: piLoopSummary(telemetryText, { sessionText, estimate: (row) => estimateCost(row, prices).usd }),
    models: {
      planner: `${agent.models.planner.provider}/${agent.models.planner.model}`,
      executor: arm.protocol ? `${agent.models.executor.provider}/${agent.models.executor.model}` : null,
    },
  };
  writeFileSync(
    files.runner,
    JSON.stringify({ ...runner, notices: run.notices, stderr_tail: run.stderr_tail ?? null }, null, 2) + '\n',
  );
  return { run, usage, events, runner, telemetryText, finalText: run.final_text };
}
