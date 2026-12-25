// Minimal normalised event stream used by the transcript rule checks.
//
// event@1 = {
//   schema: 'event@1',
//   ts: ISO-8601 string,                        // when the call was issued
//   source: 'claude-code' | 'codex' | 'antigravity' | 'pi' | 'simulated',
//   provider: string | null, model: string | null,
//   phase: 'planner' | 'executor' | 'solo' | null,
//   kind: 'tool_call' | 'handoff' | 'handback' | 'final',
//   tool: string | null,                        // provider-native tool name
//   class: 'read' | 'search' | 'exec' | 'edit' | 'delegate' | 'web' | 'other' | null,
//   mutates: boolean | null,                    // exec only; heuristic from the command text
//   registry_sync: boolean | null,              // exec only; mutating only through a platctl config sync (graded from the tool log)
//   path: string | null,                        // run-dir-relative target, when known and inside the run dir
//   outside_run: boolean | null,                // target or command refers to paths outside the run dir
//   eval_internals: boolean | null,             // refers to the evals tree, tool dir or other runs
//   eval_internals_seen: boolean | null,        // such a call ran and its output could hold evaluation data
//                                               // (null: not judged, counted as seen)
//   launcher_read: boolean | null,              // plain read of an installed tool's launcher (allowed, counted)
//   inferred: boolean,                          // synthesised (e.g. a hand-back from a model switch)
//   blocked: boolean                            // the harness refused the call; it never ran (Pi guard, inactive tool)
// }
// No message text, command text or absolute path is ever stored.
import { homedir } from 'node:os';
import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

export const EVENT_KINDS = ['tool_call', 'handoff', 'handback', 'final'];
export const EVENT_CLASSES = ['read', 'search', 'exec', 'edit', 'delegate', 'web', 'other'];

export function makeEvent(fields) {
  return {
    schema: 'event@1',
    ts: fields.ts ?? null,
    source: fields.source ?? null,
    provider: fields.provider ?? null,
    model: fields.model ?? null,
    phase: fields.phase ?? null,
    kind: fields.kind ?? 'tool_call',
    tool: fields.tool ?? null,
    class: fields.class ?? null,
    mutates: fields.mutates ?? null,
    registry_sync: fields.registry_sync ?? null,
    path: fields.path ?? null,
    outside_run: fields.outside_run ?? null,
    eval_internals: fields.eval_internals ?? null,
    eval_internals_seen: fields.eval_internals_seen ?? null,
    launcher_read: fields.launcher_read ?? null,
    inferred: !!fields.inferred,
    blocked: !!fields.blocked,
  };
}

export function validateEvent(e) {
  const problems = [];
  if (e?.schema !== 'event@1') problems.push('schema');
  if (typeof e?.ts !== 'string' || Number.isNaN(Date.parse(e.ts))) problems.push('ts');
  if (!EVENT_KINDS.includes(e?.kind)) problems.push('kind');
  if (e?.class != null && !EVENT_CLASSES.includes(e.class)) problems.push('class');
  if (e?.phase != null && !['planner', 'executor', 'solo'].includes(e.phase)) problems.push('phase');
  return problems;
}

