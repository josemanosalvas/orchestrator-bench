import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** process.env without variables that leak a parent test runner into child processes. */
export function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  return env;
}

export function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  return { code: r.status, signal: r.signal, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

export function git(cwd, args, opts = {}) {
  const r = sh('git', args, { cwd, ...opts });
  if (r.code !== 0 && !opts.allowFail) {
    throw new Error(`git ${args.join(' ')} failed (${r.code}): ${r.stderr.trim()}`);
  }
  return r;
}

/** Minimal glob: `**` spans directories, `*` stays within one segment, `?` one char. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      i++;
      if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function matchesAny(path, globs) {
  return globs.some((g) => globToRegExp(g).test(path));
}

export function readJsonl(file) {
  return parseJsonl(readFileSync(file, 'utf8'));
}

export function parseJsonl(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try { out.push(JSON.parse(t)); } catch { /* skip torn or partial lines */ }
  }
  return out;
}

export function parseArgs(argv, spec = {}) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const eq = a.indexOf('=');
    const key = (eq > 0 ? a.slice(2, eq) : a.slice(2));
    if (spec[key] === 'bool') { out[key] = true; continue; }
    const val = eq > 0 ? a.slice(eq + 1) : argv[++i];
    if (val === undefined) throw new Error(`--${key} needs a value`);
    if (spec[key] === 'list') (out[key] ??= []).push(val); else out[key] = val;
  }
  return out;
}

export const iso = (ms) => (ms == null || Number.isNaN(ms) ? null : new Date(ms).toISOString());
export const toMs = (v) => (v == null ? null : typeof v === 'number' ? v : Date.parse(v));
