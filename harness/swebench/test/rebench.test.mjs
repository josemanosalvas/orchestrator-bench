import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCATION_SENTENCE, convertTask, convertTaskToml, goldPatchFromSolve, imageTag, instructionWithLocation, memoryMb } from '../rebench.mjs';
import { loadSet, loadTask, taskPrompt } from '../tasks.mjs';

// A synthetic task in the shape of a Harbor export of swe-rebench-leaderboard.
const HARBOR_TOML = [
  '[task]',
  'name = "swe-rebench/acme__widget-12"',
  '',
  '[verifier]',
  'timeout_sec = 3000',
  '',
  '[agent]',
  'timeout_sec = 6000',
  '',
  '[environment]',
  'build_timeout_sec = 1800.0',
  'cpus = 2',
  "memory = '16G'",
  "storage = '16G'",
  '',
].join('\n');
const PATCH = 'diff --git a/w.py b/w.py\n--- a/w.py\n+++ b/w.py\n@@ -1 +1 @@\n-x = 1\n+x = 2';
const SOLVE = `#!/bin/bash\nset -euo pipefail\ncd /testbed\n\ncat > /tmp/solution_patch.diff << '__SOLUTION__'\n${PATCH}\n__SOLUTION__\n\ngit apply --verbose /tmp/solution_patch.diff\n`;

function harborTask(root, id) {
  const dir = join(root, id);
  mkdirSync(join(dir, 'environment'), { recursive: true });
  mkdirSync(join(dir, 'solution'), { recursive: true });
  mkdirSync(join(dir, 'tests'), { recursive: true });
  writeFileSync(join(dir, 'task.toml'), HARBOR_TOML);
  writeFileSync(join(dir, 'instruction.md'), 'Change x so the widget counts from two.\n');
  writeFileSync(join(dir, 'environment', 'Dockerfile'), 'FROM example/base:latest\nRUN mkdir -p /logs\n');
  writeFileSync(join(dir, 'solution', 'solve.sh'), SOLVE);
  writeFileSync(join(dir, 'tests', 'test.sh'), '#!/bin/bash\necho 1 > /logs/verifier/reward.txt\n');
  return dir;
}

test('memoryMb: reads Harbor memory values', () => {
  assert.equal(memoryMb("'8G'"), 8192);
  assert.equal(memoryMb('16G'), 16384);
  assert.equal(memoryMb('512M'), 512);
  assert.equal(memoryMb('4096'), 4096);
  assert.throws(() => memoryMb('lots'), /cannot read/);
});

test('convertTaskToml: names the image and carries the limits the runner reads', () => {
  const toml = convertTaskToml(HARBOR_TOML, 'orchbench-reb/acme__widget-12:local');
  assert.match(toml, /^\[environment\]\ndocker_image = "orchbench-reb\/acme__widget-12:local"\ncpus = 2\nmemory_mb = 16384\n/);
  assert.match(toml, /\[agent\]\ntimeout_sec = 6000\n/);
  assert.match(toml, /\[verifier\]\ntimeout_sec = 3000\n/);
});

test('instructionWithLocation: puts the location sentence first when the text has none, and keeps a text that has one', () => {
  const bare = 'Fix the parser.\n';
  const out = instructionWithLocation(bare);
  assert.equal(out, `${LOCATION_SENTENCE}\n\n${bare}`);
  assert.match(taskPrompt(out), /^A code repository is available in the project directory\.\n\nFix the parser\./);
  const has = 'A code repository is available in the `/app` directory. Fix it.\n';
  assert.equal(instructionWithLocation(has), has);
  assert.throws(() => instructionWithLocation(`${has}${has}`), /2 times/);
});

test('goldPatchFromSolve: returns the here-document and refuses a solve.sh without one', () => {
  assert.equal(goldPatchFromSolve(SOLVE), `${PATCH}\n`);
  assert.throws(() => goldPatchFromSolve('#!/bin/bash\ngit apply fix.diff\n'), /__SOLUTION__/);
});

test('convertTask: writes a task tasks.mjs loads, and builds the environment when asked', () => {
  const root = mkdtempSync(join(tmpdir(), 'rebench-'));
  try {
    const src = join(root, 'export');
    const out = join(root, 'tasks');
    harborTask(src, 'acme__widget-12');
    const calls = [];
    const run = (cmd, args) => { calls.push([cmd, ...args]); return { code: 0, stdout: '', stderr: '' }; };
    const t = convertTask({ src, out, id: 'instance_acme__widget-12', build: true, run });
    assert.equal(t.id, 'instance_acme__widget-12');
    assert.equal(t.image, imageTag('acme__widget-12'));
    assert.deepEqual(calls, [['docker', 'build', '-q', '-t', 'orchbench-reb/acme__widget-12:local', join(src, 'acme__widget-12', 'environment')]]);

    const task = loadTask('instance_acme__widget-12', { root: out });
    assert.equal(task.image, 'orchbench-reb/acme__widget-12:local');
    assert.equal(task.cpus, 2);
    assert.equal(task.memoryMb, 16384);
    assert.equal(task.agentTimeoutSec, 6000);
    assert.equal(task.verifierTimeoutSec, 3000);
    assert.equal(readFileSync(task.goldPatchFile, 'utf8'), `${PATCH}\n`);
    assert.equal(readFileSync(join(task.testsDir, 'test.sh'), 'utf8'), readFileSync(join(src, 'acme__widget-12', 'tests', 'test.sh'), 'utf8'));
    assert.equal(readFileSync(join(t.dir, 'task.harbor.toml'), 'utf8'), HARBOR_TOML);
    assert.equal(readFileSync(join(t.dir, 'instruction.harbor.md'), 'utf8'), 'Change x so the widget counts from two.\n');
    assert.match(taskPrompt(task.instruction), /^A code repository is available in the project directory\.\n\nChange x so the widget counts from two\./);

    const failing = () => ({ code: 1, stdout: '', stderr: 'pull access denied' });
    assert.throws(() => convertTask({ src, out, id: 'acme__widget-12', build: true, run: failing }), /docker build .*pull access denied/);
    assert.throws(() => convertTask({ src, out, id: 'instance_acme__missing-1' }), /no task\.toml/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('swe-rebench set: the 44 tasks of the records, and the hard-17 subset within them', () => {
  const set = loadSet('swe-rebench');
  const records = fileURLToPath(new URL('../../../records/swe-rebench/results.jsonl', import.meta.url));
  const inRecords = new Set(readFileSync(records, 'utf8').trim().split('\n').map((l) => JSON.parse(l).task));
  assert.equal(set.tasks.length, 44);
  assert.deepEqual([...set.tasks].sort(), [...inRecords].sort());
  for (const id of loadSet('swe-rebench-hard17').tasks) assert.ok(set.tasks.includes(id), id);
});
