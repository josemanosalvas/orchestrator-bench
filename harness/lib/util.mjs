import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Set in place of NODE_TEST_CONTEXT, so that lib/paths.mjs still knows a child runs under the test runner. */
export const UNDER_TEST_ENV = 'PLAN_EXECUTE_EVALS_UNDER_TEST';

/**
 * process.env without variables that leak a parent test runner into child
 * processes. Under the test runner the child gets UNDER_TEST_ENV instead, so the
 * data-directory guard in lib/paths.mjs follows it.
 */
export function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  if (env.NODE_TEST_CONTEXT) env[UNDER_TEST_ENV] = '1';
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  return env;
}

/** Was the module at `url` (its import.meta.url) started as the program? Node resolves symlinks in the url but not in argv. */
export function isMain(url) {
  const started = process.argv[1];
  return !!started && existsSync(started) && realpathSync(started) === fileURLToPath(url);
}

/**
 * Whether a local user or host name stands in `text` as a whole token, ignoring
 * case. Letters, digits, `_`, `-` and `.` join a token, so the name inside a longer
 * word, file name or dotted field (`pi-runner.md`, `r1.runner`) does not count;
 * `/home/<name>/`, `<name>@host`, `ran on <name>.` and `<name>.local` do.
 */
export function hasNameToken(text, name) {
  let re = nameTokens.get(name);
  if (!re) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = new RegExp(`(?<![\\w.-])${esc}(?![\\w-]|\\.(?!(?:local|lan|home|internal|localdomain)(?![\\w-]))[\\w-])`, 'i');
    nameTokens.set(name, re);
  }
  return re.test(text);
}
/** The compiled pattern of each name: a scan asks for the same few names on every string. */
const nameTokens = new Map();

/** Runs a command to its end. One stopped by `opts.timeout` returns with the `signal` that ended it. */
export function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error && r.error.code !== 'ETIMEDOUT') throw r.error;
  return { pid: r.pid, code: r.status, signal: r.signal, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

export function git(cwd, args, opts = {}) {
  const r = sh('git', args, { cwd, ...opts });
  if (r.code !== 0) {
    throw new Error(`git ${args.join(' ')} failed (${r.code}): ${r.stderr.trim()}`);
  }
  return r;
}

export const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
export const posix = (p) => p.split(sep).join('/');

/** Every file under `dir`, at any depth. */
export function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}

/** Minimal glob: `**` spans directories, `*` stays within one segment, `?` one char. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') {
        i++;
        re += '(?:.*/)?';
      } else re += '.*';
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function matchesAny(path, globs) {
  return globs.some((g) => globToRegExp(g).test(path));
}

/** `strict`: throw on a line that is not JSON (records); otherwise skip it (provider logs being written). */
export function readJsonl(file, { strict = false } = {}) {
  try {
    return parseJsonl(readFileSync(file, 'utf8'), { strict });
  } catch (e) {
    if (strict && e instanceof SyntaxError) throw new SyntaxError(`${file}: ${e.message}`);
    throw e;
  }
}

/**
 * The JSON values of the non-blank lines. By default a line that does not parse
 * is skipped (a torn or partial line of a log still being written); with
 * `strict` it throws a SyntaxError naming the line number.
 */
export function parseJsonl(text, { strict = false } = {}) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    const t = line.trim();
    if (!t) return;
    try {
      out.push(JSON.parse(t));
    } catch (e) {
      if (strict) throw new SyntaxError(`line ${i + 1} is not JSON (${e.message})`);
    }
  });
  return out;
}

/**
 * The options and the positional arguments (`_`) of a command line. `spec` names every
 * option with its kind: 'value', 'bool' (takes no value) or 'list' (may be repeated).
 * Throws on any other option.
 */
export function parseArgs(argv, spec = {}) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      out._.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    const key = eq > 0 ? a.slice(2, eq) : a.slice(2);
    if (!Object.hasOwn(spec, key)) throw new Error(`unknown option --${key}`);
    if (spec[key] === 'bool') {
      if (eq > 0) throw new Error(`--${key} takes no value`);
      out[key] = true;
      continue;
    }
    const val = eq > 0 ? a.slice(eq + 1) : argv[++i];
    if (val === undefined) throw new Error(`--${key} needs a value`);
    if (spec[key] === 'list') (out[key] ??= []).push(val);
    else out[key] = val;
  }
  return out;
}

/** parseArgs for a script's own command line: a wrong option prints the reason and exits 64. */
export function scriptArgs(argv, spec) {
  try {
    return parseArgs(argv, spec);
  } catch (e) {
    console.error(e.message);
    process.exit(64);
  }
}
