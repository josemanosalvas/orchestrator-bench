// Pi runner pieces: the isolated agent dir, the command line, and one RPC
// session that sends the cell's input and waits for the workflow-done marker.
// See docs/pi-runner.md for why each flag is there.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { EVALS_ROOT } from './paths.mjs';

export const REPO_ROOT = resolve(EVALS_ROOT, '..');
export const EXTENSION_ENTRY = join(REPO_ROOT, 'extensions', 'plan-execute', 'index.ts');
export const FAUX_PROVIDER = join(REPO_ROOT, 'extensions', 'plan-execute', 'test', 'fixtures', 'faux-provider.ts');

/** Pi's own default credential store (never another tool's). */
export function defaultPiAuthFile(env = process.env) {
  return env.PI_EVAL_AUTH_FILE || join(homedir(), '.pi', 'agent', 'auth.json');
}

/** Planner/executor ids and thinking levels for the Pi arms. */
export function piModels(cfg, { faux = false } = {}) {
  const pi = cfg.pi ?? {};
  const planner = faux ? pi.faux.planner : cfg.models.planner;
  const executor = faux ? pi.faux.executor : cfg.models.executor;
  return {
    planner: { provider: planner.provider, model: planner.id, thinking: pi.plannerThinking ?? 'high' },
    executor: { provider: executor.provider, model: executor.id, thinking: pi.executorThinking ?? 'medium' },
  };
}

/**
 * (Re)create the dedicated agent dir: no packages, no skills, no context files,
 * no prompt templates, no themes; only the extension config with the loop OFF
 * and, for real providers, a link to Pi's own credential store.
 */
export function prepareAgentDir({ dir, cfg, faux = false, authFile = defaultPiAuthFile() }) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ packages: [] }, null, 2) + '\n');
  const m = piModels(cfg, { faux });
  const pe = {
    enabled: false,
    planner: m.planner,
    executor: m.executor,
    bashGuard: cfg.pi?.bashGuard ?? 'allowlist',
    observeCommands: cfg.pi?.observeCommands ?? [],
    reviewEveryToolCalls: 0,
  };
  const configFile = join(dir, 'plan-execute.json');
  writeFileSync(configFile, JSON.stringify(pe, null, 2) + '\n');
  let auth = 'none';
  if (!faux && authFile && existsSync(authFile)) {
    // A link, not a copy: token refreshes write back to Pi's own store.
    symlinkSync(authFile, join(dir, 'auth.json'));
    auth = 'linked';
  }
  return { dir, configFile, models: m, auth };
}

/** The `pi` command line for one cell (both arms get the same flags). */
export function piArgs({ agentDir, sessionDir, telemetryPath, configFile, model, thinking, faux = false }) {
  const args = [
    '--mode', 'rpc',
    '--agent-dir', agentDir,
    '--session-dir', sessionDir,
    '--no-extensions', '-e', EXTENSION_ENTRY,
    '--no-skills', '--no-prompt-templates', '--no-themes', '--no-context-files',
    '--no-mcp', '--no-approve', '--offline',
    '--model', `${model.provider}/${model.model}`, '--thinking', thinking,
    '--plan-execute-config', configFile,
    '--plan-execute-telemetry', telemetryPath,
  ];
  if (faux) args.splice(args.indexOf('--no-skills'), 0, '-e', FAUX_PROVIDER);
  return args;
}

/** Environment for Pi: the caller's, minus anything that would steer Pi or the extension. */
export function piEnv(base, { pathPrepend = null, fauxScript = null } = {}) {
  const env = { ...base };
  for (const k of Object.keys(env)) {
    if (k.startsWith('PI_PLAN_EXECUTE_') || k.startsWith('PI_CODING_AGENT_') || k === 'NODE_TEST_CONTEXT' || k === 'NODE_OPTIONS') delete env[k];
  }
  if (pathPrepend) env.PATH = `${pathPrepend}:${env.PATH ?? ''}`;
  if (fauxScript) env.PI_PLAN_EXECUTE_FAUX_SCRIPT = fauxScript;
  return env;
}

/** `pi auth check` against the dedicated agent dir. */
export function authReady({ pi = 'pi', agentDir, provider, env = process.env }) {
  const r = spawnSync(pi, ['auth', 'check', '--provider', provider], { env: { ...env, PI_CODING_AGENT_DIR: agentDir }, encoding: 'utf8' });
  const out = `${r.stdout ?? ''}`.trim().split('\n').pop() ?? '';
  return { ready: out.trim() === 'ready', status: out.trim() || `exit ${r.status}` };
}

