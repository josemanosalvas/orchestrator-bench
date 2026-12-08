// Shared helpers for the documentation ablation harness.
//
// Everything a run produces lives under the cache root (ABLATION_HOME, or
// ~/.cache/pi-orch-ablation resolved at run time), never inside a git
// repository. Nothing here knows which tasks or conditions an experiment uses.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, git, parseArgs, parseJsonl, sh } from '../../harness/lib/util.mjs';

export { cleanEnv, git, parseArgs, parseJsonl, sh };

export const ABLATION_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(ABLATION_DIR, '..', '..');

/** True when this module is the script node was started with. */
export const isMain = (url) => !!process.argv[1] && url === pathToFileURL(resolve(process.argv[1])).href;

export const under = (p, base) => p === base || p.startsWith(base.endsWith(sep) ? base : base + sep);

/** Cache root for all run data. Refuses a root inside this repository. */
export function cacheRoot(env = process.env) {
  const root = resolve(env.ABLATION_HOME || join(homedir(), '.cache', 'pi-orch-ablation'));
  if (under(root, REPO_ROOT)) throw new Error(`ABLATION_HOME must be outside the repository: ${root}`);
  return root;
}

/** Nearest directory at or above `dir` that holds a `.git` entry, or null. */
export function enclosingGitRepo(dir) {
  for (let d = resolve(dir); ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d;
    if (dirname(d) === d) return null;
  }
}

/** Fails unless `dir` (which need not exist yet) lies outside every git repository. */
export function assertOutsideGit(dir, what = 'directory') {
  const repo = enclosingGitRepo(dirname(resolve(dir)));
  if (repo) throw new Error(`${what} ${dir} is inside the git repository at ${repo}`);
}

const INSTRUCTION_NAMES = ['CLAUDE.md', 'CLAUDE.local.md', 'AGENTS.md', '.claude'];
// Inside the user config dir these would be read as memory or rules.
const USER_DIR_MEMORY = ['CLAUDE.md', 'AGENTS.md', 'rules'];

/**
 * Instruction files Claude Code could pick up from directories above `dir`
 * (exclusive). The user config dir (~/.claude or CLAUDE_CONFIG_DIR) is a
 * `.claude` directory in $HOME; it is reported only when it holds memory files.
 */
export function ancestorInstructionFiles(dir, env = process.env) {
  const userDir = resolve(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'));
  const found = [];
  for (let d = dirname(resolve(dir)); ; d = dirname(d)) {
    for (const n of INSTRUCTION_NAMES) {
      const p = join(d, n);
      if (!existsSync(p)) continue;
      if (p === userDir) continue;
      found.push(p);
    }
    if (dirname(d) === d) break;
  }
  for (const n of USER_DIR_MEMORY) if (existsSync(join(userDir, n))) found.push(join(userDir, n));
  return found;
}

export function assertNoAncestorInstructions(dir, env = process.env) {
  const found = ancestorInstructionFiles(dir, env);
  if (found.length) {
    throw new Error(`Claude Code would load instructions from outside the workspace:\n  ${found.join('\n  ')}\nMove the workspace or remove these first.`);
  }
}

/** Copy a tree, skipping any path segment named in `exclude`. */
export function copyTree(src, dst, { exclude = ['node_modules'] } = {}) {
  const skip = new Set(exclude);
  mkdirSync(dirname(dst), { recursive: true });
  cpSync(src, dst, {
    recursive: true,
    verbatimSymlinks: true,
    filter: (p) => !relative(src, p).split(sep).some((s) => skip.has(s)),
  });
}

// ---------------------------------------------------------------------------
// Dependencies: one `npm ci` per lockfile, copied into every workspace.

export function lockHash(workspace) {
  const lock = join(workspace, 'package-lock.json');
  if (!existsSync(lock)) return null;
  const h = createHash('sha256');
  h.update(readFileSync(join(workspace, 'package.json')));
  h.update(readFileSync(lock));
  h.update(process.version);
  return h.digest('hex').slice(0, 16);
}

/** Installs the workspace's dev dependencies into the cache once; returns the cached node_modules or null. */
export function ensureDeps(workspace, root = cacheRoot()) {
  const hash = lockHash(workspace);
  if (!hash) return null;
  const dir = join(root, 'deps', hash);
  const nm = join(dir, 'node_modules');
  if (existsSync(join(dir, '.complete'))) return nm;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const f of ['package.json', 'package-lock.json']) cpSync(join(workspace, f), join(dir, f));
  const r = sh('npm', ['ci', '--no-audit', '--no-fund', '--include=dev'], { cwd: dir, env: cleanEnv() });
  if (r.code !== 0) throw new Error(`npm ci failed in ${dir}:\n${r.stderr.slice(-2000)}`);
  writeFileSync(join(dir, '.complete'), new Date().toISOString() + '\n');
  return nm;
}

