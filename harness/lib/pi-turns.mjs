// Several user messages in one Pi session: the RPC driver, and the session's
// files and telemetry split per message. The single-message runner
// (pi-runner.mjs runPiRpc, pi-cell.mjs runPiSession) is left as it is.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { piArgs, piEnv, redactPiSession, redactText, searchToolsOnPath } from './pi-runner.mjs';
import { pathOptsFor } from './telemetry/internals.mjs';
import { estimateCost, loadPrices } from './telemetry/cost.mjs';
import { normalisePi, normalisePiSession, piEndedOn, piLoopSummary, piPromptFingerprint } from './telemetry/pi.mjs';
import { cleanEnv } from './util.mjs';

const fileSize = (f) => (existsSync(f) ? statSync(f).size : 0);

function readFrom(file, offset) {
  if (!existsSync(file)) return [];
  const out = [];
  for (const line of readFileSync(file).subarray(offset).toString('utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      /* torn */
    }
  }
  return out;
}

/**
 * Drive one Pi session over RPC, one user message after another. `next(turns)`
 * is called before the first message and after every finished turn with the
 * turns so far; it returns `{ id, message }` for the next message or null to
 * end, and may be async (the caller snapshots the work tree there: Pi is idle).
 *
 * A turn ends when Pi has settled and the extension has written `workflow_done`
 * after the message was sent, so a planner-to-executor hand-off inside a turn
 * does not end it. Each turn gets `turnTimeoutMs`; the session stops at the
 * first turn that times out or fails.
 *
 * Resolves `{ exit: 'done'|'timeout'|'failed', error, turns, session_file, ... }`;
 * a turn is `{ id, started_at, ended_at, exit, done_reason, final_text, tool_calls, telemetry: [from, to] }`.
 */
export function runPiTurns({
  pi = 'pi',
  args,
  cwd,
  env,
  activation = null,
  next,
  telemetryPath,
  turnTimeoutMs = 30 * 60 * 1000,
  log = () => {},
}) {
  return new Promise((resolveRun) => {
    const child = spawn(pi, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    // A process killed by a signal keeps exitCode null and has signalCode set.
    const alive = () => child.exitCode === null && child.signalCode === null;
    // A write to a Pi that has just died fails later, as an event; the 'exit' handler reports the death.
    child.stdin.on('error', () => {});
    const out = {
      started_at: new Date().toISOString(),
      ended_at: null,
      exit: null,
      error: null,
      turns: [],
      session_file: null,
      notices: [],
      tool_calls: 0,
      activation_ok: activation ? null : true,
    };
    const pending = new Map();
    let seq = 0,
      finished = false,
      stderr = '',
      turn = null,
      timer = null,
      advancing = false;
    const send = (rec) => {
      try {
        child.stdin.write(JSON.stringify(rec) + '\n');
      } catch {
        /* closed */
      }
    };
    const request = (type, extra = {}) =>
      new Promise((res) => {
        const id = `r${++seq}`;
        pending.set(id, res);
        send({ id, type, ...extra });
        setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id);
            res(null);
          }
        }, 10_000);
      });

    const closeTurn = async (exit) => {
      const t = turn;
      turn = null;
      clearTimeout(timer);
      t.ended_at = new Date().toISOString();
      t.exit = exit;
      t.telemetry[1] = fileSize(telemetryPath);
      // Kept before the question below: Pi can die before it answers.
      out.turns.push(t);
      if (alive()) t.final_text = (await request('get_last_assistant_text'))?.data?.text ?? null;
    };

    const finish = async (exit, error = null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (exit === 'timeout') {
        send({ id: 'abort', type: 'abort' });
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (turn) await closeTurn(exit);
      out.ended_at = new Date().toISOString();
      out.exit = exit;
      out.error = error;
      if (alive()) {
        out.session_file = (await request('get_state'))?.data?.sessionFile ?? null;
        child.stdin.end();
        const kill = setTimeout(() => child.kill('SIGTERM'), 5000);
        await new Promise((r) => {
          if (!alive()) r();
          else child.on('exit', r);
        });
        clearTimeout(kill);
      }
      if (stderr.trim())
        out.stderr_tail = stderr
          .trim()
          .split('\n')
          .slice(-5)
          .map((l) => l.slice(0, 300));
      resolveRun(out);
    };

    /** Ask the caller for the next message and send it, or end the session. */
    const advance = async () => {
      if (advancing || finished) return;
      advancing = true;
      let m;
      try {
        m = await next(out.turns);
      } catch (e) {
        advancing = false;
        return finish('failed', `next message: ${e.message}`);
      }
      advancing = false;
      if (finished) return;
      if (!m) return finish('done');
      turn = {
        id: m.id,
        rpc_id: `turn-${out.turns.length + 1}`,
        started_at: new Date().toISOString(),
        ended_at: null,
        exit: null,
        done_reason: null,
        final_text: null,
        tool_calls: 0,
        telemetry: [fileSize(telemetryPath), null],
      };
      timer = setTimeout(
        () => finish('timeout', `no workflow_done ${Math.round(turnTimeoutMs / 1000)}s after message ${turn?.id}`),
        turnTimeoutMs,
      );
      send({ id: turn.rpc_id, type: 'prompt', message: m.message });
    };

    const onRecord = (r) => {
      if (r.type === 'response' && r.id && pending.has(r.id)) {
        const res = pending.get(r.id);
        pending.delete(r.id);
        res(r);
        return;
      }
      switch (r.type) {
        case 'response':
          if (r.id === 'activation') {
            if (!r.success) return finish('failed', `activation rejected: ${r.error}`);
            // The command answers synchronously; an error notice means it did not turn on.
            out.activation_ok = !out.notices.some((n) => n.type === 'error');
            if (!out.activation_ok) return finish('failed', 'activation reported an error');
            advance();
          } else if (turn && r.id === turn.rpc_id) {
            if (!r.success) return finish('failed', `message ${turn.id} rejected: ${r.error}`);
            if (r.data?.disposition === 'handled')
              return finish('failed', `message ${turn.id} was consumed without a run`);
          }
          break;
        case 'tool_execution_start':
          out.tool_calls += 1;
          if (turn) turn.tool_calls += 1;
          break;
        case 'extension_ui_request':
          if (r.method === 'notify') {
            out.notices.push({ type: r.notifyType ?? 'info', text: String(r.message ?? '').slice(0, 200) });
            log(`[notify:${r.notifyType ?? 'info'}] ${r.message}`);
          }
          if (['select', 'confirm', 'input', 'editor'].includes(r.method))
            send({ type: 'extension_ui_response', id: r.id, cancelled: true });
          break;
        case 'agent_settled': {
          if (!turn) break;
          const done = readFrom(telemetryPath, turn.telemetry[0]).filter((t) => t.type === 'workflow_done');
          if (!done.length) break;
          turn.done_reason = done.at(-1).reason ?? null;
          closeTurn('done').then(advance);
          break;
        }
      }
    };

    let buf = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) !== -1) {
        let line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (!line) continue;
        try {
          onRecord(JSON.parse(line));
        } catch {
          /* not JSON */
        }
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (d) => {
      stderr += d;
      if (stderr.length > 20000) stderr = stderr.slice(-20000);
    });
    child.on('error', (e) => finish('failed', `cannot start ${pi}: ${e.message}`));
    child.on('exit', (code, signal) => {
      if (finished) return;
      if (signal) out.signal = signal;
      finish('failed', signal ? `pi was killed by ${signal}` : `pi exited early with code ${code}`);
    });

    if (activation) send({ id: 'activation', type: 'prompt', message: activation });
    else advance();
  });
}

