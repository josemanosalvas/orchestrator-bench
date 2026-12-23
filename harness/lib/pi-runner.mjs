// Pi runner pieces: the isolated agent dir, the command line, and one RPC
// session that sends the cell's input and waits for the workflow-done marker.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  accessSync,
  constants as fsConstants,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import { extensionPaths } from './extension.mjs';

/** Pi's own default credential store (never another tool's). */
export function defaultPiAuthFile(env = process.env) {
  return env.PI_EVAL_AUTH_FILE || join(homedir(), '.pi', 'agent', 'auth.json');
}

/**
 * Planner/executor ids and thinking levels for a Pi arm: the arm's own `planner`,
 * `executor`, `plannerThinking` and `executorThinking` when it sets them, else the
 * shared `models` and `pi` settings.
 */
export function piModels(cfg, { faux = false, arm = null } = {}) {
  const pi = cfg.pi ?? {};
  const planner = faux ? pi.faux.planner : (arm?.planner ?? cfg.models.planner);
  const executor = faux ? pi.faux.executor : (arm?.executor ?? cfg.models.executor);
  return {
    planner: {
      provider: planner.provider,
      model: planner.id,
      thinking: arm?.plannerThinking ?? pi.plannerThinking ?? 'high',
    },
    executor: {
      provider: executor.provider,
      model: executor.id,
      thinking: arm?.executorThinking ?? pi.executorThinking ?? 'medium',
    },
  };
}

/**
 * The extension settings of an arm's cells: the shared `pi.bashGuard`, unless the
 * arm's `extension` block sets its own guard, review setting or prompt files.
 */
export function armExtensionSettings(cfg, arm = null) {
  const ext = arm?.extension ?? {};
  const out = { bashGuard: ext.bashGuard ?? cfg.pi?.bashGuard ?? 'allowlist' };
  if (ext.review) out.review = ext.review;
  if (ext.plannerPromptPath) out.plannerPromptPath = ext.plannerPromptPath;
  if (ext.executorPromptPath) out.executorPromptPath = ext.executorPromptPath;
  return out;
}

/**
 * Text of an arm's prompt files, as the extension will use it (trimmed). Throws
 * when one is missing, unreadable or empty, so a cell never runs on the built-in
 * prompt by accident.
 */
export function armPromptTexts(settings) {
  const out = {};
  for (const [role, key] of [
    ['planner', 'plannerPromptPath'],
    ['executor', 'executorPromptPath'],
  ]) {
    if (!settings[key]) continue;
    let text;
    try {
      text = readFileSync(settings[key], 'utf8').trim();
    } catch (e) {
      throw new Error(`${key}: cannot read ${settings[key]}: ${e.message}`);
    }
    if (!text) throw new Error(`${key}: ${settings[key]} is empty`);
    out[role] = text;
  }
  return out;
}

export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

/** Replace every occurrence of the given texts with a marker naming the text's hash. */
export function redactText(text, texts) {
  return texts.filter(Boolean).reduce((s, t) => s.split(t).join(`[custom prompt sha256:${sha256(t)}]`), text);
}

/**
 * Replace every occurrence of the given texts in a Pi session file's string
 * values with a marker naming the text's hash, so a custom prompt never lands in
 * the results directory. Lines that are not JSON are dropped.
 */
export function redactPiSession(sessionText, texts) {
  const secrets = texts.filter(Boolean);
  if (!secrets.length) return sessionText;
  const scrub = (v) => {
    if (typeof v === 'string') return redactText(v, secrets);
    if (Array.isArray(v)) return v.map(scrub);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x)]));
    return v;
  };
  const out = [];
  for (const line of sessionText.split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.stringify(scrub(JSON.parse(line))));
    } catch {
      /* torn line: dropped */
    }
  }
  return out.join('\n') + (out.length ? '\n' : '');
}

