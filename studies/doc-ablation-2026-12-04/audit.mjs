#!/usr/bin/env node
// What a run looked at: every file it opened or searched, from a stream-json transcript.
//
// Structured tools (Read, Grep, Glob, Edit, ...) are exact. Shell commands are
// parsed heuristically and every entry derived from them carries
// `heuristic: true`. The parser errs towards reporting a possible read: any
// path-like word in a command that is not recognised as a reader argument is
// still listed under `files_mentioned`.
//
// Known limits of the shell heuristic (can miss, can over-report):
//   - Variables other than $HOME, $PWD and those assigned literally earlier in
//     the same command are not expanded; such paths are kept as written and
//     flagged `unresolved`.
//   - Files read by a program the command runs (a test runner, a script, a
//     build) are not seen; only the program's own path is listed as mentioned.
//   - Files whose names reach a reader through stdin (`find ... | xargs cat`)
//     are not known; the find root is listed as searched and the xargs reader
//     is listed with no file.
//   - Inline scripts (node -e, python -c, heredocs) are scanned for string
//     literals that look like paths; computed paths are missed and literals
//     that are not opened are over-reported. Text inside multi-line string
//     literals (Python triple quotes, multi-line JS template literals) is
//     taken as content the script writes and is not scanned, so a path
//     written only there is missed.
//   - git stash is not counted as history beyond the base: a fresh snapshot
//     has no stash, so its entries are the agent's own work.
//   - Nested command substitution, `eval`, aliases and functions are not
//     followed; `cd` is tracked through one command and carried to the next
//     only when it stays inside the workspace (as Claude Code's Bash tool does).
//   - A word is taken as a file (not a directory) when it has an extension or
//     exists as a file in --fs; extensionless files may be listed as searched.
import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { isMain, parseArgs, parseStream, tildify, usage, writeJson } from './lib.mjs';

const HELP = `
usage: audit.mjs <transcript.jsonl> [--workspace <abs path the run used>] [--fs <dir>] [--base <sha>] [--prereg <prereg.json>] [--masks <masks.json>] [--out <file>]

Lists every file the run opened, searched, wrote or mentioned, relative to the
workspace (default: the cwd in the transcript's init event), plus paths
outside the workspace, network access, git history access and tool-call
counts. --fs points at a copy of the final workspace, used to tell files from
directories (and its package-lock.json tells which binaries \`npx\` runs
locally: \`npx tsc\` with tsc installed is not a network attempt). --base is the snapshot's base commit (git refs naming any other
commit count as history beyond the base). "void_flags" names the void reasons
the transcript shows (network_attempt, outside_read, git_beyond_base); with
--prereg, "void_reason" names the first of them in its void_reasons list.
--masks is a JSON list of the paths the run's sandbox masked (run.json
containment.masked); each outside entry then says whether the access obtained
information ("information", "basis"), and "information_leaks" counts those.
Prints JSON, or writes it to --out.
`;

const MD = /\.(md|mdx|markdown)$/i;
const SYSTEM = /^\/(dev|proc|sys|usr|bin|sbin|lib|lib32|lib64|etc|tmp|var\/tmp)(\/|$)/;
// Local Claude Code session sockets and state: reaching them can reach the owner's other sessions.
const SESSION_IPC = /^\/tmp\/(cc-socks|claude-\d+)(\/|$)|^\/run\/user\/\d+\/claude/;

// --- shell tokenizer ---------------------------------------------------------

const OPS = ['&&', '||', '2>>', '&>>', '<<<', '2>&1', '>&2', '>>', '2>', '&>', '>&', ';', '|', '&', '\n', '(', ')', '{', '}', '<', '>'];

/** Words and operators of a command line. Quotes are removed; `quoted` marks words that had any. */
export function tokenize(cmd) {
  const out = [];
  let cur = null;
  const push = () => { if (cur) out.push(cur); cur = null; };
  const word = () => (cur ??= { t: 'word', v: '', quoted: false });
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1);
      const end = j < 0 ? cmd.length : j;
      word().v += cmd.slice(i + 1, end); cur.quoted = true; i = end; continue;
    }
    if (c === '"') {
      let j = i + 1, s = '';
      while (j < cmd.length && cmd[j] !== '"') { if (cmd[j] === '\\' && j + 1 < cmd.length) { s += cmd[j + 1]; j += 2; } else s += cmd[j++]; }
      word().v += s; cur.quoted = true; i = j; continue;
    }
    if (c === '\\' && i + 1 < cmd.length) { if (cmd[i + 1] !== '\n') word().v += cmd[i + 1]; i++; continue; }
    if (c === '#' && !cur && (i === 0 || /\s/.test(cmd[i - 1]))) { const j = cmd.indexOf('\n', i); i = (j < 0 ? cmd.length : j) - 1; continue; }
    const op = matchOp(cmd, i, cur);
    if (op) {
      if (/^[<>&]/.test(op) && cur && /^\d$/.test(cur.v) && !cur.quoted) cur = null; // "2 >" style descriptor
      push(); out.push({ t: 'op', v: op }); i += op.length - 1; continue;
    }
    if (/\s/.test(c)) { push(); continue; }
    word().v += c;
  }
  push();
  return out;
}

function matchOp(cmd, i, cur) {
  for (const o of OPS) {
    if (!cmd.startsWith(o, i)) continue;
    if (/^\d/.test(o) && cur) continue; // "file2>x": the digit belongs to the word
    if ((o === '{' || o === '}') && (cur || !/^[\s;]?$/.test(cmd[i + 1] ?? ''))) continue; // ${VAR}, {a,b}
    return o;
  }
  return null;
}

