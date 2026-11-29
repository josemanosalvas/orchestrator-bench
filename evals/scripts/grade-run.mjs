#!/usr/bin/env node
// Grade one run and print one result record (JSON).
//   node scripts/grade-run.mjs --run-id <id> [--final <file>] [--events <jsonl>] [--usage <jsonl>]
//        [--arm <arm>] [--rep <n>] [--started <iso>] [--ended <iso>] [--out <results.jsonl>] [--archive]
import { appendFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { gradeRun, readOptionalJsonl, readOptionalText } from '../lib/grade.mjs';
import { runPaths } from '../lib/paths.mjs';
import { parseArgs, sh } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { archive: 'bool', compact: 'bool' });
if (!a['run-id']) {
  console.error('usage: grade-run.mjs --run-id <id> [--final f] [--events f] [--usage f] [--arm a] [--out results.jsonl] [--archive]');
  process.exit(64);
}
const p = runPaths(a['run-id']);
const manifest = JSON.parse(readFileSync(p.manifest, 'utf8'));
const record = await gradeRun({
  manifest,
  finalText: readOptionalText(a.final),
  events: readOptionalJsonl(a.events),
  usage: readOptionalJsonl(a.usage),
  arm: a.arm ?? manifest.arm ?? null,
  rep: a.rep ? Number(a.rep) : 1,
  timing: { started_at: a.started ?? null, ended_at: a.ended ?? null },
});
if (a.out) {
  mkdirSync(dirname(a.out), { recursive: true });
  appendFileSync(a.out, JSON.stringify(record) + '\n');
}
if (a.archive) {
  // Pack and remove the run so later runs cannot read it.
  mkdirSync(dirname(p.archive), { recursive: true });
  const parts = [`runs/${p.key}`, `manifests/${a['run-id']}.json`];
  if (manifest.toolDir) parts.push(`tools/${p.key}`);
  const r = sh('tar', ['czf', p.archive, '-C', p.home, ...parts]);
  if (r.code !== 0) throw new Error(`archive failed: ${r.stderr}`);
  rmSync(p.runDir, { recursive: true, force: true });
  rmSync(p.toolDir, { recursive: true, force: true });
}
console.log(JSON.stringify(record, null, a.compact ? 0 : 2));
