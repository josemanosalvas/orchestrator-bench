// Collect usage and events for a T3 thread and its descendants.
import { pathOptsFor } from './internals.mjs';
import { normaliseNative } from './index.mjs';
import { openState, threadTree } from './t3-state.mjs';

/**
 * @param {{ threadId: string, roots: object, rootPhase?: string, childPhase?: string, manifest?: object }} o
 */
export function collectThread({ threadId, roots, rootPhase = 'solo', childPhase = 'executor', manifest = null }) {
  const db = openState(roots.t3State);
  try {
    const tree = threadTree(db, threadId);
    const { runDir, internals, launchers } = pathOptsFor(manifest);
    const nodes = [];
    const visit = (node, level) => {
      const phase = level === 0 ? rootPhase : childPhase;
      const sessions = node.sessions.map((s) => ({
        ...s,
        ...normaliseNative({ provider: s.provider, nativeId: s.nativeId, roots, phase, runDir, internals, launchers }),
      }));
      nodes.push({
        provider: node.info?.provider ?? node.link?.provider ?? null,
        modelFromT3: node.modelFromT3 ?? node.info?.model ?? null,
        sessions,
      });
      for (const c of node.children) visit(c, level + 1);
    };
    visit(tree, 0);
    const usage = nodes.flatMap((n) => n.sessions.flatMap((s) => s.usage));
    const events = nodes.flatMap((n) => n.sessions.flatMap((s) => s.events ?? []));
    return { nodes, usage, events };
  } finally {
    db.close();
  }
}
