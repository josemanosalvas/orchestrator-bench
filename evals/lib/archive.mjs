// Pack a graded run (run dir, manifest, tool dir) and remove it so later runs cannot read it.
import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { runPaths } from './paths.mjs';
import { sh } from './util.mjs';

export function archiveRun(manifest, env = process.env) {
  const p = runPaths(manifest.runId, env);
  mkdirSync(dirname(p.archive), { recursive: true });
  const parts = [`runs/${p.key}`, `manifests/${manifest.runId}.json`];
  if (manifest.toolDir) parts.push(`tools/${p.key}`);
  const r = sh('tar', ['czf', p.archive, '-C', p.home, ...parts]);
  if (r.code !== 0) throw new Error(`archive failed: ${r.stderr}`);
  rmSync(p.runDir, { recursive: true, force: true });
  rmSync(p.toolDir, { recursive: true, force: true });
  return p.archive;
}
