#!/usr/bin/env node
// Create a fresh run directory for one cell and print its paths as JSON.
//   node harness/scripts/setup-run.mjs --fixture <id> --run-id <id> [--arm <arm>] [--arms-file <arms.json>] [--force]
import { setupRun } from '../lib/setup.mjs';
import { loadArms, composeMessage } from '../lib/arms.mjs';
import { loadFixture } from '../lib/fixtures.mjs';
import { runPaths } from '../lib/paths.mjs';
import { scriptArgs } from '../lib/util.mjs';

const a = scriptArgs(process.argv.slice(2), {
  force: 'bool',
  fixture: 'value',
  'run-id': 'value',
  arm: 'value',
  'arms-file': 'value',
});
if (!a.fixture || !a['run-id']) {
  console.error('usage: setup-run.mjs --fixture <id> --run-id <id> [--arm <arm>] [--arms-file <arms.json>] [--force]');
  process.exit(64);
}
const arm = a.arm
  ? loadArms(undefined, a['arms-file'] ? { armsFile: a['arms-file'] } : undefined).arms.find((x) => x.id === a.arm)
  : null;
if (a.arm && !arm) throw new Error(`unknown arm ${a.arm}`);
const m = await setupRun({ fixtureId: a.fixture, runId: a['run-id'], arm: a.arm ?? null, force: !!a.force });
const message = composeMessage({ arm, prompt: loadFixture(a.fixture).prompt, runDir: m.runDir });
console.log(
  JSON.stringify(
    {
      runId: m.runId,
      runDir: m.runDir,
      manifest: runPaths(m.runId).manifest,
      pathPrepend: m.pathPrepend,
      baseCommit: m.baseCommit,
      message,
    },
    null,
    2,
  ),
);
