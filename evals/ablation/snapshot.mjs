#!/usr/bin/env node
// Export one commit of a repository as a fresh single-commit workspace.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { REPO_ROOT, assertNoAncestorInstructions, assertOutsideGit, baseCommit, git, installDeps, isMain, parseArgs, sh, usage } from './lib.mjs';

const HELP = `
usage: snapshot.mjs <commit> <dest> [--repo <dir>] [--no-deps] [--force]

Exports <commit> of the repository (default: the one this script lives in)
with git archive into <dest>, removes evals/ablation/ from the export, and
makes it a new git repository with exactly one commit (fixed author, date and
message; no remotes; nothing that names the source SHA or branch). When the
tree has a package-lock.json, dev dependencies are installed once per lockfile
into the cache (npm ci) and copied into <dest>/node_modules.

<dest> must not exist (or be empty; --force replaces it), must lie outside
every git repository, and no directory above it may hold CLAUDE.md,
CLAUDE.local.md, AGENTS.md or .claude (the user config dir is allowed only
without memory files in it). Prints the base commit of the new workspace.
`;

/** Identity and date of the one commit; identical trees give identical SHAs. */
export const SNAPSHOT_IDENTITY = {
  GIT_AUTHOR_NAME: 'workspace', GIT_AUTHOR_EMAIL: 'workspace@example.invalid', GIT_AUTHOR_DATE: '2000-01-01T00:00:00Z',
  GIT_COMMITTER_NAME: 'workspace', GIT_COMMITTER_EMAIL: 'workspace@example.invalid', GIT_COMMITTER_DATE: '2000-01-01T00:00:00Z',
};
export const SNAPSHOT_MESSAGE = 'Initial commit';
/** Paths removed from every export: the harness itself. */
export const STRIP = ['evals/ablation'];

// Git for the new workspace: no global or system config, no templates (hooks).
const gitEnv = (extra = {}) => ({ PATH: process.env.PATH, HOME: process.env.HOME, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...extra });

export function snapshot({ repo, commit, dest, deps = true, force = false }) {
  dest = resolve(dest);
  assertOutsideGit(dest, 'destination');
  assertNoAncestorInstructions(dest);
  if (existsSync(dest) && readdirSync(dest).length) {
    if (!force) throw new Error(`destination ${dest} is not empty (use --force to replace it)`);
    rmSync(dest, { recursive: true, force: true });
  }
  mkdirSync(dest, { recursive: true });

  const sha = git(repo, ['rev-parse', '--verify', `${commit}^{commit}`]).stdout.trim();
  const tar = sh('sh', ['-c', 'git -C "$1" archive --format=tar "$2" | tar -x -C "$3"', 'sh', repo, sha, dest]);
  if (tar.code !== 0) throw new Error(`git archive failed: ${tar.stderr.trim()}`);
  for (const p of STRIP) rmSync(join(dest, p), { recursive: true, force: true });

  const env = gitEnv();
  const g = (args) => git(dest, args, { env });
  g(['init', '-q', '--template=', '-b', 'main']);
  g(['config', 'user.name', SNAPSHOT_IDENTITY.GIT_AUTHOR_NAME]);
  g(['config', 'user.email', SNAPSHOT_IDENTITY.GIT_AUTHOR_EMAIL]);
  g(['config', 'commit.gpgsign', 'false']);
  mkdirSync(join(dest, '.git', 'info'), { recursive: true });
  writeFileSync(join(dest, '.git', 'info', 'exclude'), 'node_modules/\n');
  g(['add', '-A']);
  git(dest, ['commit', '-q', '--no-verify', '-m', SNAPSHOT_MESSAGE], { env: gitEnv(SNAPSHOT_IDENTITY) });
  const base = baseCommit(dest);
  const lock = deps ? installDeps(dest) : null;
  return { base, deps: lock };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool', 'no-deps': 'bool', force: 'bool' });
  usage(HELP, a, ['_0', '_1']);
  try {
    const out = snapshot({ repo: resolve(a.repo ?? REPO_ROOT), commit: a._[0], dest: a._[1], deps: !a['no-deps'], force: !!a.force });
    console.log(JSON.stringify(out));
  } catch (e) {
    console.error(`snapshot: ${e.message}`);
    process.exit(1);
  }
}
