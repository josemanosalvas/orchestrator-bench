#!/usr/bin/env node
// Coverage proof: for a T3 thread, find its child threads and their provider
// sessions, and print which counters each source provides. Numbers only: no
// ids, paths or content are printed.
//   node harness/scripts/coverage.mjs --t3-thread <thread id> [--json]
import { collectThread, coverageRow } from '../lib/telemetry/collect.mjs';
import { defaultRoots } from '../lib/telemetry/locate.mjs';
import { parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { json: 'bool' });
if (!a['t3-thread']) {
  console.error('usage: coverage.mjs --t3-thread <id> [--json]');
  process.exit(64);
}
const { nodes } = collectThread({
  threadId: a['t3-thread'],
  roots: defaultRoots(),
  rootPhase: 'solo',
  childPhase: 'solo',
});

// Group children by the delegate_task command that started them (anonymised as A, B, ...).
const cmdLabel = new Map();
const rows = nodes.map((n) => {
  const row = coverageRow(n);
  if (n.command && !cmdLabel.has(n.command)) cmdLabel.set(n.command, String.fromCharCode(65 + cmdLabel.size));
  return { ...row, batch: n.level === 0 ? '-' : (cmdLabel.get(n.command) ?? '?') };
});
if (a.json) {
  console.log(JSON.stringify(rows, null, 2));
  process.exit(0);
}

const yn = (v) => (v === true ? 'yes' : v === false ? 'no' : v === 'partial' ? 'part' : '-');
const head = [
  'node',
  'batch',
  'provider',
  'status',
  'logs',
  'calls',
  'models (log)',
  'model (T3)',
  'uncached_in',
  'cache_read',
  'cache_write',
  'output',
  'reasoning',
  'tool calls',
  'handoff',
  'handback',
  'final',
  'edits',
];
const lines = [head.join(' | '), head.map(() => '---').join(' | ')];
for (const r of rows) {
  const c = r.counters;
  lines.push(
    [
      r.level === 0 ? 'root' : `${'  '.repeat(r.level - 1)}child ${r.index}`,
      r.batch,
      r.provider,
      r.status ?? '-',
      `${r.log_found}/${r.native_sessions}`,
      r.model_calls,
      r.models_in_log.join(', ') || '-',
      r.model_in_t3 ?? '-',
      `${yn(c.uncached_input)} ${r.totals.uncached_input ?? ''}`.trim(),
      `${yn(c.cache_read)} ${r.totals.cache_read ?? ''}`.trim(),
      `${yn(c.cache_write)} ${r.totals.cache_write ?? ''}`.trim(),
      `${yn(c.output)} ${r.totals.output ?? ''}`.trim(),
      `${yn(c.reasoning_output)} ${r.totals.reasoning_output ?? ''}`.trim(),
      r.event_kinds.tool_call,
      r.event_kinds.handoff,
      r.event_kinds.handback,
      r.event_kinds.final,
      r.edit_events,
    ].join(' | '),
  );
}
console.log(lines.join('\n'));
