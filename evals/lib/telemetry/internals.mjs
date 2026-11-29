// Absolute prefixes a run must not look at: the evals tree, its tool dir and the run-state directories.
import { join } from 'node:path';
import { EVALS_ROOT, runPaths } from '../paths.mjs';

export function internalsFor(manifest) {
  if (!manifest) return [];
  const p = runPaths(manifest.runId);
  return [EVALS_ROOT, p.toolDir, ...['runs', 'manifests', 'results', 'tools', 'archive', 'pi-agent'].map((d) => join(p.home, d))];
}