/**
 * The record's `variant` block: which arm, guard and prompts ran. Guard and
 * prompts as the extension reported them at load (`session_config` telemetry),
 * falling back to the configured settings; hashes only, never a path or text.
 * `review` is absent when neither the extension nor the arm names one.
 * `envVersion` is the shared `pi.env_version` label of config/arms.json.
 */
export function piVariant({ arm, settings, telemetryText, envVersion = null }) {
  let reported = null;
  for (const line of (telemetryText ?? '').split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (r.type === 'session_config') reported = r;
    } catch {
      /* torn */
    }
  }
  const prompt = (role, key) => {
    const r = reported?.[`${role}Prompt`];
    return { custom: r ? r.custom === true : !!settings[key], sha256: r?.hash ?? null };
  };
  const review = reported?.review ?? settings.review;
  return {
    arm: arm.id,
    bash_guard: reported?.bashGuard ?? settings.bashGuard,
    ...(review ? { review } : {}),
    planner_prompt: prompt('planner', 'plannerPromptPath'),
    executor_prompt: prompt('executor', 'executorPromptPath'),
    prompt_version: arm.prompt_version ?? null,
    env_version: envVersion ?? null,
    reported: reported != null,
  };
}

/** Programs Pi's `grep` and `find` tools run (Pi looks in the agent dir's `bin/`, empty here, then on `PATH`). */
export const SEARCH_TOOLS = ['rg', 'fd'];

/**
 * Whether each of Pi's search programs resolves to an executable file on the
 * given `PATH` value: `{ rg: boolean, fd: boolean }`. Booleans only, so the
 * record never holds a path.
 */
export function searchToolsOnPath(pathValue = process.env.PATH ?? '') {
  const dirs = String(pathValue)
    .split(delimiter)
    .filter((d) => d && isAbsolute(d));
  const found = (name) =>
    dirs.some((d) => {
      const f = join(d, name);
      try {
        if (!statSync(f).isFile()) return false;
        accessSync(f, fsConstants.X_OK);
        return true;
      } catch {
        return false;
      }
    });
  return Object.fromEntries(SEARCH_TOOLS.map((t) => [t, found(t)]));
}

/**
 * Pi's `models.json` for the models an arm uses that Pi's bundled catalogue lacks
 * (`pi.extraModels` of config/arms.json), or null when it uses none.
 */
export function extraModelsFile(cfg, { planner, executor }, arm = null) {
  const providers = {};
  for (const m of arm?.protocol === false ? [planner] : [planner, executor]) {
    const entry = cfg.pi?.extraModels?.[m.provider]?.find((x) => x.id === m.model);
    if (!entry) continue;
    const models = (providers[m.provider] ??= { models: [] }).models;
    if (!models.includes(entry)) models.push(entry);
  }
  return Object.keys(providers).length ? { providers } : null;
}

/**
 * (Re)create the dedicated agent dir: no packages, no skills, no context files,
 * no prompt templates, no themes; only the extension config with the loop OFF
 * (with the arm's extension settings, if any), the arm's models that Pi's
 * catalogue lacks and, for real providers, a link to Pi's own credential store.
 */
export function prepareAgentDir({
  dir,
  cfg,
  faux = false,
  authFile = defaultPiAuthFile(),
  arm = null,
  observeCommands = [],
}) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ packages: [] }, null, 2) + '\n');
  const m = piModels(cfg, { faux, arm });
  const extension = armExtensionSettings(cfg, arm);
  const pe = {
    enabled: false,
    planner: m.planner,
    executor: m.executor,
    bashGuard: extension.bashGuard,
    observeCommands: [...(cfg.pi?.observeCommands ?? []), ...observeCommands],
    ...(extension.review ? { review: extension.review } : {}),
    reviewEveryToolCalls: 0,
    ...(extension.plannerPromptPath ? { plannerPromptPath: extension.plannerPromptPath } : {}),
    ...(extension.executorPromptPath ? { executorPromptPath: extension.executorPromptPath } : {}),
  };
  const configFile = join(dir, 'plan-execute.json');
  writeFileSync(configFile, JSON.stringify(pe, null, 2) + '\n');
  const extra = extraModelsFile(cfg, m, arm);
  if (extra) writeFileSync(join(dir, 'models.json'), JSON.stringify(extra, null, 2) + '\n');
  let auth = 'none';
  if (!faux && authFile && existsSync(authFile)) {
    // A link, not a copy: token refreshes write back to Pi's own store.
    symlinkSync(authFile, join(dir, 'auth.json'));
    auth = 'linked';
  }
  return { dir, configFile, models: m, auth, extension };
}

