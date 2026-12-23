// The extension under test, pi-orchestrator-mode, lives in its own repository.
// The harness finds a checkout of it through one variable,
// PI_ORCHESTRATOR_MODE_DIR, and takes from it only what a run needs: the
// extension's entry point and its test faux provider for Pi's command line,
// and, for the record, the checkout's commit, dirty state and prompt hashes,
// computed when the run is recorded. Nothing of the extension is pinned in this
// repository, so the extension can change its prompts without a commit here.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { sh } from './util.mjs';

export const EXTENSION_DIR_ENV = 'PI_ORCHESTRATOR_MODE_DIR';
export const EXTENSION_REPO = 'pi-orchestrator-mode';
const ENTRY = ['extensions', 'plan-execute', 'index.ts'];
export const SKILL_FILES = ['SKILL.md', 'brief-template.md'];

export class ExtensionNotFound extends Error {}

/** Why the extension cannot be located from `env`, or null when it can. */
export function extensionProblem(env = process.env) {
  const value = env[EXTENSION_DIR_ENV];
  if (!value)
    return `${EXTENSION_DIR_ENV} is not set; set it to a checkout of ${EXTENSION_REPO}, the extension under test`;
  const root = resolve(value);
  if (!existsSync(join(root, ...ENTRY)))
    return `${EXTENSION_DIR_ENV} does not point at a checkout of ${EXTENSION_REPO}: no ${ENTRY.join('/')} under ${root}`;
  return null;
}

/**
 * The `skip` option of a test that needs the extension (or a runnable Pi from
 * it). `reason` is why it cannot run here, or null/undefined when it can. A
 * test may skip only when PI_ORCHESTRATOR_MODE_DIR is unset, which is the
 * ordinary run without the extension. When the variable is set, whoever set it
 * asked for the extension tests, so a missing piece is a failure: the test
 * calls failWhenExtensionSet(reason) first and throws.
 */
export function skipWithoutExtension(reason, env = process.env) {
  return reason && !env[EXTENSION_DIR_ENV] ? reason : false;
}

/** The failure that replaces a skip when PI_ORCHESTRATOR_MODE_DIR is set: call it as the first line of a test given skipWithoutExtension(reason). */
export function failWhenExtensionSet(reason, env = process.env) {
  if (reason && env[EXTENSION_DIR_ENV])
    throw new Error(`${EXTENSION_DIR_ENV} is set, so this test must run, but it cannot: ${reason}`);
}

/**
 * Paths in the extension checkout. Throws ExtensionNotFound, naming the variable
 * (and `need`, what asked for it), when the checkout cannot be located.
 */
export function extensionPaths(env = process.env, { need = null } = {}) {
  const problem = extensionProblem(env);
  if (problem) throw new ExtensionNotFound(need ? `${need} needs the extension: ${problem}` : problem);
  const root = resolve(env[EXTENSION_DIR_ENV]);
  const ext = join(root, 'extensions', 'plan-execute');
  return {
    root,
    entry: join(ext, 'index.ts'),
    config: join(ext, 'config.ts'),
    fauxProvider: join(ext, 'test', 'fixtures', 'faux-provider.ts'),
    promptsDir: join(ext, 'prompts'),
    skillDir: join(root, 'skills', 'plan-execute'),
    // The Pi the extension pins as its dev dependency, once its dependencies are installed.
    piBin: join(root, 'node_modules', '.bin', 'pi'),
  };
}

/** The values the checkout's `review` setting takes (`REVIEW_MODES` in its config.ts); [] when it has no such setting. */
export function extensionReviewModes(paths) {
  let source;
  try {
    source = readFileSync(paths.config, 'utf8');
  } catch {
    return [];
  }
  const list = source.match(/\bREVIEW_MODES\s*=[^[]*\[([^\]]*)\]/)?.[1] ?? '';
  return [...list.matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
}

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const sha256Text = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const posix = (p) => p.split(sep).join('/');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}

const isDir = (p) => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};

/** { '<path under prompts/>': sha256 } for every file of the extension's prompts ({} when there is no prompts directory). */
export function promptFileHashes(dir) {
  if (!isDir(dir)) return {};
  return Object.fromEntries(
    walk(dir)
      .sort()
      .map((f) => [posix(relative(dir, f)), sha256File(f)]),
  );
}

/** { 'SKILL.md': sha256, ... } for the skill's files that exist (null when there is no skill directory). */
export function skillFileHashes(dir) {
  if (!isDir(dir)) return null;
  return Object.fromEntries(
    SKILL_FILES.filter((f) => existsSync(join(dir, f))).map((f) => [f, sha256File(join(dir, f))]),
  );
}

/**
 * SHA-256 of the planner and executor prompt sections the extension builds
 * from its prompt files, as Pi records carry them in `variant.*_prompt.sha256`
 * (the construction of `builtinPlannerPrompt` in the extension's prompts.ts at
 * the time of the split). Null when the files are not laid out that way any more:
 * the records then rely on the hashes the extension itself reports.
 */
export function builtinPromptHashes(dir) {
  try {
    const load = (name) => readFileSync(join(dir, name), 'utf8').trim();
    const guards = readdirSync(join(dir, 'bash-guard'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => f.slice(0, -3))
      .sort();
    return {
      planner: Object.fromEntries(
        guards.map((g) => [
          g,
          sha256Text(load('planner.md').replace('{{bash_guard}}', load(`bash-guard/${g}.md`).replace(/\n/g, '\n  '))),
        ]),
      ),
      executor: sha256Text(load('executor.md')),
    };
  } catch {
    return null;
  }
}

/** A checkout's commit and whether it differs from it (untracked files included); nulls outside git. */
export function gitState(root, pathspec = []) {
  const head = sh('git', ['-C', root, 'rev-parse', 'HEAD']);
  if (head.code !== 0) return { commit: null, dirty: null };
  const status = sh('git', ['-C', root, 'status', '--porcelain', ...(pathspec.length ? ['--', ...pathspec] : [])]);
  return { commit: head.stdout.trim(), dirty: status.code !== 0 ? null : status.stdout.trim() !== '' };
}

/**
 * The record's `versions.extension`: the checkout's commit and dirty state, and
 * the hashes of its prompt files, of the prompt sections built from them and of
 * the skill. Hashes and version strings only, never a path.
 */
export function extensionVersion(paths) {
  const { commit, dirty } = gitState(paths.root);
  const builtin = builtinPromptHashes(paths.promptsDir);
  return {
    repo: EXTENSION_REPO,
    commit,
    dirty,
    prompts: {
      files: promptFileHashes(paths.promptsDir),
      planner: builtin?.planner ?? null,
      executor: builtin?.executor ?? null,
    },
    skill: skillFileHashes(paths.skillDir),
  };
}
