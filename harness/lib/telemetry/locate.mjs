// Find provider-native log files for a native session id. Roots are
// configurable so tests can point at synthetic trees.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function defaultRoots(env = process.env) {
  const home = homedir();
  return {
    claudeProjects: env.CLAUDE_PROJECTS_DIR ?? join(home, '.claude', 'projects'),
    codexHome: env.CODEX_HOME ?? join(home, '.codex'),
    antigravity:
      env.ANTIGRAVITY_DATA_DIRS?.split(':') ??
      findAntigravityDirs(join(home, '.t3', 'userdata', 'providers', 'antigravity')),
    t3State: env.T3_STATE_DB ?? join(home, '.t3', 'userdata', 'statev2.sqlite'),
  };
}

function findAntigravityDirs(base) {
  if (!existsSync(base)) return [];
  return readdirSync(base)
    .map((d) => join(base, d, 'antigravity-acp'))
    .filter((d) => existsSync(join(d, 'brain')));
}

function walk(dir, pred, out = [], depth = 4) {
  if (depth < 0 || !existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, pred, out, depth - 1);
    else if (pred(e.name)) out.push(p);
  }
  return out;
}

export function locateClaude(roots, sessionId) {
  if (!existsSync(roots.claudeProjects)) return { main: null, subagents: [] };
  for (const proj of readdirSync(roots.claudeProjects)) {
    const main = join(roots.claudeProjects, proj, `${sessionId}.jsonl`);
    if (existsSync(main)) {
      const subDir = join(roots.claudeProjects, proj, sessionId, 'subagents');
      const subagents = existsSync(subDir)
        ? readdirSync(subDir)
            .filter((f) => f.endsWith('.jsonl'))
            .map((f) => join(subDir, f))
        : [];
      return { main, subagents };
    }
  }
  return { main: null, subagents: [] };
}

export function locateCodex(roots, threadId) {
  const pred = (n) => n.startsWith('rollout-') && n.endsWith(`${threadId}.jsonl`);
  const hits = [
    ...walk(join(roots.codexHome, 'sessions'), pred),
    ...walk(join(roots.codexHome, 'archived_sessions'), pred, [], 1),
  ];
  return hits.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null;
}

export function locateAntigravity(roots, conversationId) {
  for (const d of roots.antigravity) {
    const f = join(d, 'brain', conversationId, '.system_generated', 'logs', 'transcript.jsonl');
    if (existsSync(f)) return f;
  }
  return null;
}
