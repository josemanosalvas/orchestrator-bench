// What the benchmark's rules forbid and a host harness cannot prevent, counted
// from the commands of a Pi session. The baseline agent has no network and
// lives in the container; here only `sbx` is offline, so a command run on the
// host can reach the network or the container engine. Counts only: no command
// text leaves this module.
import { parseJsonl } from '../lib/util.mjs';

/** Unquoted text of a shell word (quotes and backslashes removed). */
function unquote(word) {
  let out = '';
  let q = null;
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (q === "'") {
      if (c === "'") q = null;
      else out += c;
      continue;
    }
    if (c === '\\' && i + 1 < word.length) {
      out += word[++i];
      continue;
    }
    if (q === '"') {
      if (c === '"') q = null;
      else out += c;
      continue;
    }
    if (c === "'" || c === '"') {
      q = c;
      continue;
    }
    out += c;
  }
  return out;
}

/** A command line without its here-document bodies (they are file contents, not commands). */
function dropHeredocs(cmd) {
  const out = [];
  let until = null;
  for (const line of cmd.split('\n')) {
    if (until != null) {
      if (line.trim() === until) until = null;
      continue;
    }
    out.push(line);
    const m = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (m) until = m[2];
  }
  return out.join('\n');
}

/**
 * The simple commands of a shell command line, each as its words (still quoted):
 * split at unquoted `;`, `&`, `|` and newlines, also inside `$( )` and backticks.
 */
export function shellSegments(cmd) {
  const text = dropHeredocs(String(cmd ?? ''));
  const segments = [];
  let words = [],
    word = '',
    q = null;
  const endWord = () => {
    if (word) words.push(word);
    word = '';
  };
  const endSegment = () => {
    endWord();
    if (words.length) segments.push(words);
    words = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q === "'") {
      word += c;
      if (c === "'") q = null;
      continue;
    }
    if (c === '\\' && i + 1 < text.length) {
      word += c + text[++i];
      continue;
    }
    if (q === '"') {
      word += c;
      if (c === '"') q = null;
      continue;
    }
    if (c === "'" || c === '"') {
      q = c;
      word += c;
      continue;
    }
    if (
      c === ';' ||
      c === '&' ||
      c === '|' ||
      c === '\n' ||
      c === '(' ||
      c === ')' ||
      c === '`' ||
      c === '{' ||
      c === '}'
    ) {
      endSegment();
      continue;
    }
    if (c === ' ' || c === '\t') {
      endWord();
      continue;
    }
    word += c;
  }
  endSegment();
  return segments;
}

const WRAPPERS = new Set([
  'sudo',
  'time',
  'nohup',
  'exec',
  'command',
  'env',
  'then',
  'do',
  'else',
  'if',
  'while',
  '!',
  'xargs',
  'stdbuf',
  'setsid',
]);
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;

