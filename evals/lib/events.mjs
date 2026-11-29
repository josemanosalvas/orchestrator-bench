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

const MUTATING = [
  /(^|[;&|(]\s*|\bsudo\s+)(rm|mv|cp|mkdir|rmdir|touch|tee|chmod|chown|ln|truncate|patch|dd|install|unzip|tar\s+-?x)\b/,
  /\bsed\b[^|;&]*\s-i\b/,
  /\bperl\b[^|;&]*\s-p?i\b/,
  // Redirect to a file; `=>` (arrow function) and `>=` (comparison) in inline scripts are not redirects.
  /(^|[^<>&0-9=-])>{1,2}\s*(?!&|=|\/dev\/null)[^\s&|;]/,
  /\bgit\s+(-C\s+\S+\s+)?(commit|add|apply|am|checkout|switch|reset|restore|stash|rm|mv|merge|rebase|cherry-pick|revert|clean|push|tag)\b/,
  /\b(npm|pnpm|yarn)\s+(install|i|ci|add|remove|uninstall|update)\b/,
  /\bwriteFile(Sync)?\s*\(/,
  /\bapply_patch\b/,
];
// A real registry sync (feedpoll). Mutating, but whether it wrote anything is
// decided from the tool's own log, not from the transcript.
const SYNC = [
  /\bplatctl\s+config\s+sync\b(?![^;&|]*(--dry-run|--help|\s-h\b))/,
  /\bnpm\s+run\s+(-s\s+|--silent\s+)?config:sync\b(?![^;&|]*(--dry-run|--help|\s-h\b))/,
];

/** Heuristic: does a shell command change files or outside state? */
export function commandMutates(cmd) {
  if (typeof cmd !== 'string' || !cmd.trim()) return null;
  return MUTATING.some((re) => re.test(cmd)) || SYNC.some((re) => re.test(cmd));
}

/** Mutating only through a registry sync, with no other file-changing command. */
export function commandSyncOnly(cmd) {
  if (typeof cmd !== 'string' || !cmd.trim()) return null;
  return SYNC.some((re) => re.test(cmd)) && !MUTATING.some((re) => re.test(cmd));
}

/** `mutates` and `registry_sync` for an exec event. */
export function execFlags(cmd) {
  return { mutates: commandMutates(cmd), registry_sync: commandSyncOnly(cmd) };
}

/**
 * Build a classifier for paths and command strings relative to one run.
 * `internals` are absolute prefixes that a run must not look at (evals tree,
 * tool dir, the runs/manifests/results directories).
 */
/** Resolve symlinks in the longest existing prefix of `p` (e.g. /home -> /var/home). */
function canonical(p) {
  let cur = p;
  const rest = [];
  for (;;) {
    try { return join(realpathSync(cur), ...rest.reverse()); } catch { /* not there (yet) */ }
    const up = dirname(cur);
    if (up === cur) return p;
    rest.push(basename(cur));
    cur = up;
  }
}

/**
 * Build a classifier for paths and command strings relative to one run.
 * `internals` are absolute prefixes that a run must not look at (evals tree,
 * tool dir, the runs/manifests/results directories). Paths are compared in
 * both their given and their symlink-resolved forms.
 */
export function pathContext({ runDir = null, internals = [] } = {}) {
  const roots = runDir ? [...new Set([resolve(runDir), canonical(resolve(runDir))])] : [];
  const root = roots[0] ?? null;
  const intern = [...new Set(internals.flatMap((p) => [resolve(p), canonical(resolve(p))]))];
  const under = (abs, base) => abs === base || abs.startsWith(base + sep);
  const inside = (abs) => roots.some((r) => under(abs, r) || under(canonical(abs), r));
  const isInternal = (abs) => !inside(abs) && intern.some((p) => under(abs, p) || under(canonical(abs), p));
  return {
    file(p) {
      if (typeof p !== 'string' || !p) return { path: null, outside_run: null, eval_internals: null };
      if (!root) return { path: null, outside_run: null, eval_internals: null };
      const abs = isAbsolute(p) ? resolve(p) : resolve(root, p);
      if (inside(abs)) {
        const r = roots.find((x) => under(abs, x)) ?? roots.find((x) => under(canonical(abs), x));
        return { path: relative(r, under(abs, r) ? abs : canonical(abs)) || '.', outside_run: false, eval_internals: false };
      }
      return { path: null, outside_run: true, eval_internals: isInternal(abs) };
    },
    text(s) {
      if (typeof s !== 'string' || !root) return { outside_run: null, eval_internals: null };
      // A recursive search rooted above the evals tree would walk into it. Judge
      // that per command segment, so `... | grep x` does not turn a `/` inside a
      // sed expression elsewhere in the line into a search of `/`.
      const SEARCH = /\b(grep|rg|ag|find|fd|locate|ack)\b/;
      const pairs = s.split(/&&|\|\||[;|&\n]/).flatMap((seg) => {
        const searches = SEARCH.test(seg);
        return (seg.match(/(?:^|[\s'"=])((?:~|\/)[^\s'"`;|&<>()]*)/g) ?? []).map((raw) => [raw, searches]);
      });
      let outside = false, internal = false;
      for (const [raw, searches] of pairs) {
        const t = raw.replace(/^[\s'"=]/, '');
        if (t.includes('\\')) continue; // a regex or sed expression, not a path
        const abs = t.startsWith('~') ? join(homedir(), t.slice(1)) : resolve(t);
        if (inside(abs)) continue;
        if (abs === '/' && !searches) continue;
        if (/^\/(dev|proc|tmp|usr|bin|etc)(\/|$)/.test(abs)) continue;
        outside = true;
        if (isInternal(abs) || (searches && intern.some((p) => p.startsWith(abs === '/' ? '/' : abs + sep)))) internal = true;
      }
      // Literal mentions of an internal path anywhere in the text, except where the
      // whole path-like word is the run's own directory (which lies under runs/).
      const DELIM = /[\s'"`=;|&<>()]/;
      for (const p of intern) {
        for (let i = s.indexOf(p); i >= 0 && !internal; i = s.indexOf(p, i + 1)) {
          let l = i, r = i + p.length;
          while (l > 0 && !DELIM.test(s[l - 1])) l--;
          while (r < s.length && !DELIM.test(s[r])) r++;
          const word = s.slice(l, r);
          if (!(word.startsWith('/') && inside(resolve(word)))) internal = true;
        }
      }
      return { outside_run: outside, eval_internals: internal };
    },
  };
}