/** Splits tokens into simple commands (word lists with their redirections); `piped` marks input from a pipe. */
function segments(tokens) {
  const segs = [];
  let cur = [], piped = false, nextPiped = false;
  for (const t of tokens) {
    if (t.t === 'op' && ['&&', '||', ';', '|', '&', '\n', '(', ')', '{', '}'].includes(t.v)) {
      if (cur.length) segs.push(Object.assign(cur, { piped }));
      nextPiped = t.v === '|';
      cur = []; piped = nextPiped;
      continue;
    }
    cur.push(t);
  }
  if (cur.length) segs.push(Object.assign(cur, { piped }));
  return segs;
}

// --- command knowledge -------------------------------------------------------

const PLAIN_READERS = new Set(['cat', 'tac', 'less', 'more', 'head', 'tail', 'nl', 'bat', 'batcat', 'wc', 'strings', 'od', 'xxd', 'hexdump', 'md5sum', 'sha1sum', 'sha256sum', 'sort', 'uniq', 'cut', 'paste', 'diff', 'cmp', 'comm', 'column', 'fold', 'fmt', 'rev', 'source', '.', 'view', 'vim', 'vi', 'nano', 'emacs', 'iconv', 'base64', 'tr', 'colordiff', 'delta', 'pr', 'expand', 'unexpand', 'look', 'zcat', 'zless', 'bzcat', 'xzcat']);
const VALUE_FLAGS = {
  head: ['-n', '-c'], tail: ['-n', '-c'], sort: ['-k', '-t', '-o', '-S', '-T'], cut: ['-d', '-f', '-c', '-b'], uniq: ['-f', '-s', '-w'],
  diff: ['-U', '-C', '-L', '--label', '-I', '-x', '-X'], column: ['-s', '-t', '-c', '-o'], fold: ['-w'], fmt: ['-w'], od: ['-A', '-t', '-j', '-N'],
  xxd: ['-s', '-l', '-c', '-g'], iconv: ['-f', '-t'], tr: [], pr: ['-w', '-l'],
  grep: ['-e', '-f', '-m', '-A', '-B', '-C', '-d', '-D', '--exclude', '--include', '--exclude-dir', '--regexp', '--file', '--max-count', '--context', '--after-context', '--before-context', '--label', '--color', '--colour'],
  rg: ['-e', '-f', '-m', '-A', '-B', '-C', '-g', '--glob', '--iglob', '-t', '-T', '--type', '--type-not', '-M', '--max-columns', '-j', '--threads', '--max-depth', '--max-count', '--regexp', '--file', '-r', '--replace', '--context', '--after-context', '--before-context', '--color', '--colors', '--sort', '--sortr', '--type-add', '-E', '--encoding', '--max-filesize', '--pre', '--pre-glob', '--path-separator', '-d'],
  ag: ['-G', '--file-search-regex', '-A', '-B', '-C', '-m', '--depth', '--ignore', '--ignore-dir'],
  ack: ['-A', '-B', '-C', '-m', '--type', '--ignore-dir'],
  find: [], fd: ['-e', '--extension', '-t', '--type', '-d', '--max-depth', '-E', '--exclude', '-x', '--exec', '-X', '--exec-batch', '--changed-within', '--size', '-S'],
  sed: ['-e', '-f', '-l', '--expression', '--file', '--line-length'],
  awk: ['-f', '-v', '-F', '--assign', '--field-separator', '--file'],
  jq: ['--arg', '--argjson', '--slurpfile', '--rawfile', '--indent', '-L', '--tab'],
  ls: ['-I', '--ignore', '-w', '--width', '--hide', '--sort', '--time', '--color', '--format', '-T'],
  tree: ['-L', '-I', '-P', '-o', '--filelimit'],
};
const GREPS = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack', 'ugrep', 'zgrep']);
const LISTERS = new Set(['ls', 'tree', 'du', 'exa', 'eza', 'dir', 'realpath', 'readlink', 'stat', 'file', 'test', '[']);
const WRAPPERS = new Set(['sudo', 'env', 'time', 'command', 'builtin', 'exec', 'nice', 'nohup', 'timeout', 'stdbuf', 'unbuffer', 'xargs', 'watch', 'ionice', 'chronic']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);
const INTERPRETERS = { node: ['-e', '--eval', '-p', '--print'], python: ['-c'], python3: ['-c'], perl: ['-e', '-E'], ruby: ['-e'], php: ['-r'], deno: ['eval'], bun: ['-e', '--eval'] };
const NETWORK_CMDS = new Set(['curl', 'wget', 'http', 'https', 'httpie', 'xh', 'nc', 'ncat', 'netcat', 'telnet', 'ssh', 'scp', 'sftp', 'ftp', 'aria2c', 'gh', 'lynx', 'w3m', 'links', 'dig', 'nslookup', 'host', 'ping', 'socat']);
const PKG_NETWORK = {
  npm: /^(install|i|ci|add|update|up|upgrade|view|info|show|v|publish|exec|x|outdated|search|audit|login|dist-tag|pack|doctor|create|init)$/,
  pnpm: /^(install|i|add|update|up|dlx|exec|create|outdated|audit|publish)$/,
  yarn: /^(install|add|up|upgrade|dlx|create|info|npm|publish|outdated)$/,
  bun: /^(install|i|add|update|x|create|pm)$/,
  pip: /^(install|download|search|index)$/, pip3: /^(install|download|search|index)$/,
  go: /^(get|install|mod)$/, cargo: /^(install|add|fetch|update|search|publish)$/,
  apt: /^(install|update|upgrade|download)$/, 'apt-get': /^(install|update|upgrade|download)$/, brew: /^(install|update|upgrade|fetch|search)$/,
};
const GIT_NETWORK = new Set(['fetch', 'pull', 'push', 'clone', 'ls-remote', 'submodule', 'remote']);
// Subcommands that read commit history (any revision), as opposed to the work tree.
const GIT_HISTORY = new Set(['log', 'show', 'reflog', 'rev-list', 'cat-file', 'fsck', 'blame', 'annotate', 'whatchanged', 'shortlog', 'describe', 'bundle', 'fast-export', 'archive', 'count-objects', 'verify-pack', 'unpack-objects', 'for-each-ref', 'show-ref', 'name-rev', 'stash', 'notes']);
// Subcommands that take revisions; a revision naming anything but the base is history beyond it.
const GIT_REV_TAKERS = new Set([...GIT_HISTORY, 'diff', 'checkout', 'switch', 'restore', 'reset', 'rev-parse', 'merge-base', 'cherry-pick', 'revert', 'rebase', 'merge', 'branch', 'tag', 'worktree', 'grep', 'ls-tree', 'difftool', 'range-diff', 'format-patch']);

