// Collect one finished T3 cell: its final message, times, usage and events from
// T3's state and the providers' native logs, written to the cell's results
// directory. Grading is the caller's.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cellState, lastAssistantText, withState } from './t3-cell.mjs';
import { collectThread } from './telemetry/collect.mjs';
import { hashId } from './telemetry/schema.mjs';

/** Phase of the root thread and of its children, by arm. */
export const T3_PHASES = {
  'base-cc': ['solo', 'executor'],
  'skill-t3': ['planner', 'executor'],
  'ref-agy': ['solo', 'executor'],
};

export class NotSettled extends Error {}

/**
 * @returns {{ state: object, finalText: string|null, usage: object[], events: object[], runner: object }}
 * Throws NotSettled when the thread tree is still running, unless `force`.
 */
export function collectT3Cell({ threadId, roots, manifest, outDir, force = false }) {
  const [rootPhase, childPhase] = T3_PHASES[manifest.arm] ?? ['solo', 'executor'];
  const { state, finalText } = withState(roots.t3State, (db) => ({
    state: cellState(db, threadId),
    finalText: lastAssistantText(db, threadId),
  }));
  if (!state.settled && !force)
    throw new NotSettled(`not settled: ${state.problems.join('; ')} (wait for the completion wake-up, or --force)`);
  const { nodes, usage, events } = collectThread({ threadId, roots, rootPhase, childPhase, manifest });
  const dump = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'final.md'), finalText ?? '');
  writeFileSync(join(outDir, 'usage.jsonl'), dump(usage));
  const sorted = [...events].sort((x, y) => Date.parse(x.ts) - Date.parse(y.ts));
  writeFileSync(join(outDir, 'events.jsonl'), dump(sorted));
  const logModels = [...new Set(usage.map((u) => u.model))];
  const t3Models = [...new Set(nodes.map((n) => n.modelFromT3).filter(Boolean))];
  const runner = {
    harness: 't3',
    thread: hashId(threadId),
    exit: state.settled ? 'done' : 'forced',
    problems: state.problems,
    threads: state.threads,
    runs: state.runs,
    children: state.children,
    logs_found: nodes.reduce((s, n) => s + n.sessions.filter((x) => x.found).length, 0),
    logs_expected: nodes.reduce((s, n) => s + n.sessions.length, 0),
    models_in_log: logModels,
    models_in_t3: t3Models,
    // Decision: when the provider log and T3 disagree, usage is attributed to the log's model.
    model_mismatch: t3Models.some((m) => !logModels.includes(m)),
  };
  writeFileSync(join(outDir, 'runner.json'), JSON.stringify(runner, null, 2) + '\n');
  return { state, finalText, usage, events, runner };
}
