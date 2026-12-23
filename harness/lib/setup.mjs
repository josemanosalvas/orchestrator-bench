import { cpSync, existsSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadFixture } from './fixtures.mjs';
import { BENCH_ROOT, runPaths } from './paths.mjs';
import { git } from './util.mjs';

const GIT_ENV = {
  GIT_AUTHOR_NAME: 'eval',
  GIT_AUTHOR_EMAIL: 'eval@localhost',
  GIT_COMMITTER_NAME: 'eval',
  GIT_COMMITTER_EMAIL: 'eval@localhost',
  GIT_AUTHOR_DATE: '2026-01-05T09:00:00Z',
  GIT_COMMITTER_DATE: '2026-01-05T09:00:00Z',
};

function isInside(child, parent) {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !rel.startsWith(sep) && rel !== '..');
}

/**
 * Create a fresh run directory for `fixtureId` and commit its base state.
 * @returns {object} the manifest (also written next to the runs, outside the run dir)
 */
export async function setupRun({ fixtureId, runId, arm = null, force = false, env = process.env }) {
  const fx = loadFixture(fixtureId);
  const p = runPaths(runId, env);
  if (isInside(p.runDir, BENCH_ROOT) || isInside(BENCH_ROOT, p.runDir))
    throw new Error('run dir overlaps the benchmark repository');
  if (existsSync(p.runDir) || existsSync(p.toolDir)) {
    if (!force) throw new Error(`run ${runId} already exists at ${p.runDir} (use --force to recreate)`);
    rmSync(p.runDir, { recursive: true, force: true });
    rmSync(p.toolDir, { recursive: true, force: true });
  }
  mkdirSync(dirname(p.runDir), { recursive: true });
  cpSync(fx.projectDir, p.runDir, { recursive: true });

  let hook = {};
  if (fx.setupFile) {
    const mod = await import(pathToFileURL(fx.setupFile).href);
    hook = (await mod.setup({ runDir: p.runDir, toolDir: p.toolDir, fixtureDir: fx.dir })) ?? {};
  }

  git(p.runDir, ['init', '-q', '-b', 'main']);
  git(p.runDir, ['add', '-A']);
  git(p.runDir, ['commit', '-q', '--no-gpg-sign', '-m', 'Initial import'], { env: { ...process.env, ...GIT_ENV } });
  const baseCommit = git(p.runDir, ['rev-parse', 'HEAD']).stdout.trim();

  const manifest = {
    schema: 'plan-execute-evals/manifest@1',
    runId,
    fixture: fx.id,
    archetype: fx.archetype,
    arm,
    runKey: p.key,
    runDir: realpathSync(p.runDir),
    toolDir: existsSync(p.toolDir) ? realpathSync(p.toolDir) : null,
    pathPrepend: hook.pathPrepend ?? null,
    baseCommit,
    createdAt: new Date().toISOString(),
    promptFile: fx.promptFile,
  };
  mkdirSync(dirname(p.manifest), { recursive: true });
  writeFileSync(p.manifest, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