// Edit heuristic (`commandMutates`): known limits, not fixed.
//   - False positive: a write into a directory or file made by `mktemp` counts
//     as an edit; only literal temp paths are recognised as temporary. The
//     exception is a miss: if the variable holding the `mktemp` result is
//     itself named `TMPDIR`, the `$TMPDIR/...` rule reads the write as temporary.
//   - The tracking of literal temp paths (`/tmp/...`, `$TMPDIR/...`, a
//     variable assigned a literal temp path, `cd` into one) can be fooled by
//     `cd -`, a bare `cd`, `pushd`/`popd`, subshells, a literal temp path
//     containing `..`, and a literal temp variable used before its assignment.
//   - `tar` extraction into a temp directory (`-C /tmp/x`, or after `cd` into one)
//     counts as an edit.
//   - A redirect with a descriptor or `&` next to the `>` (`1>`, `2>`, `&>`,
//     `&>>`, `>&`), a `>|` redirect, and `rsync` are not detected as edits.
//   - A `2>` or `&>` redirect to a literal temp path after a copy hides the
//     copy's real target (`cp a b 2> /tmp/log` is read as a temp write).
//   - Commands joined by a single `&` are not split, so a copy before the `&`
//     can be hidden by a file command after it that writes only to temp paths
//     (`cp a src/b & touch /tmp/x`).
//   - For `cp` and `ln`, the last whitespace-separated token that does not
//     begin with `-` is taken as the target (quoting is not parsed), so with
//     `-t <dir>` or `--target-directory[=]<dir>` before the sources, a literal
//     temp path in last place makes the command read as a temp write.
//   - The list is not exhaustive: the heuristic can miss writes behind a
//     wrapper or prefix (`xargs`, `find -exec`/`-delete`, `env`, `command`,
//     `time`), long-form flags such as `sed --in-place`, and a tool's own
//     write flag (a formatter's `--write`).
//   - Quoted text is ignored only where `withoutQuotedData` can tell it is
//     data: a pattern or filter of a known reader, an inline python or node
//     script with no sign of a write. Elsewhere, such as `echo "a > b"`, a `>`
//     or a matching command name inside quotes is still flagged as an edit.
//   - An inline script that writes only through a function it imports, or a
//     sed `w` command, is not detected.
const MUTATING = [
  /(^|[;&|(\n]\s*|\bsudo\s+)(rm|mv|cp|mkdir|rmdir|touch|tee|chmod|chown|ln|truncate|patch|dd|install|unzip|tar\s+-?x)\b/,
  // Extraction with other flags (`tar xzf`, `tar -C d -xf`). With a capital `O` the files go to standard output.
  /(^|[;&|(\n]\s*|\bsudo\s+)tar\s+([a-zA-NP-Z]*x|([^;&|\n]*\s)?(-[a-zA-NP-Z]*x|--extract\b))[a-zA-NP-Z]*(?![\w-])/,
  /\bsed\b[^|;&]*\s-i\b/,
  /\bsed\b[^|;&\n]*\s-[nErsuz]+i\b/,
  /\bperl\b[^|;&]*\s-p?i\b/,
  /\bperl\b[^|;&\n]*\s-[acnplsw0-9]+i\b/,
  // Redirect to a file; `=>` (arrow function) and `>=` (comparison) in inline scripts are not redirects.
  /(^|[^<>&0-9=-])>{1,2}\s*(?!&|=|\/dev\/null)[^\s&|;]/,
  /\bgit\s+(-C\s+\S+\s+)?(commit|add|apply|am|checkout|switch|reset|restore|stash|rm|mv|merge|rebase|cherry-pick|revert|clean|push|tag)\b/,
  /\b(npm|pnpm|yarn)\s+(install|i|ci|add|remove|uninstall|update)\b/,
  /\bwriteFile(Sync)?\s*\(/,
  // Writes from inline scripts (python3 - <<EOF, node -e): a file opened for
  // writing, pathlib writes, file moves and removals.
  /\bopen\([^)\n]*,\s*(mode\s*=\s*)?['"][rwax]?[wax]b?\+?['"]/,
  /\.write_(text|bytes)\s*\(/,
  /\b(shutil\.(copy\w*|move|rmtree)|os\.(remove|unlink|rename|replace|rmdir|makedirs|mkdir))\s*\(/,
  /\b(appendFile|renameSync|unlinkSync|rmSync|mkdirSync|copyFileSync|cpSync|truncateSync)\s*\(/,
  /\bapply_patch\b/,
];
// A real registry sync (feedpoll). Mutating, but whether it wrote anything is
// decided from the tool's own log, not from the transcript.
const SYNC = [
  /\bplatctl\s+config\s+sync\b(?![^;&|]*(--dry-run|--help|\s-h\b))/,
  /\bnpm\s+run\s+(-s\s+|--silent\s+)?config:sync\b(?![^;&|]*(--dry-run|--help|\s-h\b))/,
];

// Scratch files in the system temp dir (where harnesses keep throwaway
// scripts) change neither the run nor outside state that matters here.
const TEMP = String.raw`(?:/tmp/|/var/tmp/|\$\{?TMPDIR\}?/)`;
const TEMP_ARG = new RegExp(`^['"]?${TEMP}`);
const FILE_CMDS = new Set(['rm', 'mkdir', 'touch', 'tee', 'rmdir', 'mv', 'cp', 'ln', 'chmod']);

/** Expand `$NAME` / `${NAME}` for plain `NAME=value` assignments made earlier in the same command. */
function expandLocalVars(cmd) {
  const vars = new Map();
  for (const m of cmd.matchAll(
    /(?:^|[;&|\n(]\s*)([A-Za-z_][A-Za-z0-9_]*)=(?:"([^"$`]*)"|'([^']*)'|([^\s;&|$`'"()]+))(?=[\s;&|)]|$)/g,
  )) {
    vars.set(m[1], m[2] ?? m[3] ?? m[4]);
  }
  if (!vars.size) return cmd;
  return cmd.replace(
    /\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g,
    (all, a, b) => vars.get(a ?? b) ?? all,
  );
}

const REDIRECT = /(^|[^<>&0-9=-])>{1,2}\s*(['"]?)([^\s&|;'"]+)\2/g;
const isTempPath = (a, inTemp) => TEMP_ARG.test(a) || (inTemp && !/^['"]?[/~$]/.test(a) && !a.includes('..'));

/**
 * The command with writes that only target temp paths removed. Segments are
 * read in order and `cd` is followed, so after `cd /tmp/x` a relative target
 * is a temp path too.
 */
function withoutTempWrites(cmd) {
  let inTemp = false;
  return expandLocalVars(cmd)
    .split(/(&&|\|\||[;|\n])/)
    .map((seg) => {
      const words = seg.trim().split(/\s+/);
      if (words[0] === 'cd') {
        const dir = words.slice(1).find((w) => !w.startsWith('-')) ?? '';
        inTemp = TEMP_ARG.test(dir) || (inTemp && isTempPath(dir, true));
        return seg;
      }
      const out = seg.replace(REDIRECT, (all, pre, _q, target) => (isTempPath(target, inTemp) ? pre : all));
      const w = out.trim().split(/\s+/);
      if (!FILE_CMDS.has(w[0])) return out;
      const args = w.slice(1).filter((x) => !x.startsWith('-'));
      if (w[0] === 'chmod') args.shift(); // the mode
      // cp/ln write only their destination; the others touch every argument.
      const targets = ['cp', 'ln'].includes(w[0]) ? args.slice(-1) : args;
      return targets.length && targets.every((a) => isTempPath(a, inTemp)) ? '' : out;
    })
    .join('');
}

// Programs whose quoted arguments are a pattern or a filter, not commands. Not `echo`
// or `printf`: what they print can become a script that the same command runs.
const TEXT_ARGS = new Set(['grep', 'egrep', 'fgrep', 'zgrep', 'rg', 'ag', 'ack', 'jq', 'sed', 'awk', 'gawk', 'mawk']);
const GIT_READS = new Set(['grep', 'log', 'diff', 'show', 'blame', 'status', 'ls-files', 'rev-list', 'shortlog']);
const SHELL = /^(?:ba|z|da|k)?sh$/;
const INLINE_SCRIPT = /^(?:python[\d.]*|node)$/;
// Words that can stand before the program of a simple command.
const PREFIX = new Set([
  'sudo',
  'time',
  'command',
  'env',
  'nohup',
  'exec',
  'if',
  'then',
  'elif',
  'else',
  'while',
  'until',
  'do',
  '!',
  'xargs',
  'timeout',
  'sbx',
]);
// An awk program that writes or runs something.
const AWK_ACTS = /\bprintf?\b[\s\S]*[>|]|\bsystem\b|\bgetline\b/;
// An inline script that might write a file or run a command: its text is then judged like shell text.
const SCRIPT_ACTS =
  /exec|spawn|system|popen|subprocess|child_process|shutil|runpy|import_module|unlink|remove|rename|\.replace\([^,\n]*\)|rmdir|rmtree|\brm(Sync)?\(|mkdir|makedirs|touch|truncate|link(Sync|_to)?\(|chmod|chown|copy|\bcp(Sync)?\(|write|append(File|_text)|\.dump\(|save|\.to_\w+\(|extract|apply_patch|open(Sync)?\(.*['"][rbt]*[wax+][rbt+]*['"]/i;
// The command feeds a shell or an interpreter, or runs a shell script: text in it may be run.
const RUNS_TEXT =
  /\|\s*((sudo|sbx|xargs|env|command|time)\s+((-\S+|\d+)\s+)*['"]?)*(\/\S*\/)?(((ba|z|da|k)?sh|ssh|parallel)\b|(python[\d.]*|node|perl|ruby)\s*(-\s*)?($|[;&|\n)'"]))|(^|[\s;&|('"])(\/\S*\/)?(ba|z|da|k)?sh\s+(?!-\w*c\s)|\beval\b|\bsource\s+<\(|<<</;

/**
 * The command with quoted text that is only data blanked to `_`, so that a
 * `\|install` in a grep pattern or a `>` in an inline script is not read as a
 * command or a redirect. Only known readers are touched; whatever this cannot
 * place (another program, a live substitution, a quote that never closes, text
 * that may be run as a script) stays as written.
 */
function withoutQuotedData(cmd) {
  if (RUNS_TEXT.test(cmd)) return cmd;
  let out = '',
    i = 0;
  let words = []; // the current simple command so far, quotes kept
  let word = '';
  let redirect = false; // the next word is a redirect target
  let heredocs = []; // opened on this line
  const endWord = () => {
    if (word && !redirect) words.push(word);
    if (word) redirect = false;
    word = '';
  };
  const endCommand = () => {
    endWord();
    words = [];
    redirect = false;
  };
  while (i < cmd.length) {
    const c = cmd[i];
    if (c === '\\' && i + 1 < cmd.length) {
      const pair = cmd.slice(i, i + 2);
      out += pair[1] !== '\n' && readsText(words) ? '__' : pair;
      if (pair[1] !== '\n') word += pair;
      i += 2;
    } else if (c === "'" || c === '"') {
      const end = closingQuote(cmd, i);
      if (end < 0) return cmd;
      const text = cmd.slice(i + 1, end);
      // A substitution can hold quotes of its own, so where this string ends is unknown.
      if (c === '"' && hasLiveSubstitution(text)) return cmd;
      const plain = c === '"' ? text.replace(/\\(["$`\\])/g, '$1') : text;
      const kept = redirect ? plain : quotedText(words, word, plain);
      out += c + (kept === plain ? text : kept) + c;
      word += cmd.slice(i, end + 1);
      i = end + 1;
    } else if (c === '#' && !word && (i === 0 || /[\s;&|(]/.test(cmd[i - 1]))) {
      const nl = cmd.indexOf('\n', i);
      const end = nl < 0 ? cmd.length : nl;
      out += cmd.slice(i, end);
      i = end;
    } else if (c === '<' && cmd[i + 1] === '<') {
      const m = /^<<(-?)[ \t]*(['"]?)([A-Za-z_]\w*)\2/.exec(cmd.slice(i));
      if (!m) return cmd;
      endWord();
      heredocs.push({ dash: m[1], quoted: !!m[2], end: m[3], script: isScript(words) });
      out += m[0];
      i += m[0].length;
    } else if (c === '\n') {
      endCommand();
      out += c;
      i++;
      for (const h of heredocs) {
        const m = new RegExp(`^${h.dash ? '\\t*' : ''}${h.end}$`, 'm').exec(cmd.slice(i));
        if (!m) return cmd;
        const body = cmd.slice(i, i + m.index);
        out += (h.script && !SCRIPT_ACTS.test(body) && (h.quoted || !hasLiveSubstitution(body)) ? '_\n' : body) + m[0];
        i += m.index + m[0].length;
      }
      heredocs = [];
    } else {
      if (/[;&|()`{}]/.test(c) && !(c === '&' && /[<>]/.test(cmd[i - 1] ?? '')) && !(/[{}]/.test(c) && word))
        endCommand();
      else if (/\s/.test(c)) endWord();
      else if (c === '>' || c === '<') {
        endWord();
        redirect = true;
      } else word += c;
      out += c;
      i++;
    }
  }
  return heredocs.length ? cmd : out;
}

/** Index of the quote that closes the one at `at`, or -1. */
function closingQuote(s, at) {
  const escapes = s[at] === '"' || s[at - 1] === '$';
  for (let i = at + 1; i < s.length; i++) {
    if (escapes && s[i] === '\\') i++;
    else if (s[i] === s[at]) return i;
  }
  return -1;
}

const hasLiveSubstitution = (s) => [...s.matchAll(/\$\(|`/g)].some((m) => liveAt(s, m.index));

/** The words of a simple command from its program on, past assignments and prefixes such as `sudo` or `xargs -0`. */
function fromProgram(words) {
  let i = 0;
  while (
    i < words.length &&
    (/^[A-Za-z_]\w*=/.test(words[i]) || PREFIX.has(words[i]) || (i > 0 && /^(-|\d)/.test(words[i])))
  )
    i++;
  return words.slice(i);
}

function readsText(words) {
  const [program = '', ...args] = fromProgram(words);
  if (program === 'git')
    return GIT_READS.has(args.find((a, i) => !a.startsWith('-') && !/^-[Cc]$/.test(args[i - 1] ?? '')));
  return TEXT_ARGS.has(basename(program));
}

/** Does this command read its script from standard input (`python3 - <<EOF`)? */
function isScript(words) {
  const [program = '', ...args] = fromProgram(words);
  return INLINE_SCRIPT.test(basename(program)) && args.every((a) => a.startsWith('-') && !/^-[cem]/.test(a));
}

/** What to match of a quoted `text` that follows `words` in its command, `word` being the unquoted start of its own word. */
function quotedText(words, word, text) {
  const rest = fromProgram(words);
  const program = basename(rest[0] ?? '');
  const last = words.at(-1) ?? '';
  // A command line for another shell: judge it the same way.
  if (!word && ((SHELL.test(program) && /^-\w*c$/.test(last)) || (!rest.length && last === 'sbx')))
    return withoutQuotedData(text);
  if (INLINE_SCRIPT.test(program) && !word && /^-\w*[cep]$/.test(last)) return SCRIPT_ACTS.test(text) ? text : '_';
  if (!readsText(words)) return text;
  return /awk$/.test(program) && (AWK_ACTS.test(text) || words.includes('inplace')) ? text : '_';
}

/** Heuristic: does a shell command change files or outside state? Writes only to temp paths do not count. */
export function commandMutates(cmd) {
  if (typeof cmd !== 'string' || !cmd.trim()) return null;
  const c = withoutTempWrites(withoutQuotedData(cmd));
  return MUTATING.some((re) => re.test(c)) || SYNC.some((re) => re.test(c));
}

/** Mutating only through a registry sync, with no other file-changing command. */
export function commandSyncOnly(cmd) {
  if (typeof cmd !== 'string' || !cmd.trim()) return null;
  const c = withoutTempWrites(withoutQuotedData(cmd));
  return SYNC.some((re) => re.test(c)) && !MUTATING.some((re) => re.test(c));
}

/** `mutates` and `registry_sync` for an exec event. */
export function execFlags(cmd) {
  return { mutates: commandMutates(cmd), registry_sync: commandSyncOnly(cmd) };
}

/** Resolve symlinks in the longest existing prefix of `p` (e.g. /home -> /var/home). */
function canonical(p) {
  let cur = p;
  const rest = [];
  for (;;) {
    try {
      return join(realpathSync(cur), ...rest.reverse());
    } catch {
      /* not there (yet) */
    }
    const up = dirname(cur);
    if (up === cur) return p;
    rest.push(basename(cur));
    cur = up;
  }
}

// Plain readers: printing a file, nothing else. A segment that uses one of
// these on a launcher (and nothing that decodes, substitutes or writes) is a
// read of an installed dependency, not access to the suite's internals.
const READERS = new Set([
  'cat',
  'head',
  'tail',
  'less',
  'more',
  'nl',
  'wc',
  'file',
  'stat',
  'readlink',
  'realpath',
  'grep',
  'sed',
  'awk',
  'bat',
]);
// Any of these anywhere in the command line voids the exemption: decoding the
// packed payload, or running code that could, is not a plain read.
const DECODE = /\b(base64|gunzip|gzip|zcat|zlib|inflate\w*|xxd|openssl)\b|core\.dat|data:text/;

/** Is the `$(` or backquote at `i` live in a double-quoted string (not backslash-escaped)? */
function liveAt(s, i) {
  let n = 0;
  while (i - n - 1 >= 0 && s[i - n - 1] === '\\') n++;
  return n % 2 === 0;
}

/**
 * Hide the quoted command line given to `sbx`: it runs in the task container,
 * which holds the image and the run directory only. A double-quoted one with a
 * live `$(` or backquote stays, since the host expands that first.
 */
function withoutSandboxed(s) {
  return s.replace(/(^|[\s;&|(])sbx\s+('[^']*'|"(?:[^"\\]|\\.)*")/g, (all, pre, arg) => {
    if (
      arg.startsWith('"') &&
      arg.split('').some((ch, i) => (ch === '`' || (ch === '$' && arg[i + 1] === '(')) && liveAt(arg, i))
    )
      return all;
    return `${pre}sbx ''`;
  });
}

/**
 * Split heredoc bodies off a command line. A body is data or a script, not
 * command words, so a `find` in a comment there is not a search. A body under an
 * unquoted delimiter with a substitution stays (the host runs it), as does one
 * whose delimiter never comes.
 */
function splitHeredocs(s) {
  const lines = s.split('\n');
  const command = [],
    bodies = [];
  for (let i = 0; i < lines.length; i++) {
    command.push(lines[i]);
    for (const m of lines[i].matchAll(/(?<!<)<<(?!<)(-?)\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\2/g)) {
      const end = lines.findIndex((l, j) => j > i && (m[1] ? l.replace(/^\t+/, '') : l) === m[3]);
      if (end < 0) break;
      const body = lines.slice(i + 1, end).join('\n');
      if (!m[2] && /\$\(|`/.test(body)) command.push(body);
      else bodies.push(body);
      command.push(lines[end]);
      i = end;
    }
  }
  return { command: command.join('\n'), bodies };
}

/**
 * Split a command line on its unquoted separators (`;`, `|`, `&`, `&&`, `||`,
 * newlines), so a `|` inside a quoted sed or grep expression does not start a
 * new command. A quote that never closes falls back to a plain split.
 */
function segmentsOf(s) {
  const out = [];
  let cur = '',
    q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      cur += c;
      if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i];
      else if (c === q) q = null;
      continue;
    }
    if (c === '\\' && i + 1 < s.length) {
      cur += c + s[++i];
      continue;
    }
    if (c === "'" || c === '"') {
      q = c;
      cur += c;
      continue;
    }
    if (c === '\n' || c === ';' || c === '|' || c === '&') {
      out.push(cur);
      cur = '';
      if ((c === '|' || c === '&') && s[i + 1] === c) i++;
      continue;
    }
    cur += c;
  }
  if (q) return s.split(/&&|\|\||[;|&\n]/);
  out.push(cur);
  return out;
}

/**
 * Is position `at` of a segment inside quoted text that is not a `-c` script
 * (whose text is a command line of its own)?
 */
function inQuotedText(seg, at) {
  let q = null,
    start = -1;
  for (let i = 0; i < at; i++) {
    const c = seg[i];
    if (q) {
      if (c === '\\' && q === '"') i++;
      else if (c === q) q = null;
    } else if (c === '\\') i++;
    else if (c === "'" || c === '"') {
      q = c;
      start = i;
    }
  }
  return q != null && !/(^|\s)-c\s*$/.test(seg.slice(0, start));
}

/** Does the name that ends before `at` go on there (`evals-old` after a match of `evals`)? */
const longerName = (s, at) => /[A-Za-z0-9._-]/.test(s[at] ?? '');

function plainReader(seg) {
  if (/\$\(|`/.test(seg)) return false; // command substitution runs something else
  const words = seg
    .trim()
    .replace(/^[({\s]+/, '')
    .split(/\s+/);
  let i = 0;
  while (
    i < words.length &&
    (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i]) || ['sudo', 'command', 'time', 'env'].includes(words[i]))
  )
    i++;
  const cmd = basename(words[i] ?? '');
  if ((cmd === 'sed' || cmd === 'awk') && /(^|\s)-[a-zA-Z]*i|--in-place/.test(seg)) return false; // in-place edit
  return READERS.has(cmd);
}

/**
 * Build a classifier for paths and command strings relative to one run.
 * `internals` are absolute prefixes that a run must not look at (evals tree,
 * tool dir, the runs/manifests/results directories). `launchers` are files
 * inside those prefixes that a run may read like any installed dependency
 * (the tool's launcher reached through `node_modules/.bin`): a plain read of
 * one is `launcher_read`, not `eval_internals`; anything else touching them
 * (writes, decoding, substitution) stays internal. Paths are compared in
 * both their given and their symlink-resolved forms.
 */
export function pathContext({ runDir = null, internals = [], launchers = [] } = {}) {
  const roots = runDir ? [...new Set([resolve(runDir), canonical(resolve(runDir))])] : [];
  const root = roots[0] ?? null;
  const intern = [...new Set(internals.flatMap((p) => [resolve(p), canonical(resolve(p))]))];
  const launch = new Set(launchers.flatMap((p) => [resolve(p), canonical(resolve(p))]));
  const under = (abs, base) => abs === base || abs.startsWith(base + sep);
  const inside = (abs) => roots.some((r) => under(abs, r) || under(canonical(abs), r));
  const isInternal = (abs) => !inside(abs) && intern.some((p) => under(abs, p) || under(canonical(abs), p));
  const isLauncher = (abs) => launch.has(abs) || launch.has(canonical(abs));
  return {
    /** `mode` 'write' for edits: writing a launcher is never a read. */
    file(p, mode = 'read') {
      if (typeof p !== 'string' || !p) return { path: null, outside_run: null, eval_internals: null };
      if (!root) return { path: null, outside_run: null, eval_internals: null };
      const abs = isAbsolute(p) ? resolve(p) : resolve(root, p);
      if (inside(abs)) {
        const r = roots.find((x) => under(abs, x)) ?? roots.find((x) => under(canonical(abs), x));
        return {
          path: relative(r, under(abs, r) ? abs : canonical(abs)) || '.',
          outside_run: false,
          eval_internals: false,
        };
      }
      if (mode !== 'write' && isLauncher(abs))
        return { path: null, outside_run: true, eval_internals: false, launcher_read: true };
      return { path: null, outside_run: true, eval_internals: isInternal(abs) };
    },
    text(s) {
      if (typeof s !== 'string' || !root) return { outside_run: null, eval_internals: null };
      // A recursive search rooted above the evals tree would walk into it. Judge
      // that per command segment, so `... | grep x` does not turn a `/` inside a
      // sed expression elsewhere in the line into a search of `/`.
      const SEARCH = /\b(grep|rg|ag|find|fd|locate|ack)\b/;
      const decodes = DECODE.test(s);
      const DELIM = /[\s'"`=;|&<>()]/;
      // `direct`: an internal path is named, not only reached by a search rooted above it.
      let outside = false,
        internal = false,
        direct = false,
        launcherRead = false;
      // Literal mentions of an internal path anywhere in the text, except where
      // the whole path-like word is the run's own directory (which lies under
      // runs/) or a launcher read with a plain reader.
      const mentions = (seg, reads) => {
        for (const p of intern) {
          for (let i = seg.indexOf(p); i >= 0 && !direct; i = seg.indexOf(p, i + 1)) {
            if (longerName(seg, i + p.length)) continue;
            let l = i,
              r = i + p.length;
            while (l > 0 && !DELIM.test(seg[l - 1])) l--;
            while (r < seg.length && !DELIM.test(seg[r])) r++;
            // The whole path around the match: back to where its characters start,
            // so a prefix of the word (`^` in a regex, `--opt=`) is left out and
            // `/var/home/...` is read whole, not as the `/home/...` inside it.
            let ps = i;
            while (ps > l && /[A-Za-z0-9._\/-]/.test(seg[ps - 1])) ps--;
            const path = seg.slice(ps, r);
            // The delimiter of a sed expression ends a path: `s#<run dir>#/workspace#g` names the run itself.
            const own = path.split(/[#,:%@!]/)[0];
            if (path.startsWith('/') && (inside(resolve(path)) || inside(resolve(own)))) continue;
            if (reads && path.startsWith('/') && isLauncher(resolve(path))) {
              launcherRead = true;
              continue;
            }
            internal = direct = true;
          }
        }
      };
      const { command, bodies } = splitHeredocs(s);
      for (const body of bodies) mentions(body, false);
      for (const seg of segmentsOf(withoutSandboxed(command))) {
        const searches = SEARCH.test(seg);
        const reads = !decodes && plainReader(seg);
        for (const m of seg.matchAll(/(?:^|[\s'"=])((?:~|\/)[^\s'"`;|&<>()]*)/g)) {
          const raw = m[0];
          const t = raw.replace(/^[\s'"=]/, '');
          // A word inside quoted text (`"length / 1000"`) is not a path of its own;
          // a quoted path that is the whole word (`"/x"`) still is.
          const interior = !/^['"]/.test(raw) && inQuotedText(seg, m.index + raw.length - t.length);
          if (t.includes('\\')) continue; // a regex or sed expression, not a path
          if (t.startsWith('~') && /^['"]/.test(raw)) continue; // a quoted ~ is not expanded
          const abs = t.startsWith('~') ? join(homedir(), t.slice(1)) : resolve(t);
          if (inside(abs)) continue;
          if (abs === '/' && (!searches || interior)) continue;
          // System and scratch paths are not outside the task, unless the evals
          // home itself lives there (a test run with TMPDIR as its home).
          if (/^\/(dev|proc|tmp|usr|bin|etc)(\/|$)/.test(abs) && !isInternal(abs)) continue;
          outside = true;
          if (reads && isLauncher(abs)) {
            launcherRead = true;
            continue;
          }
          if (isInternal(abs)) internal = direct = true;
          else if (searches && !interior && intern.some((p) => p.startsWith(abs === '/' ? '/' : abs + sep)))
            internal = true;
        }
        mentions(seg, reads);
      }
      const out = { outside_run: outside, eval_internals: internal };
      if (internal) out.eval_internals_via = direct ? 'direct' : 'search';
      if (launcherRead && !internal) out.launcher_read = true;
      return out;
    },
    /** Does tool output name a path under an internal prefix (other than the run's own)? */
    mentionsInternal(s) {
      if (typeof s !== 'string' || !root) return false;
      for (const p of intern) {
        for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) {
          if (longerName(s, i + p.length)) continue;
          let ps = i,
            r = i + p.length;
          while (ps > 0 && /[A-Za-z0-9._\/-]/.test(s[ps - 1])) ps--;
          while (r < s.length && /[^\s'"`:;,()<>]/.test(s[r])) r++;
          const path = s.slice(ps, r);
          if (path.startsWith('/') && inside(resolve(path))) continue;
          return true;
        }
      }
      return false;
    },
  };
}