function readNew(file, offset) {
  if (!existsSync(file)) return [];
  const text = readFileSync(file).subarray(offset).toString('utf8');
  const out = [];
  for (const line of text.split('\n')) { if (!line.trim()) continue; try { out.push(JSON.parse(line)); } catch { /* torn */ } }
  return out;
}

/**
 * Drive one cell over RPC. Sends `activation` (if any) as its own prompt, then
 * `message`, and resolves once the extension has written `workflow_done` after
 * the message was sent and Pi has settled, or on timeout / failure.
 */
export function runPiRpc({ pi = 'pi', args, cwd, env, activation = null, message, telemetryPath, timeoutMs = 30 * 60 * 1000, log = () => {} }) {
  return new Promise((resolveRun) => {
    const offset = existsSync(telemetryPath) ? statSync(telemetryPath).size : 0;
    const child = spawn(pi, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    const out = { started_at: null, ended_at: null, exit: null, error: null, final_text: null, session_file: null, done_reason: null, notices: [], tool_calls: 0, activation_ok: activation ? null : true };
    const pending = new Map();
    let seq = 0, finished = false, messageSent = false, stderr = '';
    const send = (rec) => { try { child.stdin.write(JSON.stringify(rec) + '\n'); } catch { /* closed */ } };
    const request = (type, extra = {}) => new Promise((res) => {
      const id = `r${++seq}`;
      pending.set(id, res);
      send({ id, type, ...extra });
      setTimeout(() => { if (pending.has(id)) { pending.delete(id); res(null); } }, 10_000);
    });

    const finish = async (exit, error = null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      out.ended_at ??= new Date().toISOString();
      out.exit = exit;
      out.error = error;
      if (exit === 'timeout') { send({ id: 'abort', type: 'abort' }); await new Promise((r) => setTimeout(r, 3000)); }
      if (child.exitCode === null) {
        const text = await request('get_last_assistant_text');
        out.final_text = text?.data?.text ?? null;
        const state = await request('get_state');
        out.session_file = state?.data?.sessionFile ?? null;
        child.stdin.end();
        const kill = setTimeout(() => child.kill('SIGTERM'), 5000);
        await new Promise((r) => { if (child.exitCode !== null) r(); else child.on('exit', r); });
        clearTimeout(kill);
      }
      if (stderr.trim()) out.stderr_tail = stderr.trim().split('\n').slice(-5).map((l) => l.slice(0, 300));
      resolveRun(out);
    };
    const timer = setTimeout(() => finish('timeout', `no workflow_done after ${Math.round(timeoutMs / 1000)}s`), timeoutMs);

    const sendMessage = () => {
      messageSent = true;
      send({ id: 'task', type: 'prompt', message });
    };

    const onRecord = (r) => {
      if (r.type === 'response' && r.id && pending.has(r.id)) { const res = pending.get(r.id); pending.delete(r.id); res(r); return; }
      switch (r.type) {
        case 'response':
          if (r.id === 'activation') {
            if (!r.success) return finish('failed', `activation rejected: ${r.error}`);
            // The command answers synchronously; an error notice means it did not turn on.
            out.activation_ok = !out.notices.some((n) => n.type === 'error');
            if (!out.activation_ok) return finish('failed', 'activation reported an error');
            sendMessage();
          }
          if (r.id === 'task') {
            if (!r.success) return finish('failed', `prompt rejected: ${r.error}`);
            if (r.data?.disposition === 'handled') return finish('failed', 'the task message was consumed without a run');
          }
          break;
        case 'tool_execution_start':
          out.tool_calls += 1;
          break;
        case 'extension_ui_request':
          if (r.method === 'notify') { out.notices.push({ type: r.notifyType ?? 'info', text: String(r.message ?? '').slice(0, 200) }); log(`[notify:${r.notifyType ?? 'info'}] ${r.message}`); }
          if (['select', 'confirm', 'input', 'editor'].includes(r.method)) send({ type: 'extension_ui_response', id: r.id, cancelled: true });
          break;
        case 'agent_settled': {
          if (!messageSent) break;
          const done = readNew(telemetryPath, offset).filter((t) => t.type === 'workflow_done');
          if (done.length) { out.done_reason = done.at(-1).reason ?? null; finish('done'); }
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
        let line = buf.slice(0, nl); buf = buf.slice(nl + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (!line) continue;
        try { onRecord(JSON.parse(line)); } catch { /* not JSON */ }
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (d) => { stderr += d; if (stderr.length > 20000) stderr = stderr.slice(-20000); });
    child.on('error', (e) => finish('failed', `cannot start ${pi}: ${e.message}`));
    child.on('exit', (code) => { if (!finished) finish('failed', `pi exited early with code ${code}`); });

    out.started_at = new Date().toISOString();
    if (activation) send({ id: 'activation', type: 'prompt', message: activation });
    else sendMessage();
  });
}
