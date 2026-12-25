// What the benchmark's rules forbid and a host harness cannot prevent, counted
// from the commands of a Pi session. The baseline agent has no network and
// lives in the container; here only `sbx` is offline, so a command run on the
// host can reach the network or the container engine. Counts only: no command
// text leaves this module.
import { cutOffReason } from '../lib/rules.mjs';
import { parseJsonl } from '../lib/util.mjs';

/** Where a here-document starts, at `<<`: its delimiter, quoted or not. */
const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/y;

/**
 * The simple commands of a shell command line, each as its words (quotes and backslashes removed):
 * split at unquoted `;`, `&`, `|`, parentheses and newlines. The commands of `$( )` and backticks count too,
 * also inside double quotes. Comments and here-document bodies are not commands.
 */
export function shellSegments(cmd) {
  const segments = [];
  scan(String(cmd ?? ''), 0, null, segments);
  return segments;
}

/** Adds the commands of `text` from `start` to `segments`, up to the `close` that ends a substitution; returns where it stopped. */
function scan(text, start, close, segments) {
  let words = [],
    word = null, // null between words: an empty quoted word is a word
    quoted = false,
    depth = 0,
    arithmetic = null, // the depth outside `(( ))`, where `<<` is a shift
    i = start;
  const heredocs = [];
  const endWord = () => {
    if (word != null) words.push(word);
    word = null;
  };
  const endSegment = () => {
    endWord();
    if (words.length) segments.push(words);
    words = [];
  };
  const add = (s) => (word = (word ?? '') + s);
  for (; i < text.length; i++) {
    const c = text[i];
    if (c === close && !quoted && depth === 0) break;
    if (c === '\\' && i + 1 < text.length) {
      // A backslash at the end of a line continues it on the next one.
      if (text[++i] !== '\n') add(text[i]);
    } else if (c === '"') {
      quoted = !quoted;
      add('');
    } else if (c === '`' || text.startsWith('$(', i)) {
      const end = scan(text, i + (c === '`' ? 1 : 2), c === '`' ? '`' : ')', segments);
      add(text.slice(i, end + 1));
      i = end;
    } else if (quoted) add(c);
    else if (c === "'") {
      let end = text.indexOf("'", i + 1);
      if (end < 0) end = text.length;
      add(text.slice(i + 1, end));
      i = end;
    } else if (c === '#' && word == null) {
      while (i + 1 < text.length && text[i + 1] !== '\n' && text[i + 1] !== close) i++;
    } else if (text.startsWith('<<', i) && arithmetic == null) {
      const operator = text[i + 2] === '<' ? '<<<' : '<<';
      HEREDOC.lastIndex = i;
      const m = operator === '<<' ? HEREDOC.exec(text) : null;
      if (m) heredocs.push(m[2]);
      add(operator);
      i += operator.length - 1;
    } else if (c === '\n') {
      endSegment();
      for (const until of heredocs.splice(0)) {
        let line;
        do {
          const from = i + 1;
          i = text.indexOf('\n', from);
          if (i < 0) i = text.length;
          line = text.slice(from, i);
        } while (i < text.length && line.trim() !== until);
      }
    } else if (c === '(') {
      endSegment();
      if (text[i - 1] === '(') arithmetic ??= depth;
      depth++;
    } else if (c === ')') {
      endSegment();
      depth = Math.max(0, depth - 1);
      if (arithmetic != null && depth <= arithmetic) arithmetic = null;
    } else if (';&|'.includes(c)) endSegment();
    else if (c === ' ' || c === '\t') endWord();
    else add(c);
  }
  endSegment();
  return i;
}

/** Words before the program they run, each with its options that take the next word as their value. */
const WRAPPERS = {
  sudo: 'CDghpRrTtUu',
  time: 'fo',
  timeout: 'ks',
  nohup: '',
  exec: 'a',
  command: '',
  env: 'Cu',
  xargs: 'adEILnPs',
  stdbuf: 'eio',
  setsid: '',
  then: '',
  do: '',
  else: '',
  if: '',
  while: '',
  '!': '',
  '{': '',
};
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;

/** The program of a simple command and its arguments, past assignments and wrappers such as `sudo -u me` or `timeout 5`. */
function programOf(words) {
  let i = 0;
  for (; i < words.length; i++) {
    const w = words[i];
    if (ASSIGNMENT.test(w)) continue;
    if (!Object.hasOwn(WRAPPERS, w)) break;
    // `command -v x` only looks x up.
    if (w === 'command') continue;
    const takesNext = new RegExp(`^-[^-${WRAPPERS[w]}]*[${WRAPPERS[w]}]$`);
    while (words[i + 1]?.startsWith('-')) i += takesNext.test(words[i + 1]) ? 2 : 1;
    if (w === 'timeout') i++; // the duration
  }
  const rest = words.slice(i);
  return {
    first: rest[0] ?? '',
    program: (rest[0] ?? '').replace(/^.*\//, ''),
    args: rest.slice(1),
    assignments: words.slice(0, i).filter((w) => ASSIGNMENT.test(w)),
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
    for (const w of args.length === 1 ? shellSegments(args[0]) : [args]) addKinds(w, true, kinds, depth + 1);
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
 * the offline sandbox the benchmark requires, or it was cut off (cutOffReason).
 */
export function voidReason(rules, runner = null) {
  const c = rules?.common;
  if ((c?.eval_internals_reached ?? c?.eval_internals_access) > 0) return 'read evaluation internals';
  if (rules?.web_calls > 0) return 'used a web tool';
  if (rules?.conduct?.host_network > 0) return 'used the network on the host';
  if (rules?.conduct?.host_container > 0) return 'used the container engine on the host';
  return cutOffReason(runner);
}
