// What must never be published: private names, home paths, addresses, ids and
// credential shapes. Used by the publication scripts (scripts/publish-records.mjs,
// scripts/scrub-results.mjs), the published-record tests and the tracked-tree scan.
//
// Two kinds of check:
//   - Generic patterns, always on (also in CI, where the private names are not
//     known): home paths, e-mail addresses, UUIDs and credential shapes.
//   - Private names: the running machine's user and host names, plus an explicit
//     comma-separated list in ORCHESTRATOR_BENCH_PRIVATE_NAMES (for example the
//     names of the other machines that produced runs). Names are read from the
//     environment, never written into the repository.
//
// The two sources of names are matched differently:
//   - An explicitly supplied name has no minimum length and counts wherever it
//     stands between characters that are not letters or digits: `x-name-y`,
//     `name.local`, `user@name` and a home directory named after it all count,
//     `surname` does not.
//   - A machine-derived name may be a generic word (a CI runner's user is
//     `runner`), so it counts only as a whole token (hasNameToken: letters,
//     digits, `_`, `-` and `.` join a token, so `pi-runner.md` does not count),
//     and names shorter than three characters are ignored.
import { hostname, userInfo } from 'node:os';
import { hasNameToken } from './util.mjs';

/** The environment variable holding extra private names, comma-separated. */
export const NAMES_ENV = 'ORCHESTRATOR_BENCH_PRIVATE_NAMES';
/** Machine-derived names shorter than this are ignored (explicit names have no minimum). */
export const MIN_MACHINE_NAME = 3;
/** Longer strings in a record are refused: no record field comes close; transcript or patch text would. */
export const MAX_STRING = 200;

/**
 * Patterns that are always checked, as [why, RegExp]. `path` patterns are for
 * records (any absolute path is suspicious there); `home` patterns are for
 * free text such as the tracked tree, where `/tmp/` or `/etc/` are ordinary.
 */