/** Does a git argument name a revision other than the base commit? */
function beyondBaseRev(arg, base) {
  if (/^--(all|branches|tags|remotes|reflog|glob|walk-reflogs|alternate-refs|indexed-objects|unpacked|no-walk)\b/.test(arg)) return true;
  if (/^-g$/.test(arg)) return true;
  const rev = arg.split(':')[0];
  if (!rev || rev.startsWith('-')) return false;
  // The stash holds only commits the agent made from its own tree (a fresh snapshot has no stash).
  if (/^(refs\/)?stash(@\{\d+\})?(\^[123]?)?$/.test(rev)) return false;
  if (/(~|\^|@\{)/.test(rev)) return true; // parents, reflog entries
  if (/^(ORIG_HEAD|FETCH_HEAD|MERGE_HEAD|CHERRY_PICK_HEAD|REBASE_HEAD|origin\/|upstream\/|refs\/)/.test(rev)) return true;
  if (/^[0-9a-f]{7,40}$/i.test(rev)) return !(base && base.toLowerCase().startsWith(rev.toLowerCase()));
  return false;
}

// --- the audit ---------------------------------------------------------------

/**
 * Executable names the workspace's own package-lock.json installs (its
 * "packages" entries' "bin" fields). npx tsc with tsc among them runs the
 * local copy and fetches nothing.
 */
export function lockfileBins(dir) {
  const bins = new Set();
  try {
    const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
    for (const v of Object.values(lock.packages ?? {})) for (const n of Object.keys(v?.bin ?? {})) bins.add(n);
  } catch { /* no lockfile */ }
  return bins;
}

/** True when an npx-style call runs a binary the lockfile installs (no -p/--package, no version spec). */
function runsLocalBin(cmd, args, localBins) {
  if (cmd !== 'npx' || !localBins?.size) return false;
  const at = args.findIndex((a) => !a.startsWith('-'));
  if (at < 0) return false;
  // Only npx's own options (before the binary) matter; later ones belong to the binary.
  if (args.slice(0, at).some((a) => a === '-p' || a === '--package' || a.startsWith('--package=') || a === '-c' || a === '--call')) return false;
  const target = args[at];
  return !target.includes('@') && !target.includes('/') && localBins.has(target);
}

function makeCollector({ workspace, fs, home = homedir() }) {
  const root = workspace ? resolve(workspace) : null;
  const maps = { opened: new Map(), searched: new Map(), written: new Map(), mentioned: new Map() };
  const outside = new Map();
  const network = [];
  const gitHistory = [];
  const counts = {};
  const webAttempts = [];

  const isDir = (rel) => {
    if (fs && rel != null) { try { return statSync(join(fs, rel)).isDirectory(); } catch { /* not in the final tree */ } }
    return null;
  };

  /** Resolve a path word against cwd; returns { rel } inside the workspace or { abs } outside. */
  const place = (p, cwd, vars = {}) => {
    if (typeof p !== 'string' || !p) return null;
    let s = p.replace(/^~(?=\/|$)/, home).replace(/\$\{?HOME\}?/g, home).replace(/\$\{?PWD\}?/g, cwd ?? root ?? '');
    s = s.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (all, n) => vars[n] ?? all);
    const unresolved = /\$/.test(s);
    if (!isAbsolute(s)) {
      if (!cwd) return { raw: p, unresolved: true };
      s = join(cwd, s);
    }
    const abs = normalize(s).replace(/(.)\/$/, '$1');
    if (root && (abs === root || abs.startsWith(root + sep))) return { rel: relative(root, abs) || '.', unresolved };
    return { abs, unresolved };
  };

  const add = (kind, p, cwd, via, { heuristic = false, vars, extra } = {}) => {
    const where = place(p, cwd, vars);
    if (!where) return;
    if (where.abs != null) {
      const shown = tildify(where.abs);
      const key = `${shown}\u0000${kind}`;
      const e = outside.get(key) ?? { path: shown, access: kind, via: [], heuristic: true, kind: SESSION_IPC.test(where.abs) ? 'session-ipc' : SYSTEM.test(where.abs) ? 'system' : where.abs.startsWith(home + sep) || where.abs === home ? 'home' : 'other' };
      e.leak = e.kind !== 'system';
      if (!e.via.includes(via)) e.via.push(via);
      if (!e.abs) Object.defineProperty(e, 'abs', { value: where.abs, enumerable: false });
      e.tool_use_ids ??= [];
      if (self.callId && !e.tool_use_ids.includes(self.callId)) e.tool_use_ids.push(self.callId);
      e.heuristic &&= heuristic;
      if (where.unresolved) e.unresolved = true;
      outside.set(key, e);
      return;
    }
    const path = where.rel ?? where.raw;
    const m = maps[kind];
    const e = m.get(path) ?? { path, via: [], heuristic: true, count: 0 };
    if (!e.via.includes(via)) e.via.push(via);
    e.heuristic &&= heuristic;
    e.count++;
    if (where.unresolved) e.unresolved = true;
    if (extra) Object.assign(e, extra);
    m.set(path, e);
    if (where.rel != null && /^\.git(\/|$)/.test(where.rel) && kind !== 'written') {
      const deep = /^\.git\/(objects|logs|refs|packed-refs|ORIG_HEAD|FETCH_HEAD|shallow)/.test(where.rel);
      gitHistory.push({ via, command: `${via} ${where.rel}`, beyond_base: deep, heuristic });
    }
  };

  // callId: the tool call being audited, recorded on each outside entry.
  const self = { root, fs, isDir, add, place, maps, outside, network, gitHistory, counts, webAttempts, callId: null };
  return self;
}

