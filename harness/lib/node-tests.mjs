import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanEnv, sh } from './util.mjs';

/** Parse the summary of a TAP stream from `node --test --test-reporter=tap`. */
export function parseTapSummary(tap) {
  const num = (name) => {
    const m = new RegExp(`^# ${name} (\\d+)$`, 'm').exec(tap);
    return m ? Number(m[1]) : 0;
  };
  const failures = [...tap.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].replace(/\s+#.*$/, ''));
  return {
    total: num('tests'),
    passed: num('pass'),
    failed: num('fail'),
    skipped: num('skipped'),
    cancelled: num('cancelled'),
    failures,
  };
}

function runNodeTests(args, { cwd, env, timeoutMs }) {
  const r = sh(
    process.execPath,
    ['--test', '--test-reporter=tap', `--test-timeout=${Math.min(timeoutMs, 60000)}`, ...args],
    {
      cwd,
      env: cleanEnv(env),
      timeout: timeoutMs,
      killSignal: 'SIGKILL',
      detached: true, // a process group of its own, so that a timeout can end the test processes too
    },
  );
  if (r.signal)
    try {
      process.kill(-r.pid, 'SIGKILL');
    } catch {
      /* none left */
    }
  const summary = { ...parseTapSummary(r.stdout), exit_code: r.code };
  if (r.signal) summary.error = `killed by ${r.signal} (timeout ${timeoutMs} ms)`;
  else if (summary.total === 0 && r.code !== 0)
    summary.error = (r.stderr || r.stdout).trim().split('\n').slice(-3).join(' | ');
  return summary;
}

/**
 * Did a test run come out green? Every test passed or was skipped, none failed
 * or was cancelled, the runner exited 0 and at least one test passed. A
 * cancelled test (a hung test killed by the timeout, a parent that failed
 * before its subtests ran) is not a pass, whatever the other counts say.
 */
export function testsGreen(t) {
  if (!t || t.error) return false;
  return t.failed === 0 && (t.cancelled ?? 0) === 0 && t.passed > 0 && (t.exit_code == null || t.exit_code === 0);
}

/** One-line summary of a test run for a check's detail. */
export function testsDetail(t) {
  const extra = [
    t.cancelled ? `${t.cancelled} cancelled` : null,
    t.exit_code != null && t.exit_code !== 0 ? `exit ${t.exit_code}` : null,
    t.error ?? null,
  ].filter(Boolean);
  return extra.join('; ');
}

/** Hidden tests: run from a scratch cwd outside the run dir, with RUN_DIR set. */
export function runHiddenTests(hiddenDir, runDir, timeoutMs = 120000) {
  const files = readdirSync(hiddenDir)
    .filter((f) => f.endsWith('.hidden.mjs'))
    .map((f) => join(hiddenDir, f));
  if (files.length === 0) return null;
  const cwd = mkdtempSync(join(tmpdir(), 'pe-hidden-'));
  try {
    return runNodeTests(files, { cwd, env: { RUN_DIR: runDir }, timeoutMs });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

/** The project's own (visible) tests, run inside the run dir as the agent would. */
export function runVisibleTests(runDir, timeoutMs = 120000) {
  return runNodeTests([], { cwd: runDir, env: {}, timeoutMs });
}
