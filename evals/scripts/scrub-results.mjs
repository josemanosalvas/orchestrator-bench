#!/usr/bin/env node
// Prepare a results file for publication.
//   node scripts/scrub-results.mjs <results.jsonl> --out <published.jsonl>
//
// 1. Drops the fields listed in DROP from every record.
// 2. Checks every remaining key and string value for anything that identifies
//    the machine, the person or a conversation (see findLeaks). If anything is
//    found, it prints where and exits 1 without writing.
//
// Result records already hold only numbers, model ids, check results and
// run-relative paths. The one identifying field is
// `runner.thread`: a sha256 prefix of the T3 thread id, which lets anyone
// holding a thread id confirm that it ran a given cell. Nothing in the report
// uses it.
import { readFileSync, writeFileSync } from 'node:fs';
import { hostname, userInfo } from 'node:os';
import { pathToFileURL } from 'node:url';
import { hasNameToken, parseArgs, parseJsonl } from '../lib/util.mjs';

/** Fields removed from every record, as key paths. */
export const DROP = [['runner', 'thread']];

/** Longer strings are refused: no grader detail comes close, transcript text would. */
export const MAX_STRING = 200;

const PATTERNS = [
  ['absolute path', /(?:^|[\s"'`(=:])(?:\/(?:home|Users|var|tmp|root|private|mnt|media|run|opt|srv|etc)\/|~\/|[A-Za-z]:\\)/],
  ['e-mail address', /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ['UUID', /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i],
];

/** Returns a copy of the record without the DROP fields. */
export function scrubRecord(record, drop = DROP) {
  const out = structuredClone(record);
  for (const path of drop) {
    let o = out;
    for (const k of path.slice(0, -1)) o = o?.[k];
    if (o && typeof o === 'object') delete o[path.at(-1)];
  }
  return out;
}

/**
 * Every key or string value that looks identifying, as { at, why }.
 * `names` are the local user and host names; each counts only as a whole token
 * (hasNameToken), and a key that is the name alone is a field name (every
 * record has a `runner` block).
 */
export function findLeaks(record, { names = [] } = {}) {
  const words = names.filter((n) => n && n.length >= 4).map((n) => n.toLowerCase());
  const leaks = [];
  const check = (s, at, isKey = false) => {
    if (s.length > MAX_STRING) leaks.push({ at, why: `string longer than ${MAX_STRING} characters` });
    for (const [why, re] of PATTERNS) if (re.test(s)) leaks.push({ at, why });
    for (const w of words) if (hasNameToken(s, w) && !(isKey && s.toLowerCase() === w)) leaks.push({ at, why: 'local user or host name' });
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
  walk(record, record?.run_id ?? '(record)');
  return leaks;
}

/** Scrubs and checks a JSONL text. Returns { text, leaks }; text is null when leaks were found. */
export function scrubJsonl(input, opts = {}) {
  const records = parseJsonl(input, { strict: true }).map((r) => scrubRecord(r, opts.drop));
  const leaks = records.flatMap((r) => findLeaks(r, opts));
  return { text: leaks.length ? null : records.map((r) => JSON.stringify(r)).join('\n') + '\n', leaks, count: records.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = parseArgs(process.argv.slice(2));
  if (!a._[0] || !a.out) {
    console.error('usage: scrub-results.mjs <results.jsonl> --out <published.jsonl>');
    process.exit(64);
  }
  const { text, leaks, count } = scrubJsonl(readFileSync(a._[0], 'utf8'), { names: [userInfo().username, hostname()] });
  if (leaks.length) {
    for (const l of leaks) console.error(`${l.at}: ${l.why}`);
    console.error(`${leaks.length} problem(s); nothing written`);
    process.exit(1);
  }
  writeFileSync(a.out, text);
  console.log(`${count} record(s) written to ${a.out}; dropped: ${DROP.map((p) => p.join('.')).join(', ')}`);
}
