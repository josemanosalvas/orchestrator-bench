// Collect one finished T3 cell: its final message, times, usage and events from
// T3's state and the providers' native logs, written to the cell's results
// directory. Grading is the caller's.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cellState, lastAssistantText, withState } from './t3-cell.mjs';
import { collectThread } from './telemetry/collect.mjs';
import { hashId } from './telemetry/schema.mjs';

/** The cell cannot be collected; `exitCode` is the calling script's. */
export class NotCollected extends Error {
  constructor(message, exitCode) {
    super(message);
    this.exitCode = exitCode;
  }
}

/**
 * @returns {{ state: object, finalText: string|null, usage: object[], events: object[], runner: object }}
 * Throws NotCollected when the thread tree is still running, unless `force`, and when a
 * provider log is missing: without it the run would look free and clean.
 */
export function collectT3Cell({ threadId, roots, manifest, armDef, outDir, force = false }) {
  // An arm that names an executor is a pair. Antigravity's orchestrator names none: its reader tells the phases by model.
  const rootPhase = armDef.executor ? 'planner' : 'solo';
  const { state, finalText } = withState(roots.t3State, (db) => ({
    state: cellState(db, threadId),
    finalText: lastAssistantText(db, threadId),
  }));
  if (!state.settled && !force)
    throw new NotCollected(
      `not settled: ${state.problems.join('; ')} (wait for the completion wake-up, or --force)`,
      2,
    );
  const { nodes, usage, events } = collectThread({ threadId, roots, rootPhase, manifest });
  const sessions = nodes.flatMap((n) => n.sessions);
  const found = sessions.filter((s) => s.found).length;
  if (!found || found < sessions.length)
    throw new NotCollected(
      `provider logs found for ${found} of ${sessions.length} session(s): cost and rules would be incomplete, so nothing is recorded`,
      3,
    );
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
    logs_found: found,
    logs_expected: sessions.length,
    models_in_log: logModels,
    models_in_t3: t3Models,
    // Decision: when the provider log and T3 disagree, usage is attributed to the log's model.
    model_mismatch: t3Models.some((m) => !logModels.includes(m)),
  };
  writeFileSync(join(outDir, 'runner.json'), JSON.stringify(runner, null, 2) + '\n');
  return { state, finalText, usage, events, runner };
}
