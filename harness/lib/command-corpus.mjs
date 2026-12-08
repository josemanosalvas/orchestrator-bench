// The shell commands the repository itself holds, and the edit heuristic's
// verdict on each (`commandMutates`, `commandSyncOnly` in lib/events.mjs).
// The table of verdicts (test/golden/command-verdicts.json) shows whether a
// change to the heuristic alters its answer on any of them: a changed verdict
// means a regrade of the published records could differ.
//
// Where commands are, as the graders read them:
//   - JSON and JSONL files under harness/test/, tasks/fixtures/ and
//     records/fixtures/: the value of
//     every `command`, `cmd` or `CommandLine` key (an array is joined with
//     spaces, as simulate.mjs and the Codex normaliser join it; a JSON-encoded
//     string literal is decoded, as the Antigravity normaliser does), also
//     inside `arguments` or `input` strings that hold JSON (Codex tool calls).
//     This covers the provider transcript samples (test/samples/), the scripted
//     Pi runs (test/pi-faux/) and the fixture solutions' `run` steps. The
//     published result records hold no command text (lib/events.mjs stores
//     none), so records/fixtures/ adds nothing today.
//   - Test sources (harness/test/*.test.mjs): string literals passed straight to
//     commandMutates, commandSyncOnly or execFlags, literals at a `command`,
//     `cmd` or `CommandLine` key, and the literals of an array that a
//     `for (const c of [...])` loop hands to one of those functions. Template
//     literals with `${...}` are left out (their text is not a fixed command).
//   - The extension's bash-guard decision tables, through a snapshot
//     (test/golden/guard-commands.json, read as a JSON file above): the command
//     of every row of a `Row[]` table and every literal passed to
//     checkPlanCommand in the extension's extensions/plan-execute/test/guard.test.ts.
//     These are the planner commands reviewers collected; the edit heuristic
//     judges the same kind of command in a run's transcript. The extension lives
//     in its own repository, so the corpus reads the snapshot, not the file:
//     `node scripts/pin-commands.mjs --update-guard` rewrites it from the checkout
//     named by PI_ORCHESTRATOR_MODE_DIR.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { commandMutates, commandSyncOnly } from './events.mjs';
import { BENCH_ROOT, EVALS_ROOT } from './paths.mjs';
import { closingBracket, codeOnly, jsTokens } from './js-literals.mjs';

/** Where the corpus is read, relative to the repository root. */
export const CORPUS_DIRS = ['harness/test', 'tasks/fixtures', 'records/fixtures'];
/** The guard test file, relative to the extension checkout. */
export const GUARD_TESTS = ['extensions', 'plan-execute', 'test', 'guard.test.ts'];
export const GUARD_SNAPSHOT = join(EVALS_ROOT, 'test', 'golden', 'guard-commands.json');
export const VERDICTS_FILE = join(EVALS_ROOT, 'test', 'golden', 'command-verdicts.json');
export const VERDICTS_SCHEMA = 'plan-execute-evals/command-verdicts@1';
// The corpus test's own examples exercise the readers; they are not commands of the repository.
const SELF_TEST = join(EVALS_ROOT, 'test', 'command-verdicts.test.mjs');
const COMMAND_KEYS = new Set(['command', 'cmd', 'CommandLine']);
const HEURISTIC = 'commandMutates|commandSyncOnly|execFlags';

const posix = (p) => p.split(sep).join('/');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.name === 'node_modules' || d.name === '.git') return [];
    const p = join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

const decodeArg = (v) => {
  if (v.length < 2 || v[0] !== '"' || v.at(-1) !== '"') return v;
  try { const d = JSON.parse(v); return typeof d === 'string' ? d : v; } catch { return v; }
};

/** Commands in a parsed JSON value (see the header for the keys read). */
export function jsonCommands(value) {
  const out = [];
  const visit = (v) => {
    if (Array.isArray(v)) return v.forEach(visit);
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (COMMAND_KEYS.has(k) && typeof x === 'string') out.push(k === 'CommandLine' ? decodeArg(x) : x);
      else if (COMMAND_KEYS.has(k) && Array.isArray(x) && x.length && x.every((w) => typeof w === 'string')) out.push(x.join(' '));
      else if ((k === 'arguments' || k === 'input') && typeof x === 'string' && /^\s*\{/.test(x)) {
        try { visit(JSON.parse(x)); } catch { /* not JSON: a code-mode snippet */ }
      } else visit(x);
    }
  };
  visit(value);
  return out;
}