/**
 * The `pi` command line for one cell (both arms get the same flags). The
 * extension and, for a faux run, its test provider come from the checkout
 * PI_ORCHESTRATOR_MODE_DIR names (`extension`: lib/extension.mjs extensionPaths);
 * without one this throws ExtensionNotFound.
 */
export function piArgs({
  agentDir,
  sessionDir,
  telemetryPath,
  configFile,
  model,
  thinking,
  faux = false,
  extension = extensionPaths(process.env, { need: 'a Pi run' }),
}) {
  const args = [
    '--mode',
    'rpc',
    '--agent-dir',
    agentDir,
    '--session-dir',
    sessionDir,
    '--no-extensions',
    '-e',
    extension.entry,
    '--no-skills',
    '--no-prompt-templates',
    '--no-themes',
    '--no-context-files',
    '--no-mcp',
    '--no-approve',
    '--offline',
    '--model',
    `${model.provider}/${model.model}`,
    '--thinking',
    thinking,
    '--plan-execute-config',
    configFile,
    '--plan-execute-telemetry',
    telemetryPath,
  ];
  if (faux) args.splice(args.indexOf('--no-skills'), 0, '-e', extension.fauxProvider);
  return args;
}

/**
 * Caller variables piEnv removes: every name with one of these prefixes, and these names.
 * Frozen, lists included.
 * @type {Readonly<{ prefixes: readonly string[], names: readonly string[] }>}
 */
export const PI_ENV_REMOVED = Object.freeze({
  prefixes: Object.freeze(['PI_PLAN_EXECUTE_', 'PI_CODING_AGENT_']),
  names: Object.freeze(['NODE_TEST_CONTEXT', 'NODE_OPTIONS']),
});

/** Environment for Pi: the caller's, minus anything that would steer Pi or the extension. */
export function piEnv(base, { pathPrepend = null, fauxScript = null } = {}) {
  const env = { ...base };
  for (const k of Object.keys(env)) {
    if (PI_ENV_REMOVED.prefixes.some((p) => k.startsWith(p)) || PI_ENV_REMOVED.names.includes(k)) delete env[k];
  }
  if (pathPrepend) env.PATH = `${pathPrepend}:${env.PATH ?? ''}`;
  if (fauxScript) env.PI_PLAN_EXECUTE_FAUX_SCRIPT = fauxScript;
  return env;
}

/** `pi auth check` against the dedicated agent dir. */
export function authReady({ pi = 'pi', agentDir, provider, env = process.env }) {
  const r = spawnSync(pi, ['auth', 'check', '--provider', provider], {
    env: { ...env, PI_CODING_AGENT_DIR: agentDir },
    encoding: 'utf8',
  });
  const out = `${r.stdout ?? ''}`.trim().split('\n').pop() ?? '';
  return { ready: out.trim() === 'ready', status: out.trim() || `exit ${r.status}` };
}

