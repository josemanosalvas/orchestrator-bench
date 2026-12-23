#!/usr/bin/env node
// Create a fresh run directory for one cell and print its paths as JSON.
//   node harness/scripts/setup-run.mjs --fixture <id> --run-id <id> [--arm <arm>] [--arms-file <arms.json>] [--force]
import { setupRun } from '../lib/setup.mjs';
import { loadArms, composeMessage } from '../lib/arms.mjs';
import { loadFixture } from '../lib/fixtures.mjs';
import { parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { force: 'bool' });
if (!a.fixture || !a['run-id']) {
  console.error('usage: setup-run.mjs --fixture <id> --run-id <id> [--arm <arm>] [--arms-file <arms.json>] [--force]');
  process.exit(64);
}
const m = await setupRun({ fixtureId: a.fixture, runId: a['run-id'], arm: a.arm ?? null, force: !!a.force });
const arm = a.arm
  ? loadArms(undefined, a['arms-file'] ? { armsFile: a['arms-file'] } : undefined).arms.find((x) => x.id === a.arm)
  : null;
if (a.arm && !arm) throw new Error(`unknown arm ${a.arm}`);
const message = composeMessage({ arm, prompt: loadFixture(a.fixture).prompt, runDir: m.runDir });
console.log(
  JSON.stringify(
    {
      runId: m.runId,
      runDir: m.runDir,
      pathPrepend: m.pathPrepend,
      baseCommit: m.baseCommit,
      manifest: m.manifestPath ?? undefined,
      message,
    },
    null,
    2,
  ),
);