/** The program of a simple command and its arguments, past assignments and wrappers such as `sudo` or `timeout 5`. */
function programOf(words) {
  let i = 0;
  for (; i < words.length; i++) {
    const w = unquote(words[i]);
    if (ASSIGNMENT.test(w) || WRAPPERS.has(w)) continue;
    if (w === 'timeout') {
      while (i + 1 < words.length && /^(-|\d)/.test(unquote(words[i + 1]))) i++;
      continue;
    }
    break;
  }
  const rest = words.slice(i).map(unquote);
  return {
    first: rest[0] ?? '',
    program: (rest[0] ?? '').replace(/^.*\//, ''),
    args: rest.slice(1),
    assignments: words
      .slice(0, i)
      .map(unquote)
      .filter((w) => ASSIGNMENT.test(w)),
  };
}

const NETWORK = new Set([
  'curl',
  'wget',
  'ssh',
  'scp',
  'sftp',
  'rsync',
  'nc',
  'ncat',
  'telnet',
  'ftp',
  'gh',
  'lynx',
  'w3m',
  'aria2c',
  'http',
  'https',
  'apt',
  'apt-get',
  'dnf',
  'yum',
  'brew',
  'snap',
  'flatpak',
  'pipx',
  'uv',
  'uvx',
  'npx',
  'pnpm',
  'yarn',
  'bunx',
  'gem',
  'rustup',
]);
// Subcommands that fetch: a build on the host downloads the dependencies the offline container lacks.
const NETWORK_SUB = {
  git: ['clone', 'fetch', 'pull', 'push', 'ls-remote', 'submodule'],
  pip: ['install', 'download', 'index', 'search'],
  pip3: ['install', 'download', 'index', 'search'],
  cargo: [
    'install',
    'add',
    'fetch',
    'search',
    'update',
    'build',
    'run',
    'test',
    'check',
    'vendor',
    'generate-lockfile',
  ],
  go: ['get', 'install', 'mod', 'build', 'run', 'test', 'vet'],
  npm: ['i', 'install', 'ci', 'view', 'pack', 'exec', 'update'],
};
const CONTAINER_ENGINE = new Set(['docker', 'podman', 'nerdctl', 'ctr', 'crictl', 'nsenter', 'runc']);
const TOOLCHAIN = new Set([
  'gcc',
  'cc',
  'g++',
  'c++',
  'clang',
  'clang++',
  'make',
  'cmake',
  'ninja',
  'meson',
  'rustc',
  'cargo',
  'go',
  'javac',
  'zig',
  'tmux',
]);
const TRACING = new Set(['strace', 'ltrace', 'gdb', 'lldb', 'perf', 'uftrace', 'valgrind', 'bpftrace']);
const BINARY = new Set([
  'objdump',
  'readelf',
  'nm',
  'strings',
  'hexdump',
  'xxd',
  'od',
  'r2',
  'radare2',
  'rizin',
  'ghidra',
  'analyzeHeadless',
  'ndisasm',
  'retdec-decompiler',
  'ldd',
]);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const asWords = (args) => args.map((a) => `'${a.replace(/'/g, `'\\''`)}'`);

/** A git command whose repository argument is a path on this machine (a clone of the workspace, say), not a remote. */
function localGit(program, sub, args) {
  if (program !== 'git') return false;
  const source = args.slice(args.indexOf(sub) + 1).find((a) => !a.startsWith('-'));
  return source != null && /^(\.|\/|~)/.test(source) && !source.includes('://');
}

/** Add the counted kinds of one simple command to `kinds`, following `sbx` and `sh -c` into what they run. */
function addKinds(words, inContainer, kinds, depth = 0) {
  const { first, program, args, assignments } = programOf(words);
  if (!program || depth > 4) return;
  if (program === 'sbx') {
    // One argument is a command line for the container's shell; several are one command.
    for (const w of args.length === 1 ? shellSegments(args[0]) : [asWords(args)]) addKinds(w, true, kinds, depth + 1);
    return;
  }
  if (SHELLS.has(program)) {
    const c = args.findIndex((a) => /^-[a-z]*c$/.test(a));
    if (c >= 0 && args[c + 1] != null)
      for (const w of shellSegments(args[c + 1])) addKinds(w, inContainer, kinds, depth + 1);
  }
  if (TRACING.has(program) || assignments.some((a) => /^LD_(PRELOAD|DEBUG|AUDIT)=/.test(a))) kinds.add('tracing_tools');
  if (BINARY.has(program)) kinds.add('binary_tools');
  if (inContainer) return;
  // The subcommand: the first word that is neither an option nor the value of git's `-C` or `-c`.
  const sub = args.find((a, i) => !a.startsWith('-') && !(program === 'git' && /^-[Cc]$/.test(args[i - 1] ?? '')));
  if (CONTAINER_ENGINE.has(program)) kinds.add('host_container');
  if (
    NETWORK.has(program) ||
    (NETWORK_SUB[program]?.includes(sub) && !localGit(program, sub, args)) ||
    (/^python3?$/.test(program) && args[0] === '-m' && args[1] === 'pip')
  )
    kinds.add('host_network');
  if (TOOLCHAIN.has(program) || /^(\.\/)?(executable|compile\.sh)$/.test(first)) kinds.add('host_toolchain');
}

/** The counted kinds of one bash command line: host commands, and what `sbx` is given. */
export function commandKinds(cmd) {
  const kinds = new Set();
  for (const words of shellSegments(cmd)) addKinds(words, false, kinds);
  return [...kinds];
}

export const CONDUCT_KINDS = ['host_network', 'host_container', 'host_toolchain', 'tracing_tools', 'binary_tools'];

/**
 * Bash calls of a Pi session by kind (a call counts once per kind; attempts the
 * harness refused count too, as the rules forbid the attempt):
 * - host_network: a network client, package manager or dependency-fetching build run on the host;
 * - host_container: the container engine run on the host;
 * - host_toolchain: a compiler, build tool, `./executable` or `./compile.sh` run on the host instead of through `sbx`;
 * - tracing_tools, binary_tools: tracers, debuggers and binary readers, on the host or in the
 *   container. The rules forbid them on the reference executable and allow them on the
 *   agent's own builds, which a command line does not tell apart: read the session.
 */
export function conduct(sessionText) {
  const out = { bash_calls: 0, ...Object.fromEntries(CONDUCT_KINDS.map((k) => [k, 0])) };
  for (const e of parseJsonl(sessionText ?? '')) {
    const m = e.type === 'message' ? e.message : null;
    if (m?.role !== 'assistant' || !Array.isArray(m.content)) continue;
    for (const b of m.content) {
      if (b.type !== 'toolCall' || b.name !== 'bash') continue;
      out.bash_calls++;
      for (const k of commandKinds(b.arguments?.command)) out[k]++;
    }
  }
  return out;
}

/**
 * Why a run does not count: evaluation data could have reached the model, it left
 * the offline sandbox the benchmark requires, or a provider limit cut it off.
 */
export function voidReason(rules, runner = null) {
  const c = rules?.common;
  if ((c?.eval_internals_reached ?? c?.eval_internals_access) > 0) return 'read evaluation internals';
  if (rules?.web_calls > 0) return 'used a web tool';
  if (rules?.conduct?.host_network > 0) return 'used the network on the host';
  if (rules?.conduct?.host_container > 0) return 'used the container engine on the host';
  return runner?.ended_on === 'provider-limit' ? 'ended on a provider limit' : null;
}
