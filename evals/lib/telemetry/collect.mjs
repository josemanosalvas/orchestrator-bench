// Collect usage and events for a T3 thread and its descendants.
import { join } from 'node:path';
import { EVALS_ROOT, runPaths } from '../paths.mjs';
import { normaliseNative } from './index.mjs';
import { openState, threadTree } from './t3-state.mjs';
import { availability } from './schema.mjs';

export function internalsFor(manifest) {
  if (!manifest) return [];
  const p = runPaths(manifest.runId);
  return [EVALS_ROOT, p.toolDir, join(p.home, 'runs'), join(p.home, 'manifests'), join(p.home, 'results'), join(p.home, 'tools'), join(p.home, 'archive')];
}

/**
 * @param {{ threadId: string, roots: object, rootPhase?: string, childPhase?: string, manifest?: object, depth?: number }} o
 */
export function collectThread({ threadId, roots, rootPhase = 'solo', childPhase = 'executor', manifest = null, depth = 3 }) {
  const db = openState(roots.t3State);
  try {
    const tree = threadTree(db, threadId, depth);
    const runDir = manifest?.runDir ?? null;
    const internals = internalsFor(manifest);
    const nodes = [];
    const visit = (node, level, index) => {
      const phase = level === 0 ? rootPhase : childPhase;
      const sessions = node.sessions.map((s) => ({ ...s, ...normaliseNative({ provider: s.provider, nativeId: s.nativeId, roots, phase, runDir, internals }) }));
      nodes.push({ level, index, threadId: node.threadId, provider: node.info?.provider ?? node.link?.provider ?? null, status: node.link?.status ?? null, command: node.link?.command ?? null, modelFromT3: node.modelFromT3 ?? node.info?.model ?? null, sessions });
      node.children.forEach((c, i) => visit(c, level + 1, i + 1));
    };
    visit(tree, 0, 0);
    const usage = nodes.flatMap((n) => n.sessions.flatMap((s) => s.usage));
    const events = nodes.flatMap((n) => n.sessions.flatMap((s) => s.events ?? []));
    return { nodes, usage, events };
  } finally {
    db.close();
  }
}

export function coverageRow(node) {
  const usage = node.sessions.flatMap((s) => s.usage);
  const events = node.sessions.flatMap((s) => s.events ?? []);
  const models = [...new Set(usage.map((u) => u.model))];
  const phases = [...new Set(usage.map((u) => u.phase))];
  return {
    level: node.level,
    index: node.index,
    provider: node.provider,
    status: node.status,
    native_sessions: node.sessions.length,
    log_found: node.sessions.filter((s) => s.found).length,
    log_files: node.sessions.reduce((a, s) => a + s.files, 0),
    model_calls: usage.length,
    models_in_log: models,
    model_in_t3: node.modelFromT3,
    phases_in_log: phases,
    counters: availability(usage),
    events: events.length,
    event_kinds: Object.fromEntries(['tool_call', 'handoff', 'handback', 'final'].map((k) => [k, events.filter((e) => e.kind === k).length])),
    edit_events: events.filter((e) => e.class === 'edit').length,
    totals: Object.fromEntries(['uncached_input', 'cache_read', 'cache_write', 'output', 'reasoning_output'].map((c) => {
      const v = usage.map((u) => u[c]).filter((x) => x != null);
      return [c, v.length ? v.reduce((a, b) => a + b, 0) : null];
    })),
  };
}