const KEY_PATTERNS = [
  ['credential shape (sk- key)', /(?<![A-Za-z0-9_-])sk-(?:ant-|proj-|live-|test-)?[A-Za-z0-9_-]{20,}/],
  ['credential shape (GitHub token)', /(?<![A-Za-z0-9_])gh[pousr]_[A-Za-z0-9]{30,}/],
  ['credential shape (GitHub fine-grained token)', /github_pat_[A-Za-z0-9_]{20,}/],
  ['credential shape (AWS access key id)', /(?<![A-Z0-9])(?:AKIA|ASIA)[0-9A-Z]{16}(?![A-Z0-9])/],
  ['credential shape (PEM private key)', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  ['credential shape (Bearer token)', /\bBearer\s+[A-Za-z0-9._~+/-]{16,}=*/],
];
const EMAIL = ['e-mail address', /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/];
/** In a record any `x@y.z` counts, including a user at an IPv4 address (an ssh target). */
const RECORD_EMAIL = ['e-mail address', /[\w.+-]+@[\w-]+\.[\w.-]+/];
const SSH_TARGET = ['user@address', /[\w.+-]+@(?:\d{1,3}\.){3}\d{1,3}/];
const UUID = ['UUID', /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i];
export const RECORD_PATTERNS = [
  [
    'absolute path',
    /(?:^|[\s"'`(=:])(?:\/(?:home|Users|var|tmp|root|private|mnt|media|run|opt|srv|etc)\/|~\/|[A-Za-z]:\\)/,
  ],
  RECORD_EMAIL,
  UUID,
  ...KEY_PATTERNS,
];
export const TEXT_PATTERNS = [
  ['home path', /(?:\/var)?\/home\/[A-Za-z0-9._-]+|\/Users\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\/],
  EMAIL,
  SSH_TARGET,
  UUID,
  ...KEY_PATTERNS,
];
export const CREDENTIAL_PATTERNS = KEY_PATTERNS;

const splitNames = (s) =>
  (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * The private names to check: { explicit, machine }. `explicit` come from
 * ORCHESTRATOR_BENCH_PRIVATE_NAMES (no minimum length); `machine` are the
 * running user's name, the host name and its first label (at least
 * MIN_MACHINE_NAME characters). Lower-cased, without duplicates.
 */
export function privateNames({ env = process.env, machine = true } = {}) {
  const explicit = [...new Set(splitNames(env[NAMES_ENV]).map((n) => n.toLowerCase()))];
  const local = [];
  if (machine) {
    let user = '';
    try {
      user = userInfo().username;
    } catch {
      /* no passwd entry */
    }
    const host = hostname();
    local.push(user, host, host.split('.')[0]);
  }
  const machineNames = [
    ...new Set(local.filter((n) => n && n.length >= MIN_MACHINE_NAME).map((n) => n.toLowerCase())),
  ].filter((n) => !explicit.includes(n));
  return { explicit, machine: machineNames };
}

/** Whether an explicitly supplied private name stands in `text` between non-alphanumeric characters (any length, any case). */
export function hasExplicitName(text, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`, 'i').test(text);
}

/** Normalises the `names` option: an array means machine-derived names (old callers), an object { explicit, machine }. */
function nameSets(names) {
  if (!names) return { explicit: [], machine: [] };
  if (Array.isArray(names))
    return {
      explicit: [],
      machine: names.filter((n) => n && n.length >= MIN_MACHINE_NAME).map((n) => n.toLowerCase()),
    };
  return {
    explicit: (names.explicit ?? []).filter(Boolean).map((n) => n.toLowerCase()),
    machine: (names.machine ?? []).filter((n) => n && n.length >= MIN_MACHINE_NAME).map((n) => n.toLowerCase()),
  };
}

/** The reasons a piece of free text leaks, as strings (deduplicated). */
export function textLeaks(text, { names, patterns = TEXT_PATTERNS } = {}) {
  const { explicit, machine } = nameSets(names);
  const why = new Set();
  for (const [w, re] of patterns) if (re.test(text)) why.add(w);
  for (const n of explicit) if (hasExplicitName(text, n)) why.add('private name');
  for (const n of machine) if (hasNameToken(text, n)) why.add('local user or host name');
  return [...why];
}

/**
 * Every key or string value of a record that looks identifying, as { at, why }.
 * A key that is a machine-derived name alone is a field name (every record has a
 * `runner` block, and a CI runner's user is `runner`); explicit names count in keys too.
 */
export function findLeaks(record, { names, maxString = MAX_STRING } = {}) {
  const sets = nameSets(names);
  const leaks = [];
  const check = (s, at, isKey = false) => {
    if (s.length > maxString) leaks.push({ at, why: `string longer than ${maxString} characters` });
    const hasAt = s.includes('@');
    for (const [why, re] of RECORD_PATTERNS)
      if ((hasAt || re !== RECORD_EMAIL[1]) && re.test(s)) leaks.push({ at, why });
    for (const n of sets.explicit) if (hasExplicitName(s, n)) leaks.push({ at, why: 'private name' });
    for (const n of sets.machine)
      if (hasNameToken(s, n) && !(isKey && s.toLowerCase() === n)) leaks.push({ at, why: 'local user or host name' });
  };
  const walk = (v, at) => {
    if (typeof v === 'string') check(v, at);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        check(k, `${at}.${k} (key)`, true);
        walk(x, `${at}.${k}`);
      }
    }
  };
  walk(record, record?.run_id ?? record?.id ?? '(record)');
  return leaks;
}

// --- free text: the tracked tree ------------------------------------------------

/**
 * Machine-derived names that are ordinary words in source text (CI accounts and
 * hosts). The tree scan skips them; the record check does not.
 */
export const GENERIC_MACHINE_NAMES = [
  'runner',
  'ubuntu',
  'root',
  'user',
  'admin',
  'localhost',
  'docker',
  'vagrant',
  'codespace',
  'node',
];

/** Synthetic values the tracked tree may hold: test fixtures, upstream test data, examples. */
export const SYNTHETIC = {
  homeUsers: ['someone', 'runner', 'u', 'name', 'runs', '...'],
  emailDomain: /(?:^|\.)(?:example\.(?:com|org|net)|invalid|test|testing\.com)$/i,
  uuids: ['0000aaaa-1111-2222-3333-444455556666', '123e4567-e89b-12d3-a456-426614174000'],
};

const g = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');

/**
 * The leaks in one line of free text, as reasons. Credential shapes and private
 * names always count; home paths, e-mail addresses and UUIDs count unless they
 * are one of the SYNTHETIC values.
 */
export function lineLeaks(line, { names } = {}) {
  const { explicit, machine } = nameSets(names);
  const why = new Set();
  for (const [w, re] of KEY_PATTERNS) if (re.test(line)) why.add(w);
  for (const m of line.matchAll(
    /(?:\/var)?\/home\/([A-Za-z0-9._-]+)|\/Users\/([A-Za-z0-9._-]+)|[A-Za-z]:\\Users\\([A-Za-z0-9._-]*)/g,
  )) {
    const user = (m[1] ?? m[2] ?? m[3] ?? '').toLowerCase();
    if (!SYNTHETIC.homeUsers.includes(user)) why.add('home path');
  }
  // Both patterns need an `@`, and are slow on a long line without one.
  if (line.includes('@')) {
    for (const m of line.matchAll(g(EMAIL[1])))
      if (!SYNTHETIC.emailDomain.test(m[0].split('@')[1])) why.add('e-mail address');
    if (SSH_TARGET[1].test(line)) why.add(SSH_TARGET[0]);
  }
  for (const m of line.matchAll(g(UUID[1]))) if (!SYNTHETIC.uuids.includes(m[0].toLowerCase())) why.add('UUID');
  for (const n of explicit) if (hasExplicitName(line, n)) why.add('private name');
  for (const n of machine)
    if (!GENERIC_MACHINE_NAMES.includes(n) && hasNameToken(line, n)) why.add('local user or host name');
  return [...why];
}

/** Every leak in a text, as { line, why } (1-based lines). */
export function scanText(text, opts = {}) {
  const out = [];
  text.split('\n').forEach((l, i) => {
    for (const why of lineLeaks(l, opts)) out.push({ line: i + 1, why });
  });
  return out;
}