/** The telemetry a turn wrote, as text: the byte range `[from, to)` of the telemetry file. */
export function turnTelemetry(telemetryBuffer, [from, to]) {
  return telemetryBuffer.subarray(from, to ?? undefined).toString('utf8');
}

/**
 * Run a multi-message Pi session in `manifest.runDir` and write the run's files
 * to `outDir` as runPiSession does (final.md holds the last turn's text).
 * Returns the whole session's usage and events, and each turn with its own
 * usage rows (`turn.usage`).
 */
export async function runPiTurnSession({
  arm,
  agent,
  manifest,
  next,
  pathPrepend = null,
  outDir,
  faux = null,
  pi = 'pi',
  turnTimeoutSec = 1800,
  promptTexts = {},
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

  const model = agent.models.planner;
  const env = piEnv(cleanEnv(), { pathPrepend, fauxScript: faux });
  const searchTools = searchToolsOnPath(env.PATH);
  const args = piArgs({
    agentDir: agent.dir,
    sessionDir: files.sessionDir,
    telemetryPath: files.telemetry,
    configFile: agent.configFile,
    model,
    thinking: model.thinking,
    faux: !!faux,
  });
  const activation = arm.activation?.type === 'command' ? arm.activation.text : null;
  const run = await runPiTurns({
    pi,
    args,
    cwd: manifest.runDir,
    env,
    activation,
    next,
    telemetryPath: files.telemetry,
    turnTimeoutMs: turnTimeoutSec * 1000,
    log,
  });

  // A custom prompt's text stays out of the results directory (here and in the saved session file below).
  const secrets = Object.values(promptTexts);
  const finalText = run.turns.at(-1)?.final_text ?? null;
  writeFileSync(files.final, redactText(finalText ?? '', secrets));

  const sessionFile =
    run.session_file && existsSync(run.session_file)
      ? run.session_file
      : existsSync(files.sessionDir)
        ? (readdirSync(files.sessionDir)
            .filter((f) => f.endsWith('.jsonl'))
            .map((f) => join(files.sessionDir, f))[0] ?? null)
        : null;
  let sessionText = sessionFile ? readFileSync(sessionFile, 'utf8') : null;
  const telemetry = existsSync(files.telemetry) ? readFileSync(files.telemetry) : Buffer.alloc(0);
  const telemetryText = telemetry.toString('utf8');
  const usage = normalisePi(telemetryText, { sessionText }).usage;
  for (const t of run.turns) t.usage = normalisePi(turnTelemetry(telemetry, t.telemetry), { sessionText }).usage;
  const events = sessionText ? normalisePiSession(sessionText, pathOptsFor(manifest)).events : null;
  const dump = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
  writeFileSync(files.usage, dump(usage));
  if (events) writeFileSync(files.events, dump(events));
  const promptFingerprint = sessionText ? piPromptFingerprint(sessionText) : null;
  if (sessionFile && secrets.length) {
    sessionText = redactPiSession(sessionText, secrets);
    writeFileSync(sessionFile, sessionText);
  }

  const prices = loadPrices();
  const runner = {
    harness: 'pi',
    exit: run.exit,
    error: run.error,
    ...(run.signal ? { signal: run.signal } : {}),
    ended_on: piEndedOn(sessionText),
    faux: !!faux,
    workflow_done_reason: run.turns.at(-1)?.done_reason ?? null,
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
  return { run, usage, events, runner, telemetryText, finalText };
}