/** Copies the cached node_modules into `workspace` (a full copy, so a run cannot alter the cache). */
export function installDeps(workspace, root = cacheRoot()) {
  const nm = ensureDeps(workspace, root);
  if (!nm) return null;
  const dst = join(workspace, 'node_modules');
  rmSync(dst, { recursive: true, force: true });
  cpSync(nm, dst, { recursive: true, verbatimSymlinks: true });
  return lockHash(workspace);
}

// ---------------------------------------------------------------------------
// Workspace git state.

/** The single root commit of a snapshot workspace. */
export function baseCommit(workspace) {
  const roots = git(workspace, ['rev-list', '--max-parents=0', 'HEAD']).stdout.trim().split('\n').filter(Boolean);
  if (roots.length !== 1) throw new Error(`expected one root commit in ${workspace}, found ${roots.length}`);
  return roots[0];
}

/** Full change against the base commit, new and deleted files included, as a binary-safe patch. */
export function workspacePatch(workspace, base = baseCommit(workspace)) {
  const env = { ...cleanEnv(), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  git(workspace, ['add', '-A'], { env });
  return git(workspace, ['diff', '--cached', '--binary', '--no-color', '--no-ext-diff', '--full-index', base], { env }).stdout;
}

// ---------------------------------------------------------------------------
// Claude Code: isolation and stream-json parsing.

/**
 * Tools given to a run unless --tools overrides. Claude Code's own "default"
 * set also holds ListAgents and SendMessage (which reach the owner's other
 * local sessions), RemoteTrigger, Cron*, PushNotification and other tools
 * that act outside the workspace, so the default here is the coding set.
 */
export const DEFAULT_TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'NotebookEdit'];
/** Network tools, denied in every run whatever --tools says (the model API is the only network a run may use). */
export const DENIED_TOOLS = ['WebFetch', 'WebSearch'];

/** Variables passed to the child from the parent environment; everything else (CLAUDE_CODE_*, sockets, tokens) is dropped. */
const PASS_ENV = ['PATH', 'HOME', 'USER', 'LOGNAME', 'LANG', 'LC_ALL', 'SHELL', 'TMPDIR', 'TZ'];

