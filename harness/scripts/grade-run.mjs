#!/usr/bin/env node
// Grade one run and print one result record (JSON).
//   node harness/scripts/grade-run.mjs --run-id <id> [--final <file>] [--events <jsonl>] [--usage <jsonl>]
//        [--arm <arm>] [--rep <n>] [--started <iso>] [--ended <iso>] [--out <results.jsonl>] [--archive]
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { archiveRun } from '../lib/archive.mjs';
import { dirname } from 'node:path';
import { gradeRun } from '../lib/grade.mjs';
import { runPaths } from '../lib/paths.mjs';
import { readJsonl, scriptArgs } from '../lib/util.mjs';

const a = scriptArgs(process.argv.slice(2), {
  archive: 'bool',
  compact: 'bool',
  'run-id': 'value',
  final: 'value',
  events: 'value',
  usage: 'value',
  arm: 'value',
  rep: 'value',
  started: 'value',
  ended: 'value',
  out: 'value',
});
if (!a['run-id']) {
  console.error(
    'usage: grade-run.mjs --run-id <id> [--final f] [--events f] [--usage f] [--arm a] [--out results.jsonl] [--archive]',
  );
  process.exit(64);
}
const p = runPaths(a['run-id']);
const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
const record = await gradeRun({
  manifest,
  finalText: a.final ? readFileSync(a.final, 'utf8') : null,
  events: a.events ? readJsonl(a.events) : null,
  usage: a.usage ? readJsonl(a.usage) : null,
  arm: a.arm ?? manifest.arm ?? null,
  rep: a.rep ? Number(a.rep) : 1,
  timing: { started_at: a.started ?? null, ended_at: a.ended ?? null },
});
if (a.out) {
  mkdirSync(dirname(a.out), { recursive: true });
  appendFileSync(a.out, JSON.stringify(record) + '\n');
}
if (a.archive) archiveRun(manifest); // pack and remove the run so later runs cannot read it
console.log(JSON.stringify(record, null, a.compact ? 0 : 2));
