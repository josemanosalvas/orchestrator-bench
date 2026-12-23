import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PATH_LINE,
  TASK_PREAMBLE,
  convertTask,
  convertTaskToml,
  dockerfileWithPath,
  goldPatchFromSolve,
  imageTag,
  memoryMb,
  taskInstruction,
} from '../rebench.mjs';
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
const SOLVE = `#!/bin/bash\nset -euo pipefail\ncd /testbed\n\ncat > /tmp/solution_patch.diff << '__SOLUTION__'\n${PATCH}\n\n__SOLUTION__\n\ngit apply --verbose /tmp/solution_patch.diff\n`;

function harborTask(root, id) {
  const dir = join(root, id);
  mkdirSync(join(dir, 'environment'), { recursive: true });
  mkdirSync(join(dir, 'solution'), { recursive: true });
  mkdirSync(join(dir, 'tests'), { recursive: true });
  writeFileSync(join(dir, 'task.toml'), HARBOR_TOML);
  writeFileSync(
    join(dir, 'instruction.md'),
    '\r\nChange x so the widget counts from two.\r\nIt counts from one.\r\n\r\n',
  );
  writeFileSync(join(dir, 'environment', 'Dockerfile'), 'FROM example/base:latest\nRUN mkdir -p /logs\n\n');
  writeFileSync(join(dir, 'environment', 'extra.txt'), 'kept\n');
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
  assert.match(
    toml,
    /^\[environment\]\ndocker_image = "orchbench-reb\/acme__widget-12:local"\ncpus = 2\nmemory_mb = 16384\n/,
  );
  assert.match(toml, /\[agent\]\ntimeout_sec = 6000\n/);
  assert.match(toml, /\[verifier\]\ntimeout_sec = 3000\n/);
});

test('taskInstruction: the preamble, a blank line, then the issue trimmed with LF line endings', () => {
  const out = taskInstruction('\n  Fix the parser.\r\nIt fails on tabs.\r\n\r\n');
  assert.equal(out, `${TASK_PREAMBLE}\n\nFix the parser.\nIt fails on tabs.\n`);
  assert.equal(
    TASK_PREAMBLE,
    'A code repository is available in the `/testbed` directory. Your task is to make the changes necessary to resolve the following issue:',
  );
  assert.equal(
    taskPrompt(out).split('\n')[0],
    'A code repository is available in the project directory. Your task is to make the changes necessary to resolve the following issue:',
  );
  assert.throws(
    () => taskInstruction('A code repository is available in the `/app` directory. Fix it.\n'),
    /already has/,
  );
});

test('dockerfileWithPath: the Harbor Dockerfile with the testbed environment first on PATH at the end', () => {
  assert.equal(PATH_LINE, 'ENV PATH=/opt/conda/envs/testbed/bin:$PATH');
  assert.equal(dockerfileWithPath('FROM a\nRUN b\n\n'), `FROM a\nRUN b\n${PATH_LINE}\n`);
  assert.equal(dockerfileWithPath('FROM a'), `FROM a\n${PATH_LINE}\n`);
});

test('goldPatchFromSolve: returns the here-document without its trailing blank line, and refuses a solve.sh without one', () => {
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
    const run = (cmd, args) => {
      calls.push([cmd, ...args]);
      return { code: 0, stdout: '', stderr: '' };
    };
    const t = convertTask({ src, out, id: 'instance_acme__widget-12', build: true, run });
    assert.equal(t.id, 'instance_acme__widget-12');
    assert.equal(t.image, imageTag('acme__widget-12'));
    assert.deepEqual(calls, [
      [
        'docker',
        'build',
        '-q',
        '-t',
        'orchbench-reb/acme__widget-12:local',
        join(out, 'instance_acme__widget-12', 'environment'),
      ],
    ]);
    assert.equal(
      readFileSync(join(t.dir, 'environment', 'Dockerfile'), 'utf8'),
      `FROM example/base:latest\nRUN mkdir -p /logs\n${PATH_LINE}\n`,
    );
    assert.equal(readFileSync(join(t.dir, 'environment', 'extra.txt'), 'utf8'), 'kept\n');
    assert.equal(
      readFileSync(join(src, 'acme__widget-12', 'environment', 'Dockerfile'), 'utf8'),
      'FROM example/base:latest\nRUN mkdir -p /logs\n\n',
    );

    const task = loadTask('instance_acme__widget-12', { root: out });
    assert.equal(task.source, 'swe-rebench', 'task.harbor.toml marks a converted task');
    assert.equal(task.image, 'orchbench-reb/acme__widget-12:local');
    assert.equal(task.cpus, 2);
    assert.equal(task.memoryMb, 16384);
    assert.equal(task.agentTimeoutSec, 6000);
    assert.equal(task.verifierTimeoutSec, 3000);
    assert.equal(readFileSync(task.goldPatchFile, 'utf8'), `${PATCH}\n`);
    assert.equal(
      readFileSync(join(task.testsDir, 'test.sh'), 'utf8'),
      readFileSync(join(src, 'acme__widget-12', 'tests', 'test.sh'), 'utf8'),
    );
    assert.equal(readFileSync(join(t.dir, 'task.harbor.toml'), 'utf8'), HARBOR_TOML);
    assert.equal(
      readFileSync(join(t.dir, 'instruction.harbor.md'), 'utf8'),
      '\r\nChange x so the widget counts from two.\r\nIt counts from one.\r\n\r\n',
    );
    assert.equal(
      task.instruction,
      `${TASK_PREAMBLE}\n\nChange x so the widget counts from two.\nIt counts from one.\n`,
    );

    const failing = () => ({ code: 1, stdout: '', stderr: 'pull access denied' });
    assert.throws(
      () => convertTask({ src, out, id: 'acme__widget-12', build: true, run: failing }),
      /docker build .*pull access denied/,
    );
    assert.throws(() => convertTask({ src, out, id: 'instance_acme__missing-1' }), /no task\.toml/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('swe-rebench set: the 44 tasks of the records, and the post-hoc subsets within them', () => {
  const set = loadSet('swe-rebench');
  const records = fileURLToPath(new URL('../../../records/swe-rebench/results.jsonl', import.meta.url));
  const inRecords = new Set(
    readFileSync(records, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l).task),
  );
  assert.equal(set.tasks.length, 44);
  assert.deepEqual([...set.tasks].sort(), [...inRecords].sort());
  for (const [name, n] of [
    ['swe-rebench-hard17', 17],
    ['swe-rebench-varying14', 14],
  ]) {
    const { tasks } = loadSet(name);
    assert.equal(new Set(tasks).size, n, name);
    for (const id of tasks) assert.ok(set.tasks.includes(id), id);
  }
});