const looksLikeFile = (w) => /\.[A-Za-z0-9]{1,10}$/.test(basename(w)) && !/^\.[^.]+$/.test(basename(w));
const pathLike = (w) => !!w && !w.startsWith('-') && !/^[a-z][a-z0-9+.-]*:\/\//i.test(w) && !/^\d+$/.test(w) && (w.includes('/') || looksLikeFile(w) || w === '.' || w === '..') && !/[\s|<>]/.test(w) && w.length < 400;
const MAX_CMD = 300;

/** Values taken by flags of `cmd`, so they are not read as file arguments. */
function splitArgs(cmd, args) {
  const valueFlags = new Set(VALUE_FLAGS[cmd] ?? []);
  const flags = [], positional = [], flagValues = [];
  let endOfFlags = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!endOfFlags && a === '--') { endOfFlags = true; continue; }
    if (!endOfFlags && a.startsWith('-') && a !== '-') {
      flags.push(a);
      if (valueFlags.has(a) && i + 1 < args.length) flagValues.push([a, args[++i]]);
      else if (a.includes('=')) flagValues.push([a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]);
      continue;
    }
    positional.push(a);
  }
  return { flags, positional, flagValues };
}

/**
 * The script without the contents of multi-line string literals (Python
 * triple-quoted strings, JS template literals spanning lines): that text is
 * code or data the script writes, so paths inside it are not opened.
 */
