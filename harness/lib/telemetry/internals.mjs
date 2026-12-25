// Absolute prefixes a run must not look at: the benchmark repository (harness, tasks, records), its tool dir and the run-state directories.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { loadFixture } from '../fixtures.mjs';
import { ARTIFACTS_ENV, BENCH_ROOT, runPaths } from '../paths.mjs';

// Container storage, for tasks run in containers: it holds the other runs' containers and,
// while grading runs, the hidden tests. Rootless podman keeps it in the home.
const CONTAINER_STORES = [join(homedir(), '.local/share/containers'), '/var/lib/containers', '/var/lib/docker'];

export function internalsFor(manifest) {
  if (!manifest) return [];
  const p = runPaths(manifest.runId);
  // `manifest.internals`: extra prefixes a task source adds (a benchmark checkout holding reference solutions).
  // `sbp-gate` holds the reference patches that `sbp.mjs gate` replays.
  return [
    BENCH_ROOT,
    p.toolDir,
    ...[
      'runs',
      'manifests',
      'results',
      'results.jsonl',
      'tools',
      'archive',
      'pi-agent',
      'pi-agent-runs',
      'sbp-gate',
    ].map((d) => join(p.home, d)),
    // The private archive of earlier runs, when this machine has one.
    ...(process.env[ARTIFACTS_ENV] ? [process.env[ARTIFACTS_ENV]] : []),
    ...(manifest.internals ?? []),
    ...(manifest.source ? CONTAINER_STORES : []),
  ];
}

/**
 * Files inside the tool dir that a run may read like any installed dependency
 * (fixture.json `toolLaunchers`, relative to the tool dir): the launcher that
 * `node_modules/.bin` points to. Reading one is counted, not flagged.
 */
export function launchersFor(manifest) {
  if (!manifest) return [];
  // A task from another source names its launchers (absolute) in the manifest.
  if (manifest.source) return manifest.launchers ?? [];
  const rel = loadFixture(manifest.fixture).toolLaunchers ?? [];
  return rel.map((f) => join(runPaths(manifest.runId).toolDir, f));
}

/** `runDir`, `internals` and `launchers` for the path classifier of one run. */
export function pathOptsFor(manifest) {
  return { runDir: manifest?.runDir ?? null, internals: internalsFor(manifest), launchers: launchersFor(manifest) };
}
