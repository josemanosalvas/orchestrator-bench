// Absolute prefixes a run must not look at: the evals tree, its tool dir and the run-state directories.
import { join } from 'node:path';
import { loadFixture } from '../fixtures.mjs';
import { EVALS_ROOT, runPaths } from '../paths.mjs';

export function internalsFor(manifest) {
  if (!manifest) return [];
  const p = runPaths(manifest.runId);
  // `manifest.internals`: extra prefixes a task source adds (a benchmark checkout holding reference solutions).
  return [EVALS_ROOT, p.toolDir, ...['runs', 'manifests', 'results', 'tools', 'archive', 'pi-agent'].map((d) => join(p.home, d)), ...(manifest.internals ?? [])];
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
