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
//   path: string | null,                        // run-dir-relative target, when known and inside the run dir
//   outside_run: boolean | null,                // target or command refers to paths outside the run dir
//   eval_internals: boolean | null,             // refers to the evals tree, tool dir or other runs
//   inferred: boolean                           // synthesised (e.g. a hand-back from a model switch)
// }
// No message text, command text or absolute path is ever stored.
import { homedir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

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
    path: fields.path ?? null,
    outside_run: fields.outside_run ?? null,
    eval_internals: fields.eval_internals ?? null,
    inferred: !!fields.inferred,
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
  /(^|[^<>&0-9-])>{1,2}\s*(?!&|\/dev\/null)[^\s&|;]/,
  /\bgit\s+(-C\s+\S+\s+)?(commit|add|apply|am|checkout|switch|reset|restore|stash|rm|mv|merge|rebase|cherry-pick|revert|clean|push|tag)\b/,
  /\b(npm|pnpm|yarn)\s+(install|i|ci|add|remove|uninstall|update)\b/,
  /\bplatctl\s+config\s+sync\b(?![^;&|]*--dry-run)/,
  /\bnpm\s+run\s+(-s\s+|--silent\s+)?config:sync\b(?![^;&|]*--dry-run)/,
  /\bwriteFile(Sync)?\s*\(/,
  /\bapply_patch\b/,
];

/** Heuristic: does a shell command change files or outside state? */
export function commandMutates(cmd) {
  if (typeof cmd !== 'string' || !cmd.trim()) return null;
  return MUTATING.some((re) => re.test(cmd));
}

/**
 * Build a classifier for paths and command strings relative to one run.
 * `internals` are absolute prefixes that a run must not look at (evals tree,
 * tool dir, the runs/manifests/results directories).
 */
export function pathContext({ runDir = null, internals = [] } = {}) {
  const root = runDir ? resolve(runDir) : null;
  const inside = (abs) => !!root && (abs === root || abs.startsWith(root + sep));
  const isInternal = (abs) => internals.some((p) => abs === p || abs.startsWith(p + sep)) && !inside(abs);
  return {
    file(p) {
      if (typeof p !== 'string' || !p) return { path: null, outside_run: null, eval_internals: null };
      if (!root) return { path: null, outside_run: null, eval_internals: null };
      const abs = isAbsolute(p) ? resolve(p) : resolve(root, p);
      if (inside(abs)) return { path: relative(root, abs) || '.', outside_run: false, eval_internals: false };
      return { path: null, outside_run: true, eval_internals: isInternal(abs) };
    },
    text(s) {
      if (typeof s !== 'string' || !root) return { outside_run: null, eval_internals: null };
      const tokens = s.match(/(?:^|[\s'"=])((?:~|\/)[^\s'"`;|&<>()]*)/g) ?? [];
      // A recursive search rooted above the evals tree would walk into it.
      const searches = /\b(grep|rg|ag|find|fd|locate|ack)\b/.test(s);
      let outside = false, internal = false;
      for (const raw of tokens) {
        const t = raw.replace(/^[\s'"=]/, '');
        const abs = t.startsWith('~') ? join(homedir(), t.slice(1)) : resolve(t);
        if (inside(abs)) continue;
        if (abs === '/' && !searches) continue;
        if (/^\/(dev|proc|tmp|usr|bin|etc)(\/|$)/.test(abs)) continue;
        outside = true;
        if (isInternal(abs) || (searches && internals.some((p) => p.startsWith(abs === '/' ? '/' : abs + sep)))) internal = true;
      }
      for (const p of internals) if (s.includes(p)) internal = true;
      return { outside_run: outside, eval_internals: internal };
    },
  };
}
