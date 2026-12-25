#!/usr/bin/env node
// End-to-end check with a hand-made solution: setup -> apply -> grade.
//   node harness/scripts/simulate.mjs --fixture <id> --solution <perfect|wrong|...> [--run-id <id>] [--keep] [--summary]
import { join } from 'node:path';
import { setupRun } from '../lib/setup.mjs';
import { applySolution } from '../lib/simulate.mjs';
import { gradeRun } from '../lib/grade.mjs';
import { loadFixture } from '../lib/fixtures.mjs';
import { runPaths } from '../lib/paths.mjs';
import { scriptArgs } from '../lib/util.mjs';
import { rmSync } from 'node:fs';

const a = scriptArgs(process.argv.slice(2), {
  keep: 'bool',
  summary: 'bool',
  fixture: 'value',
  solution: 'value',
  'run-id': 'value',
});
if (!a.fixture || !a.solution) {
  console.error('usage: simulate.mjs --fixture <id> --solution <name> [--run-id <id>] [--keep] [--summary]');
  process.exit(64);
}
const fx = loadFixture(a.fixture);
const runId = a['run-id'] ?? `sim-${fx.id}-${a.solution}`;
const manifest = await setupRun({ fixtureId: fx.id, runId, force: true });
const p = runPaths(runId);
const started = new Date().toISOString();
const { events, finalText, shape } = await applySolution({
  manifest,
  solutionDir: join(fx.solutionsDir, a.solution),
  outDir: p.outDir,
});
const record = await gradeRun({
  manifest,
  finalText,
  events,
  usage: null,
  arm: shape === 'two-model' ? 'skill-t3' : 'base-cc',
  timing: { started_at: started, ended_at: new Date().toISOString() },
});
if (!a.keep) {
  rmSync(p.runDir, { recursive: true, force: true });
  rmSync(p.toolDir, { recursive: true, force: true });
}
if (a.summary) {
  console.log(`${fx.id} / ${a.solution}: ${record.pass ? 'PASS' : 'FAIL'}`);
  for (const k of record.primary)
    console.log(`  ${record.checks[k]?.pass ? 'ok  ' : 'FAIL'} ${k}: ${record.checks[k]?.detail ?? ''}`);
} else {
  console.log(JSON.stringify(record, null, 2));
}