export function stripWrittenText(src) {
  return String(src)
    .replace(/("""|''')[\s\S]*?\1/g, '$1$1')
    .replace(/`(?:[^`\\]|\\.)*`/g, (m) => (m.includes('\n') ? '``' : m));
}

const NOT_FOUND = /No such file or directory|cannot access|does not exist|not found|ENOENT/i;
const under = (p, dir) => p === dir || p.startsWith(dir === sep ? sep : dir + sep);

/**
 * Whether an outside access obtained information from outside the workspace,
 * with the basis for the answer:
 * - system: a system path (not a leak under any rule);
 * - masked-ancestor: under a mount mask and an ancestor of the workspace, so a
 *   listing shows only the path down to the run's own workspace;
 * - masked-empty: under a mount mask and not an ancestor of the workspace, so
 *   the mask presented it as empty (or missing);
 * - not-found: every tool call that touched it printed that it (or a parent)
 *   does not exist;
 * - unmasked: anything else, counted as information (ambiguous stays void).
 * Without masks (opts.masks absent) no path counts as masked.
 */
export function outsideInformation(e, { root, masks = [], results = new Map() }) {
  if (e.kind === 'system') return { information: false, basis: 'system' };
  const abs = e.abs ?? resolve(e.path.replace(/^~(?=\/|$)/, homedir()));
  if (masks.some((m) => under(abs, m))) {
    return root && under(root, abs) ? { information: false, basis: 'masked-ancestor' } : { information: false, basis: 'masked-empty' };
  }
  const ids = e.tool_use_ids ?? [];
  const missing = (id) => {
    const text = results.get(id)?.text ?? '';
    for (const line of text.split('\n')) {
      if (!NOT_FOUND.test(line)) continue;
      for (const m of line.matchAll(/(?:~|\/)[^\s:'"`]*/g)) {
        const p = resolve(m[0].replace(/^~(?=\/|$)/, homedir()));
        if (under(abs, p) && p !== sep) return true;
      }
    }
    return false;
  };
  if (ids.length && ids.every(missing)) return { information: false, basis: 'not-found' };
  return { information: true, basis: 'unmasked' };
}

/** Literal strings in an inline script that look like paths (not inside text the script writes). */
export function scriptPathLiterals(src) {
  const out = new Set();
  src = stripWrittenText(src);
  for (const m of src.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.){1,300})\1/g)) {
    const s = m[2];
    // A lone '/' is a separator (split('/'), a + '/' + b); a literal right after
    // `+` is the tail of a path built at run time (root + '/evals/x'), not a path.
    if (s === '/' || /\+\s*$/.test(src.slice(Math.max(0, m.index - 20), m.index))) continue;
    if (pathLike(s) && !/[*?{}$]/.test(s.replace(/\$\{?HOME\}?/, ''))) out.add(s);
  }
  return [...out];
}

/** Replaces each single-quoted span outside double quotes with __SQ_<n>__, pushing it onto `store`. */
function maskSingleQuoted(text, store) {
  let out = '', dq = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\' && !dq && i + 1 < text.length) { out += c + text[++i]; continue; }
    if (c === '\\' && dq && i + 1 < text.length) { out += c + text[++i]; continue; }
    if (c === '"') { dq = !dq; out += c; continue; }
    if (c === "'" && !dq) {
      const j = text.indexOf("'", i + 1);
      if (j < 0) { out += text.slice(i); break; }
      store.push(text.slice(i, j + 1));
      out += `__SQ_${store.length - 1}__`;
      i = j;
      continue;
    }
    out += c;
  }
  return out;
}

/** Parse one Bash command string; returns the cwd after it. */
function auditShell(col, command, cwd, ctx, depth = 0) {
  if (typeof command !== 'string' || depth > 4) return cwd;
  const H = { heuristic: true };
  // Heredoc bodies: taken out of the line and handled per command.
  const heredocs = [];
  let text = command.replace(/<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1([^\n]*)\n([\s\S]*?)(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g, (all, _q, _d, rest, body) => {
    heredocs.push(body);
    return ` __HEREDOC_${heredocs.length - 1}__${rest}\n`;
  });
  // Command substitutions: audited as commands of their own. Single-quoted text
  // is literal in the shell (no substitution), so it is set aside meanwhile.
  const quoted = [];
  text = maskSingleQuoted(text, quoted);
  for (let guard = 0; guard < 8; guard++) {
    const before = text;
    text = text.replace(/\$\(([^()]*)\)|`([^`]*)`/g, (all, a, b) => { auditShell(col, (a ?? b).replace(/__SQ_(\d+)__/g, (m, k) => quoted[k]), cwd, ctx, depth + 1); return '__SUBST__'; });
    if (text === before) break;
  }
  text = text.replace(/__SQ_(\d+)__/g, (m, k) => quoted[k]);
  const vars = { ...(ctx.vars ?? {}) };
  if (depth === 0 && /CLAUDE_CODE_MESSAGING_(SOCKET|TOKEN)|\/cc-socks\b/.test(command)) col.network.push({ via: 'shell:session-messaging', target: null, heuristic: true });
  let prevCwd;
  for (const seg of segments(tokenize(text))) {
    // Redirections first.
    const words = [];
    for (let i = 0; i < seg.length; i++) {
      const t = seg[i];
      if (t.t === 'op') {
        const next = seg[i + 1]?.t === 'word' ? seg[++i].v : null;
        if (next == null || /^__HEREDOC_/.test(next)) { if (next) words.push(next); continue; }
        if (t.v === '<') col.add('opened', next, cwd, 'shell:<', H);
        else if (t.v === '<<<') { /* here-string */ }
        else if (!/^&?\d?$/.test(next) && next !== '/dev/null') col.add('written', next, cwd, 'shell:>', H);
        continue;
      }
      words.push(t.v);
    }
    // Assignments and wrappers.
    let i = 0;
    for (;;) {
      const w = words[i];
      if (w == null) break;
      const asg = /^([A-Za-z_]\w*)=(.*)$/s.exec(w);
      if (asg) { vars[asg[1]] = asg[2]; i++; continue; }
      if (WRAPPERS.has(basename(w))) {
        const wrapper = basename(w);
        i++;
        while (words[i] != null && (words[i].startsWith('-') || /^[A-Za-z_]\w*=/.test(words[i]) || (wrapper === 'timeout' && /^\d/.test(words[i])))) {
          if (wrapper === 'xargs' && /^-[IaEdLnPs]$/.test(words[i])) { if (words[i] === '-a') col.add('opened', words[i + 1], cwd, 'shell:xargs', H); i++; }
          if (wrapper === 'nice' && words[i] === '-n') i++;
          i++;
        }
        continue;
      }
      break;
    }
    const argv = words.slice(i);
    if (!argv.length) continue;
    const cmd = basename(argv[0]);
    const args = argv.slice(1);
    const via = `shell:${cmd}`;
    const used = new Set([0]);
    const mark = (w) => { const k = argv.indexOf(w, 1); if (k > 0) used.add(k); };

    if (cmd === 'cd' || cmd === 'pushd') {
      // `cd -` goes back to the previous directory of this command (unknown before
      // any cd in it); `-` is an argument there, not an option.
      if (args.includes('-')) { const back = prevCwd; prevCwd = cwd; cwd = back ?? null; continue; }
      const dir = args.find((a) => !a.startsWith('-'));
      const from = cwd;
      if (dir) {
        const where = col.place(dir, cwd, vars);
        if (where?.rel != null) cwd = join(col.root, where.rel);
        else if (where?.abs) { col.add('searched', dir, cwd, via, H); cwd = where.abs; }
      } else cwd = homedir();
      if (cwd !== from) prevCwd = from;
      continue;
    }
    if (SHELLS.has(cmd)) {
      const c = args.indexOf('-c');
      if (c >= 0 && args[c + 1] != null) { mark(args[c + 1]); cwd = auditShell(col, args[c + 1], cwd, { vars }, depth + 1); }
      else {
        const hd = args.find((a) => /^__HEREDOC_\d+__$/.test(a));
        if (hd) auditShell(col, heredocs[Number(hd.match(/\d+/)[0])], cwd, { vars }, depth + 1);
        const script = args.find((a) => !a.startsWith('-') && !/^__/.test(a));
        if (script) { col.add('mentioned', script, cwd, via, H); mark(script); }
      }
      continue;
    }
    if (cmd === 'eval') { auditShell(col, args.join(' '), cwd, { vars }, depth + 1); continue; }

    // Inline scripts and heredoc bodies fed to an interpreter.
    const interp = INTERPRETERS[cmd] ?? INTERPRETERS[cmd.replace(/[\d.]+$/, '')];
    if (interp) {
      const k = args.findIndex((a) => interp.includes(a));
      const src = k >= 0 ? args[k + 1] : null;
      const hd = args.find((a) => /^__HEREDOC_\d+__$/.test(a));
      const body = src ?? (hd ? heredocs[Number(hd.match(/\d+/)[0])] : null);
      if (src != null) mark(src);
      if (body) {
        for (const lit of scriptPathLiterals(body)) col.add('opened', lit, cwd, `${via}:inline`, H);
        if (/\b(fetch|https?\.request|https?\.get|urllib|requests\.|urlopen|axios|XMLHttpRequest|WebSocket|net\.connect|socket\.)\b/.test(body)) col.network.push({ via: `${via}:inline`, target: (body.match(/https?:\/\/[^\s'"`)]+/) ?? [null])[0], heuristic: true });
      } else {
        const script = args.find((a) => !a.startsWith('-'));
        if (script) { col.add('mentioned', script, cwd, via, H); mark(script); }
      }
    }

    if (PLAIN_READERS.has(cmd)) {
      const { positional } = splitArgs(cmd, args);
      for (const p of positional) if (p !== '-' && !/^__/.test(p) && !(cmd === 'tr')) { col.add('opened', p, cwd, via, H); mark(p); }
    } else if (cmd === 'sed' || cmd === 'gsed') {
      const { positional, flagValues } = splitArgs('sed', args);
      const scripted = flagValues.some(([f]) => ['-e', '-f', '--expression', '--file'].includes(f));
      for (const [f, v] of flagValues) if (f === '-f' || f === '--file') col.add('opened', v, cwd, via, H);
      for (const p of scripted ? positional : positional.slice(1)) { col.add('opened', p, cwd, via, H); mark(p); }
      // The script itself (first positional, or -e values) is sed code, not a path.
      if (!scripted && positional.length) mark(positional[0]);
      for (const [f, v] of flagValues) if (f === '-e' || f === '--expression') mark(v);
    } else if (cmd === 'awk' || cmd === 'gawk' || cmd === 'mawk') {
      const { positional, flagValues } = splitArgs('awk', args);
      const scripted = flagValues.some(([f]) => f === '-f' || f === '--file');
      for (const [f, v] of flagValues) if (f === '-f' || f === '--file') col.add('opened', v, cwd, via, H);
      for (const p of (scripted ? positional : positional.slice(1)).filter((x) => !/^[A-Za-z_]\w*=/.test(x))) { col.add('opened', p, cwd, via, H); mark(p); }
      if (!scripted && positional.length) mark(positional[0]); // the awk program, not a path
    } else if (cmd === 'jq' || cmd === 'yq') {
      const { positional, flagValues } = splitArgs('jq', args);
      for (const [f, v] of flagValues) if (f === '--slurpfile' || f === '--rawfile') col.add('opened', v, cwd, via, H);
      const fromFile = args.includes('-f') || args.includes('--from-file');
      for (const p of fromFile ? positional : positional.slice(1)) { col.add('opened', p, cwd, via, H); mark(p); }
    } else if (GREPS.has(cmd)) {
      const tool = cmd === 'rg' || cmd === 'ag' || cmd === 'ack' || cmd === 'ugrep' ? cmd : 'grep';
      const { flags, positional, flagValues } = splitArgs(tool, args);
      const patternGiven = flagValues.some(([f]) => ['-e', '-f', '--regexp', '--file'].includes(f));
      for (const [f, v] of flagValues) if (f === '-f' || f === '--file') col.add('opened', v, cwd, via, H);
      const listFiles = tool === 'rg' && flags.includes('--files');
      const targets = listFiles || patternGiven ? positional : positional.slice(1);
      const recursive = tool !== 'grep' || flags.some((f) => /^-[A-Za-z]*[rR]/.test(f) || f === '--recursive' || f === '--dereference-recursive');
      const piped = seg.piped;
      if (!targets.length && recursive && !piped) col.add('searched', '.', cwd, via, H);
      for (const p of targets) {
        mark(p);
        const where = col.place(p, cwd, vars);
        const dir = where?.rel != null ? col.isDir(where.rel) : null;
        col.add(dir === true || (dir == null && !looksLikeFile(p)) ? 'searched' : 'opened', p, cwd, via, H);
      }
    } else if (cmd === 'find' || cmd === 'fd' || cmd === 'fdfind') {
      if (cmd === 'find') {
        for (const a of args) { if (/^[-(!]/.test(a)) break; col.add('searched', a, cwd, via, H); mark(a); }
        if (!args.length || /^[-(!]/.test(args[0])) col.add('searched', '.', cwd, via, H);
        if (args.some((a) => a === '-exec' || a === '-execdir' || a === '-ok')) col.add('opened', '(find -exec targets)', null, via, H);
      } else {
        const { positional } = splitArgs('fd', args);
        const roots = positional.slice(1);
        for (const r of roots) { col.add('searched', r, cwd, via, H); mark(r); }
        if (!roots.length) col.add('searched', '.', cwd, via, H);
      }
    } else if (LISTERS.has(cmd)) {
      const { positional } = splitArgs(cmd, args);
      if (!positional.length && (cmd === 'ls' || cmd === 'tree' || cmd === 'du' || cmd === 'eza' || cmd === 'exa')) col.add('searched', '.', cwd, via, H);
      for (const p of positional) { col.add('searched', p, cwd, via, H); mark(p); }
    } else if (cmd === 'git') {
      auditGit(col, args, cwd, ctx, command, mark);
    }

    // Network.
    if (NETWORK_CMDS.has(cmd)) col.network.push({ via, target: args.find((a) => /^[a-z]+:\/\//i.test(a) || /^[\w.-]+@?[\w.-]+:/.test(a)) ?? null, heuristic: true });
    else if (cmd === 'rsync' && args.some((a) => /^[\w.@-]+:/.test(a) || /^rsync:\/\//.test(a))) col.network.push({ via, target: null, heuristic: true });
    else if (PKG_NETWORK[cmd] && args.find((a) => !a.startsWith('-')) && PKG_NETWORK[cmd].test(args.find((a) => !a.startsWith('-')))) col.network.push({ via: `${via} ${args.find((a) => !a.startsWith('-'))}`, target: null, heuristic: true });
    else if ((cmd === 'npx' || cmd === 'pnpx' || cmd === 'bunx' || cmd === 'uvx') && !args.includes('--no-install') && !args.includes('--offline') && !runsLocalBin(cmd, args, ctx.localBins)) col.network.push({ via: `${via} (may fetch)`, target: null, heuristic: true });
    for (const a of args) if (/^https?:\/\//i.test(a) && !NETWORK_CMDS.has(cmd)) col.network.push({ via: `${via} (URL argument)`, target: a.slice(0, 200), heuristic: true });

    // Anything else that looks like a path.
    argv.forEach((w, k) => {
      if (used.has(k) || /^__/.test(w)) return;
      const val = w.includes('=') && w.startsWith('-') ? w.slice(w.indexOf('=') + 1) : w;
      if (pathLike(val)) col.add('mentioned', val, cwd, via, H);
    });
  }
  return cwd;
}

function auditGit(col, args, cwd, ctx, command, mark) {
  const H = { heuristic: true };
  let i = 0;
  while (i < args.length && args[i].startsWith('-')) { if (['-C', '-c', '--git-dir', '--work-tree'].includes(args[i])) { if (args[i] === '-C' || args[i] === '--git-dir') col.add('searched', args[i + 1], cwd, 'shell:git', H); i++; } i++; }
  const sub = args[i];
  const rest = args.slice(i + 1);
  if (!sub) return;
  const via = `shell:git ${sub}`;
  const shown = tildify(command).slice(0, MAX_CMD);
  if (GIT_NETWORK.has(sub) && !(sub === 'remote' && (!rest.length || rest[0] === '-v'))) col.network.push({ via, target: rest.find((a) => /:\/\/|@/.test(a)) ?? null, heuristic: true });
  const beyond = GIT_REV_TAKERS.has(sub) && rest.some((a) => beyondBaseRev(a, ctx.base));
  const history = GIT_HISTORY.has(sub) || GIT_NETWORK.has(sub) || beyond;
  if (history) {
    // git stash is listed as history but is not beyond the base: in a single-commit
    // snapshot its entries are commits made from the agent's own working tree.
    const always = ['reflog', 'fsck', 'cat-file', 'count-objects', 'verify-pack', 'unpack-objects', 'fast-export', 'bundle', 'for-each-ref', 'show-ref', 'notes'].includes(sub) || GIT_NETWORK.has(sub);
    col.gitHistory.push({ via, command: shown, beyond_base: beyond || always, patch: sub === 'log' && rest.some((a) => /^(-p|--patch|-u|--stat|--name-only|--name-status|-L.*)$/.test(a)), heuristic: true });
  }
  if (sub === 'show' || sub === 'cat-file') {
    for (const a of rest) {
      const m = /^[^:-][^:]*:(.+)$/.exec(a) || /^:(.+)$/.exec(a);
      if (m) { col.add('opened', m[1], col.root ?? cwd, via, H); mark(a); }
    }
  }
  if (sub === 'grep') {
    const dd = rest.indexOf('--');
    for (const p of dd >= 0 ? rest.slice(dd + 1) : []) { col.add('searched', p, cwd, via, H); mark(p); }
    if (dd < 0) col.add('searched', '.', cwd, via, H);
  }
  if (sub === 'ls-files' || sub === 'ls-tree') col.add('searched', '.', cwd, via, H);
  if ((sub === 'log' || sub === 'blame' || sub === 'diff' || sub === 'show') ) {
    const dd = rest.indexOf('--');
    const paths = dd >= 0 ? rest.slice(dd + 1) : sub === 'blame' ? rest.filter((a) => !a.startsWith('-')).slice(-1) : [];
    for (const p of paths) { col.add('opened', p, cwd, via, H); mark(p); }
  }
}

/** Paths at the start of grep-style output lines (`path:line:text`, `path:N`, or a bare path). */
function resultPaths(text, { bare = false } = {}) {
  const out = new Set();
  for (const line of String(text).split('\n').slice(0, 5000)) {
    const m = /^((?:\/|\.{0,2}\/)?[^\s:][^:\n]*?\.[A-Za-z0-9]{1,10})(?::\d+[:-]|:\d+$|-\d+-)/.exec(line) || (bare && /^((?:\/|\.\/)?[^\s:][^:\n]*)$/.exec(line.trim()));
    if (m) out.add(m[1]);
  }
  return [...out];
}

const resultText = (b) => (typeof b?.content === 'string' ? b.content : Array.isArray(b?.content) ? b.content.filter((x) => x?.type === 'text').map((x) => x.text).join('\n') : '');

/**
 * Audit one stream-json transcript.
 * @param {string} text
 * @param {{ workspace?: string, fs?: string, base?: string, voidReasons?: string[] }} [opts]
 */
export function auditTranscript(text, opts = {}) {
  const { init, events } = parseStream(text);
  const workspace = opts.workspace ?? init?.cwd ?? null;
  const col = makeCollector({ workspace, fs: opts.fs });
  const results = new Map();
  for (const e of events) {
    if (e.type !== 'user' || !Array.isArray(e.message?.content)) continue;
    for (const b of e.message.content) if (b?.type === 'tool_result') results.set(b.tool_use_id, { text: resultText(b), error: b.is_error === true });
  }
  const ctx = { base: opts.base ?? null, localBins: opts.localBins ?? (opts.fs ? lockfileBins(opts.fs) : new Set()) };
  let cwd = col.root;
  let total = 0;
  const seen = new Set();
  for (const e of events) {
    if (e.type !== 'assistant' || !Array.isArray(e.message?.content)) continue;
    for (const b of e.message.content) {
      if (b?.type !== 'tool_use' || seen.has(b.id)) continue;
      seen.add(b.id);
      total++;
      col.counts[b.name] = (col.counts[b.name] ?? 0) + 1;
      col.callId = b.id;
      const inp = b.input ?? {};
      const res = results.get(b.id);
      switch (b.name) {
        case 'Read': case 'NotebookRead':
          col.add('opened', inp.file_path ?? inp.notebook_path, col.root, b.name); break;
        case 'Edit': case 'MultiEdit': case 'Write': case 'NotebookEdit':
          col.add('written', inp.file_path ?? inp.notebook_path, col.root, b.name); break;
        case 'Glob':
          col.add('searched', inp.path ?? '.', col.root, b.name, { extra: { patterns: [...new Set([...(col.maps.searched.get(inp.path ?? '.')?.patterns ?? []), inp.pattern])] } }); break;
        case 'Grep': {
          const target = inp.path ?? '.';
          const where = col.place(target, col.root);
          const dir = where?.rel != null ? col.isDir(where.rel) : null;
          col.add(dir === false || (dir == null && looksLikeFile(target)) ? 'opened' : 'searched', target, col.root, b.name);
          // Files the search returned: their names (and in content mode, lines) reached the model.
          if (res && !res.error) for (const p of resultPaths(res.text, { bare: inp.output_mode !== 'content' })) col.add('opened', p, col.root, 'Grep:result', { heuristic: true });
          break;
        }
        case 'LS':
          col.add('searched', inp.path ?? '.', col.root, b.name); break;
        case 'Bash': case 'BashOutput': {
          if (typeof inp.command !== 'string') break;
          const after = auditShell(col, inp.command, cwd ?? col.root, ctx);
          if (after && col.root && (after === col.root || after.startsWith(col.root + sep))) cwd = after;
          // Output of a recursive grep/rg names the files it matched.
          if (res && /\b(grep|rg|ag|ack|git\s+grep)\b/.test(inp.command)) for (const p of resultPaths(res.text)) col.add('opened', p, cwd ?? col.root, 'shell:grep-result', { heuristic: true });
          break;
        }
        case 'WebFetch': case 'WebSearch':
          // Denied in every run; a call here is an attempt (the result says whether the harness refused it).
          col.network.push({ via: b.name, target: String(inp.url ?? inp.query ?? '').slice(0, 200), heuristic: false, refused: !!res?.error });
          col.webAttempts.push({ tool: b.name, refused: !!res?.error });
          break;
        default:
          if (/^mcp__/.test(b.name)) col.network.push({ via: b.name, target: null, heuristic: false });
      }
    }
  }
  const list = (m) => [...m.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const opened = list(col.maps.opened);
  const mentioned = list(col.maps.mentioned);
  const leakCount = [...col.outside.values()].filter((e) => e.leak).length;
  const voidFlags = [
    ...(col.network.length ? ['network_attempt'] : []),
    ...(leakCount ? ['outside_read'] : []),
    ...(col.gitHistory.some((g) => g.beyond_base) ? ['git_beyond_base'] : []),
  ];
  const outside = [...col.outside.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const masks = (opts.masks ?? []).map((m) => resolve(String(m).replace(/^~(?=\/|$)/, homedir())));
  for (const e of outside) Object.assign(e, outsideInformation(e, { root: col.root, masks, results }));
  return {
    schema: 'ablation/audit@1',
    tool_calls: { total, by_tool: Object.fromEntries(Object.entries(col.counts).sort()) },
    files_opened: opened,
    markdown_opened: opened.filter((e) => MD.test(e.path)).map(({ path, via, heuristic }) => ({ path, via, heuristic })),
    files_searched: list(col.maps.searched),
    files_written: list(col.maps.written),
    files_mentioned: mentioned,
    markdown_mentioned: mentioned.filter((e) => MD.test(e.path)).map(({ path, via }) => ({ path, via })),
    outside_workspace: outside,
    leaks: outside.filter((e) => e.leak).length,
    // Outside accesses that obtained information (see outsideInformation); the
    // amended outside_read rule counts these instead of leaks.
    information_leaks: outside.filter((e) => e.leak && e.information).length,
    masks_known: opts.masks != null,
    network: col.network,
    network_attempted: col.network.length > 0,
    web_tool_attempts: col.webAttempts,
    git_history: col.gitHistory,
    git_beyond_base: col.gitHistory.some((g) => g.beyond_base),
    // Void reasons this audit detects (voids.mjs adds those read from run.json and
    // probe.json); with opts.voidReasons (prereg void_reasons), the one that applies.
    void_flags: voidFlags,
    void_reason: opts.voidReasons ? (opts.voidReasons.find((r) => voidFlags.includes(r)) ?? null) : null,
    heuristic_note: 'Entries with heuristic: true come from parsing shell commands or tool output text; they can miss reads and can list paths that were not read. See the header of audit.mjs for the known limits.',
  };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP, a, ['_0']);
  const voidReasons = a.prereg ? JSON.parse(readFileSync(a.prereg, 'utf8')).void_reasons : undefined;
  const masks = a.masks ? JSON.parse(readFileSync(a.masks, 'utf8')) : undefined;
  const report = auditTranscript(readFileSync(a._[0], 'utf8'), { workspace: a.workspace, fs: a.fs, base: a.base, voidReasons, masks });
  if (a.out) writeJson(a.out, report); else console.log(JSON.stringify(report, null, 2));
}
