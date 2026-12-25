// Grade a patch the way SWE-bench Pro V2 does under its locked protocol
// (v2/tooling/patch_replay.py): apply it to a fresh container of the task image
// with the same fallbacks, then run the task's unchanged verifier
// (tests/test.sh), which writes 1 or 0 to /logs/verifier/reward.txt.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sh } from '../lib/util.mjs';
import { takeBack } from './workspace.mjs';

const APPLY = [
  'cd /app 2>/dev/null || cd /testbed',
  'if [ -s /replay/model.patch ]; then',
  '  (git apply --verbose /replay/model.patch || git apply --3way /replay/model.patch || patch --fuzz=3 -p1 -i /replay/model.patch) > /logs/apply.log 2>&1',
  '  echo $? > /logs/apply_rc',
  'else echo empty > /logs/apply_rc; fi',
  'bash /tests/test.sh > /logs/verifier/test-stdout.txt 2>&1',
  'rc=$?',
  'chown -R "$OWNER" /logs /tests',
  'exit $rc',
].join('\n');

/**
 * Per-test counts from the verifier's output.json
 * ({"tests": [{"name", "status": "PASSED|FAILED|SKIPPED|ERROR"}]}); null when absent or unreadable.
 */
export function testSummary(logsDir) {
  const file = join(logsDir, 'verifier', 'output.json');
  if (!existsSync(file)) return null;
  let tests;
  try {
    tests = JSON.parse(readFileSync(file, 'utf8')).tests;
  } catch {
    return null;
  }
  if (!Array.isArray(tests)) return null;
  const count = (s) => tests.filter((t) => String(t?.status).toUpperCase() === s).length;
  return {
    total: tests.length,
    passed: count('PASSED'),
    failed: count('FAILED'),
    skipped: count('SKIPPED'),
    error: count('ERROR'),
  };
}

/**
 * True when a replay is not a grade: no reward was written. Every task's
 * verifier writes reward 0 before anything else, so without one it never ran
 * (Docker could not start the container, say) and the patch was neither
 * accepted nor rejected. One that ran and then broke or timed out is a grade.
 */
export const graderDidNotRun = (replay) => replay.reward == null;

/**
 * Whether `timeout --kill-after <limitSec>` ended the command whose `sh` result is `r`: it exits 124, or dies of
 * the KILL it sends. Before the limit, the same statuses are the command's own.
 */
export const hitTimeout = (r, durationMs, limitSec) =>
  durationMs >= limitSec * 1000 && (r.code === 124 || r.code === 137 || r.signal === 'SIGKILL');

/**
 * @param {object} p
 * @param {object} p.task      from loadTask
 * @param {Buffer|string} p.patch     the model patch, a Buffer or text ('' grades the unchanged repository)
 * @param {string} p.outDir    where model.patch and the verifier's logs are kept
 * @returns {{ resolved: boolean, reward: number|null, apply: string|null, verifier_exit: number|null, duration_ms: number, timed_out: boolean, tests: object|null, infra_failure: boolean }}
 *   `infra_failure` is graderDidNotRun(): the result is not a grade. It is not a field of a
 *   record's `replay` block (the record builders pick the fields they publish).
 */
export function replayPatch({ task, patch, outDir, name = null }) {
  const replay = join(outDir, 'replay');
  const logs = join(outDir, 'verifier');
  rmSync(replay, { recursive: true, force: true });
  rmSync(logs, { recursive: true, force: true });
  mkdirSync(replay, { recursive: true });
  mkdirSync(join(logs, 'verifier'), { recursive: true });
  writeFileSync(join(replay, 'model.patch'), patch);
  // A writable copy of the verifier files, as Harbor uploads them.
  cpSync(task.testsDir, join(replay, 'tests'), { recursive: true });

  const ctr = name ?? `pe-grade-${process.pid}-${Date.now()}`;
  const started = Date.now();
  const r = sh('timeout', [
    '--kill-after=30',
    String(task.verifierTimeoutSec),
    'docker',
    'run',
    '--rm',
    '--name',
    ctr,
    '--cpus',
    String(task.cpus),
    '--memory',
    `${task.memoryMb}m`,
    '-e',
    `OWNER=${process.getuid()}:${process.getgid()}`,
    '-v',
    `${join(replay, 'tests')}:/tests`,
    '-v',
    `${join(replay, 'model.patch')}:/replay/model.patch:ro`,
    '-v',
    `${logs}:/logs`,
    '--entrypoint',
    '/bin/bash',
    task.image,
    '-c',
    APPLY,
  ]);
  const duration = Date.now() - started;
  const timedOut = hitTimeout(r, duration, task.verifierTimeoutSec);
  if (timedOut) {
    sh('docker', ['rm', '-f', ctr]);
    // The container's script did not reach its own chown.
    takeBack(outDir, task.image);
  }
  const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : null);
  const rewardText = read(join(logs, 'verifier', 'reward.txt'));
  const reward = rewardText == null ? null : Number(rewardText);
  rmSync(join(replay, 'tests'), { recursive: true, force: true });
  const result = {
    resolved: reward === 1,
    reward,
    apply: read(join(logs, 'apply_rc')),
    verifier_exit: r.code,
    duration_ms: duration,
    timed_out: timedOut,
    tests: testSummary(logs),
  };
  return { ...result, infra_failure: graderDidNotRun(result) };
}