/** Environment for an isolated run: an allowlist of the parent's variables plus the isolation switches. */
export function isolatedEnv(parent = process.env) {
  const env = {};
  for (const k of PASS_ENV) if (parent[k] != null) env[k] = parent[k];
  return {
    ...env,
    TERM: 'dumb',
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    DISABLE_AUTOUPDATER: '1',
    // The agent's own git must not read the owner's ~/.gitconfig (name, e-mail, aliases, hooks path).
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
}

/**
 * Arguments for an isolated headless run. The prompt is passed on stdin.
 * - --setting-sources project,local: no user settings (plugins, hooks, permissions, env).
 * - --strict-mcp-config with an empty config: no MCP servers, claude.ai connectors included.
 * - --disable-slash-commands: no skills or commands, user or bundled.
 * - --no-session-persistence: nothing written to ~/.claude/projects; the stream is the transcript.
 * - --disallowedTools WebFetch,WebSearch: no network tools, even with --tools default.
 */
export function isolatedArgs({ model, effort, tools = DEFAULT_TOOLS, permissionMode = 'bypassPermissions', maxBudgetUsd = null } = {}) {
  const args = [
    '-p', '--output-format', 'stream-json', '--verbose',
    '--setting-sources', 'project,local',
    '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--permission-mode', permissionMode,
    '--permission-prompts', 'none',
    '--tools', Array.isArray(tools) ? tools.join(',') : tools,
    // One comma-separated value: the flag is variadic and would swallow later arguments.
    '--disallowedTools', DENIED_TOOLS.join(','),
  ];
  if (model) args.push('--model', model);
  if (effort) args.push('--effort', effort);
  if (maxBudgetUsd != null) args.push('--max-budget-usd', String(maxBudgetUsd));
  return args;
}

/** Expands a leading `~/` (and `$HOME/`) to the home directory at run time. */
export const expandHome = (p) => resolve(String(p).replace(/^(~|\$HOME|\$\{HOME\})(?=\/|$)/, homedir()));

/** The masks that exist now: bwrap can only mount a tmpfs over an existing directory, so the others are skipped. */
export const mountedMasks = (mask = []) => mask.map(expandHome).filter((m) => existsSync(m));

/**
 * bwrap arguments that start a command in a mount namespace where the whole
 * filesystem is as it is, except each directory in `mask` is replaced by an
 * empty tmpfs, and `keep` (the workspace) is bound back on top. The default
 * Claude config directory and the system are left as they are. Masks are
 * taken from the caller (an option or prereg.json), never from this file.
 * Every mask is mounted as given: filter with mountedMasks once and record
 * that same list (run-replicate.mjs containment).
 */
export function bwrapArgs({ mask = [], keep = [], cwd }) {
  const args = ['--dev-bind', '/', '/', '--die-with-parent'];
  const userDir = resolve(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'));
  for (const m of mask.map(expandHome)) {
    if (under(userDir, m)) throw new Error(`mask ${m} would hide the Claude config directory`);
    args.push('--tmpfs', m);
  }
  for (const k of keep.map((x) => resolve(x))) args.push('--bind', k, k);
  if (cwd) args.push('--chdir', resolve(cwd));
  return args;
}

/** Splits a stream-json transcript into its init event, result event and everything else. */
export function parseStream(text) {
  const events = parseJsonl(text);
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init') ?? null;
  const result = events.findLast((e) => e.type === 'result') ?? null;
  return { events, init, result };
}

/** Problems with an init event, measured against what an isolated run may load. */
export function isolationProblems(init, { tools = DEFAULT_TOOLS, allowedPlugins = /@builtin$/ } = {}) {
  if (!init) return ['no init event in the transcript'];
  const p = [];
  const want = new Set(Array.isArray(tools) ? tools : String(tools).split(',').filter(Boolean));
  const extra = (init.tools ?? []).filter((t) => !want.has(t));
  if (extra.length) p.push(`unexpected tools: ${extra.join(', ')}`);
  const denied = (init.tools ?? []).filter((t) => DENIED_TOOLS.includes(t));
  if (denied.length) p.push(`network tools available: ${denied.join(', ')}`);
  if ((init.mcp_servers ?? []).length) p.push(`MCP servers loaded: ${init.mcp_servers.map((s) => s.name ?? s).join(', ')}`);
  if ((init.skills ?? []).length) p.push(`skills loaded: ${init.skills.join(', ')}`);
  if ((init.slash_commands ?? []).length) p.push(`slash commands loaded: ${init.slash_commands.join(', ')}`);
  const plugins = (init.plugins ?? []).filter((x) => !allowedPlugins.test(x.source ?? ''));
  if (plugins.length) p.push(`non-builtin plugins loaded: ${plugins.map((x) => x.source ?? x.name).join(', ')}`);
  if (init.apiKeySource && init.apiKeySource !== 'none') p.push(`API key source ${init.apiKeySource} (expected the default OAuth login)`);
  return p;
}

/** What the init event says was loaded, without session ids or paths. */
export function initSummary(init) {
  if (!init) return null;
  return {
    claude_code_version: init.claude_code_version ?? null,
    model: init.model ?? null,
    permissionMode: init.permissionMode ?? null,
    tools: init.tools ?? [],
    mcp_servers: init.mcp_servers ?? [],
    skills: init.skills ?? [],
    slash_commands: init.slash_commands ?? [],
    plugins: (init.plugins ?? []).map((x) => x.source ?? x.name),
    agents: init.agents ?? [],
    output_style: init.output_style ?? null,
    apiKeySource: init.apiKeySource ?? null,
  };
}

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function writeJson(file, value, mode) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n', mode ? { mode } : undefined);
}

/** Lists files under `dir` (relative paths), skipping `.git` and node_modules. */
export function listFiles(dir, skip = new Set(['.git', 'node_modules'])) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (skip.has(e.name)) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(relative(dir, p));
    }
  };
  if (existsSync(dir) && statSync(dir).isDirectory()) walk(dir);
  return out.sort();
}

/** Replaces the home directory with `~` for messages and records kept in the cache. */
export const tildify = (s) => (typeof s === 'string' ? s.split(homedir()).join('~') : s);

/** Prints usage and exits when --help is given or a required argument is missing. */
export function usage(text, args, required = []) {
  const missing = required.filter((k) => (k.startsWith('_') ? args._[Number(k.slice(1))] == null : args[k] == null));
  if (args.help || missing.length) {
    const out = args.help ? console.log : console.error;
    out(text.trim());
    if (!args.help) out(`\nmissing: ${missing.map((k) => (k.startsWith('_') ? `<arg ${Number(k.slice(1)) + 1}>` : `--${k}`)).join(', ')}`);
    process.exit(args.help ? 0 : 64);
  }
}