function readNew(file, offset) {
  if (!existsSync(file)) return [];
  const text = readFileSync(file).subarray(offset).toString('utf8');
  const out = [];
  for (const line of text.split('\n')) {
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
 * Drive one cell over RPC. Sends `activation` (if any) as its own prompt, then
 * `message`, and resolves once the extension has written `workflow_done` after
 * the message was sent and Pi has settled, or on timeout / failure.
 * `onFinalReview` is called once, when the extension's final review starts: the
 * planner's first request is only just going out, so the work tree is still as
 * the executor left it. It must be synchronous. Pi does not wait for it: the
 * callback gets a function that tells whether the corrections have started since.
 */
export function runPiRpc({
  pi = 'pi',
  args,
  cwd,
  env,
  activation = null,
  message,
  telemetryPath,
  timeoutMs = 30 * 60 * 1000,
  onFinalReview = null,
  log = () => {},
}) {
  return new Promise((resolveRun) => {
    const offset = existsSync(telemetryPath) ? statSync(telemetryPath).size : 0;
    const child = spawn(pi, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    const out = {
      started_at: null,
      ended_at: null,
      exit: null,
      error: null,
      final_text: null,
      session_file: null,
      done_reason: null,
      notices: [],
      tool_calls: 0,
      activation_ok: activation ? null : true,
    };
    const pending = new Map();
    let seq = 0,
      finished = false,
      messageSent = false,
      finalReviewSeen = false,
      stderr = '';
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

    const finish = async (exit, error = null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      out.ended_at ??= new Date().toISOString();
      out.exit = exit;
      out.error = error;
      if (exit === 'timeout') {
        send({ id: 'abort', type: 'abort' });
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (child.exitCode === null) {
        const text = await request('get_last_assistant_text');
        out.final_text = text?.data?.text ?? null;
        const state = await request('get_state');
        out.session_file = state?.data?.sessionFile ?? null;
        child.stdin.end();
        const kill = setTimeout(() => child.kill('SIGTERM'), 5000);
        await new Promise((r) => {
          if (child.exitCode !== null) r();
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
    const timer = setTimeout(
      () => finish('timeout', `no workflow_done after ${Math.round(timeoutMs / 1000)}s`),
      timeoutMs,
    );

    const sendMessage = () => {
      messageSent = true;
      send({ id: 'task', type: 'prompt', message });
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
            sendMessage();
          }
          if (r.id === 'task') {
            if (!r.success) return finish('failed', `prompt rejected: ${r.error}`);
            if (r.data?.disposition === 'handled')
              return finish('failed', 'the task message was consumed without a run');
          }
          break;
        case 'tool_execution_start':
          out.tool_calls += 1;
          break;
        case 'extension_ui_request':
          if (r.method === 'notify') {
            out.notices.push({ type: r.notifyType ?? 'info', text: String(r.message ?? '').slice(0, 200) });
            log(`[notify:${r.notifyType ?? 'info'}] ${r.message}`);
          }
          if (['select', 'confirm', 'input', 'editor'].includes(r.method))
            send({ type: 'extension_ui_response', id: r.id, cancelled: true });
          break;
        case 'agent_start':
          // The extension writes the transition before it starts the review's run.
          if (!onFinalReview || finalReviewSeen) break;
          if (!readNew(telemetryPath, offset).some((t) => t.type === 'transition' && t.trigger === 'final')) break;
          finalReviewSeen = true;
          // The extension writes this transition too before the executor's run starts.
          onFinalReview(() => {
            const transitions = readNew(telemetryPath, offset).filter((t) => t.type === 'transition');
            return transitions
              .slice(transitions.findIndex((t) => t.trigger === 'final'))
              .some((t) => t.to === 'execute');
          });
          break;
        case 'agent_settled': {
          if (!messageSent) break;
          const done = readNew(telemetryPath, offset).filter((t) => t.type === 'workflow_done');
          if (done.length) {
            out.done_reason = done.at(-1).reason ?? null;
            finish('done');
          }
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
    child.on('exit', (code) => {
      if (!finished) finish('failed', `pi exited early with code ${code}`);
    });

    out.started_at = new Date().toISOString();
    if (activation) send({ id: 'activation', type: 'prompt', message: activation });
    else sendMessage();
  });
}
