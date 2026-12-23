#!/usr/bin/env node
// Turn provider-native logs into usage@1 and event@1 JSONL.
//
// From files:
//   node harness/scripts/normalise.mjs --source claude-code|codex|antigravity|pi --file <log> [--file <log>...]
//        [--pi-session <pi session jsonl>]   (Pi: --file is the extension telemetry)
//        [--phase planner|executor|solo] [--run-id <id>] --usage-out <f> [--events-out <f>]
// From a T3 thread (walks child threads through statev2.sqlite):
//   node harness/scripts/normalise.mjs --t3-thread <thread id> [--root-phase solo|planner] [--child-phase executor]
//        [--run-id <id>] --usage-out <f> [--events-out <f>]
import { readFileSync, writeFileSync } from 'node:fs';
import { normaliseAntigravity, normaliseClaudeCode, normaliseCodex, normalisePi } from '../lib/telemetry/index.mjs';
import { defaultRoots } from '../lib/telemetry/locate.mjs';
import { pathOptsFor } from '../lib/telemetry/internals.mjs';
import { normalisePiSession } from '../lib/telemetry/pi.mjs';
import { runPaths } from '../lib/paths.mjs';
import { parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { file: 'list' });
const manifest = a['run-id'] ? JSON.parse(readFileSync(runPaths(a['run-id']).manifest, 'utf8')) : null;
// node:sqlite is only loaded for the T3 join (it prints an experimental warning).
const opts = { phase: a.phase ?? 'solo', ...pathOptsFor(manifest) };
let usage = [],
  events = [];

if (a['t3-thread']) {
  const { collectThread } = await import('../lib/telemetry/collect.mjs');
  const r = collectThread({
    threadId: a['t3-thread'],
    roots: defaultRoots(),
    rootPhase: a['root-phase'] ?? 'solo',
    childPhase: a['child-phase'] ?? 'executor',
    manifest,
  });
  usage = r.usage;
  events = r.events;
} else if (a.source && a.file) {
  const fn = {
    'claude-code': normaliseClaudeCode,
    codex: normaliseCodex,
    antigravity: normaliseAntigravity,
    pi: normalisePi,
  }[a.source];
  if (!fn) throw new Error(`unknown source ${a.source}`);
  // Pi: --file is the extension telemetry; --pi-session adds the session file (events, 1 h cache writes).
  const piSession = a.source === 'pi' && a['pi-session'] ? readFileSync(a['pi-session'], 'utf8') : null;
  for (const f of a.file) {
    const r = fn(readFileSync(f, 'utf8'), { ...opts, sessionText: piSession });
    usage.push(...r.usage);
    if (r.events) events.push(...r.events);
  }
  if (piSession) events.push(...normalisePiSession(piSession, opts).events);
} else {
  console.error(
    'usage: normalise.mjs (--source <s> --file <f>... | --t3-thread <id>) --usage-out <f> [--events-out <f>]',
  );
  process.exit(64);
}
const dump = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
if (a['usage-out']) writeFileSync(a['usage-out'], dump(usage));
if (a['events-out']) writeFileSync(a['events-out'], dump(events.sort((x, y) => Date.parse(x.ts) - Date.parse(y.ts))));
console.log(JSON.stringify({ usage: usage.length, events: events.length }));