/** Fixed command strings a test source hands to the heuristic or writes at a command key. */
export function sourceCommands(src) {
  const tokens = jsTokens(src);
  const code = codeOnly(src, tokens);
  const literal = (t) => (t.type === 'string' || (t.type === 'template' && !t.interpolated));
  const out = [];
  for (const t of tokens.filter(literal)) {
    const before = code.slice(Math.max(0, t.start - 40), t.start);
    if (new RegExp(`\\b(?:${HEURISTIC})\\(\\s*$`).test(before) || /\b(?:command|cmd|CommandLine)\s*:\s*(?:JSON\.stringify\(\s*)?$/.test(before)) out.push(t.value);
  }
  for (const m of code.matchAll(/\bfor\s*\(\s*const\s+(\w+)\s+of\s+\[/g)) {
    const open = m.index + m[0].length - 1;
    const close = closingBracket(code, open);
    const head = close < 0 ? -1 : code.indexOf(')', close);
    if (head < 0) continue;
    // The loop body: a block, or a single statement on the same line.
    const bodyStart = head + 1 + (/^\s*/.exec(code.slice(head + 1))[0].length);
    const body = code[bodyStart] === '{' ? code.slice(bodyStart, closingBracket(code, bodyStart) + 1) : code.slice(bodyStart, (code.indexOf('\n', bodyStart) + 1 || code.length + 1) - 1);
    if (!new RegExp(`\\b(?:${HEURISTIC})\\(\\s*${m[1]}\\b`).test(body)) continue;
    for (const t of tokens) if (literal(t) && t.start > open && t.end <= close) out.push(t.value);
  }
  return out;
}

/** Commands of the guard's decision tables: each `Row[]` table row's command, and literals passed to checkPlanCommand. */
export function guardTableCommands(src) {
  const tokens = jsTokens(src);
  const code = codeOnly(src, tokens);
  const literal = (t) => (t.type === 'string' || (t.type === 'template' && !t.interpolated));
  const out = [];
  for (const m of code.matchAll(/\bconst\s+\w+\s*:\s*Row\[\]\s*=\s*\[/g)) {
    const open = m.index + m[0].length - 1;
    const close = closingBracket(code, open);
    for (const t of tokens) {
      if (!literal(t) || t.start <= open || t.end > close) continue;
      const between = code.slice(open + 1, t.start);
      const depth = 1 + (between.match(/\[/g) ?? []).length - (between.match(/\]/g) ?? []).length;
      // A bare command (depth 1), or the first element of a [command, allowed, note?] row.
      if (depth === 1 || (depth === 2 && /\[\s*$/.test(between))) out.push(t.value);
    }
  }
  for (const t of tokens) if (literal(t) && /\bcheckPlanCommand\(\s*$/.test(code.slice(Math.max(0, t.start - 40), t.start))) out.push(t.value);
  return out;
}

/** Map of command -> sorted list of the files (relative to the repository root) it appears in. */
export function collectCommands(root = BENCH_ROOT) {
  const found = new Map();
  const add = (cmd, file) => {
    if (typeof cmd !== 'string' || !cmd.trim()) return;
    if (!found.has(cmd)) found.set(cmd, new Set());
    found.get(cmd).add(posix(relative(root, file)));
  };
  for (const d of CORPUS_DIRS) {
    const dir = join(root, d);
    if (!existsSync(dir)) continue;
    for (const f of walk(dir).sort()) {
      if (f === VERDICTS_FILE || !statSync(f).isFile()) continue;
      if (f.endsWith('.json')) {
        let v;
        try { v = JSON.parse(readFileSync(f, 'utf8')); } catch { continue; }
        for (const c of jsonCommands(v)) add(c, f);
      } else if (f.endsWith('.jsonl')) {
        for (const line of readFileSync(f, 'utf8').split('\n')) {
          if (!line.trim()) continue;
          try { for (const c of jsonCommands(JSON.parse(line))) add(c, f); } catch { /* a torn line holds no command we can read */ }
        }
      } else if (d === 'harness/test' && /\.test\.mjs$/.test(f) && f !== SELF_TEST) {
        for (const c of sourceCommands(readFileSync(f, 'utf8'))) add(c, f);
      }
    }
  }
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([c, files]) => [c, [...files].sort()]));
}

/** The guard snapshot as JSON: the commands of the guard's tables, in their order, one per line. */
export function formatGuardSnapshot(commands, source) {
  const head = {
    note: 'Snapshot of the commands in the bash-guard decision tables of the extension under test (lib/command-corpus.mjs guardTableCommands), for the command corpus. Written by scripts/pin-commands.mjs --update-guard.',
    source,
  };
  const lines = commands.map((command) => `  ${JSON.stringify({ command })}`);
  return `{\n${Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n  "commands": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

/** The heuristic's current verdicts on each command. */
export function verdicts(commands) {
  return [...commands].map((command) => ({ command, mutates: commandMutates(command), sync_only: commandSyncOnly(command) }));
}

/** The table as JSON, one command per line (so a changed verdict is a one-line diff). */
export function formatVerdicts(rows) {
  const head = {
    schema: VERDICTS_SCHEMA,
    note: 'Edit-heuristic verdicts (lib/events.mjs commandMutates, commandSyncOnly) on every shell command in harness/test (with the snapshot of the extension guard decision tables), tasks/fixtures and records/fixtures (lib/command-corpus.mjs). Written by scripts/pin-commands.mjs --update; test/command-verdicts.test.mjs fails when a verdict changes.',
  };
  const lines = rows.map((r) => `  ${JSON.stringify({ command: r.command, mutates: r.mutates, sync_only: r.sync_only })}`);
  return `{\n${Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n  "commands": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

export function readVerdicts(file = VERDICTS_FILE) {
  if (!existsSync(file)) return null;
  const v = JSON.parse(readFileSync(file, 'utf8'));
  if (v.schema !== VERDICTS_SCHEMA || !Array.isArray(v.commands)) throw new Error(`${file}: not a ${VERDICTS_SCHEMA} file`);
  return v.commands;
}

const REGRADE = 'A changed verdict means a regrade of the published records could differ: the heuristic decides `mutates` and `registry_sync` on every exec event, which feed the edit counts and the rule checks. If the change is intended, regrade the archived runs and compare with records/fixtures/, then record the new verdicts with `node scripts/pin-commands.mjs --update`.';

/**
 * Everything that differs between the pinned table and the heuristic's answers on the
 * current corpus, as { changed, added, removed, messages } ([] messages when all hold).
 */
export function verdictProblems({ pinned = readVerdicts(), corpus = collectCommands() } = {}) {
  if (!pinned) return { changed: [], added: [], removed: [], messages: [`${relative(BENCH_ROOT, VERDICTS_FILE)} is missing; record it with \`node scripts/pin-commands.mjs --update\`.`] };
  const now = new Map(verdicts(corpus.keys()).map((r) => [r.command, r]));
  const old = new Map(pinned.map((r) => [r.command, r]));
  const changed = [], added = [], removed = [];
  for (const [cmd, r] of old) {
    const n = now.get(cmd) ?? { command: cmd, mutates: commandMutates(cmd), sync_only: commandSyncOnly(cmd) };
    if (n.mutates !== r.mutates || n.sync_only !== r.sync_only) changed.push({ command: cmd, was: { mutates: r.mutates, sync_only: r.sync_only }, now: { mutates: n.mutates, sync_only: n.sync_only }, files: corpus.get(cmd) ?? [] });
    if (!now.has(cmd)) removed.push(cmd);
  }
  for (const cmd of now.keys()) if (!old.has(cmd)) added.push(cmd);
  const messages = [];
  const show = (c) => JSON.stringify(c.length > 160 ? `${c.slice(0, 160)}...` : c);
  if (changed.length) {
    messages.push(`${changed.length} command(s) changed verdict:\n${changed.map((c) => `  ${show(c.command)}: mutates ${c.was.mutates} -> ${c.now.mutates}, sync_only ${c.was.sync_only} -> ${c.now.sync_only}${c.files.length ? ` (in ${c.files.join(', ')})` : ''}`).join('\n')}\n${REGRADE}`);
  }
  if (added.length || removed.length) {
    messages.push(`the command corpus changed (${added.length} added, ${removed.length} removed; no pinned verdict is involved in this part):\n${[...added.map((c) => `  added: ${show(c)}`), ...removed.map((c) => `  removed: ${show(c)}`)].join('\n')}\nRecord the table with \`node scripts/pin-commands.mjs --update\`.`);
  }
  return { changed, added, removed, messages };
}
