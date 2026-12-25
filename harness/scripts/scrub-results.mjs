#!/usr/bin/env node
// Prepare a results file for publication.
//   node harness/scripts/scrub-results.mjs <results.jsonl> --out <published.jsonl>
//
// 1. Drops the fields listed in DROP and the run directory's hash from every record.
// 2. Checks every remaining key and string value for anything that identifies
//    the machine, the person or a conversation (findLeaks in lib/leaks.mjs; the
//    private names are this machine's and those in ORCHESTRATOR_BENCH_PRIVATE_NAMES).
//    If anything is found, it prints where and exits 1 without writing.
//
// The run records of the larger suites are published by scripts/publish-records.mjs.
//
// Result records already hold only numbers, model ids, check results and
// run-relative paths. Two fields identify someone, and nothing uses them:
// - `runner.thread`: a sha256 prefix of the T3 thread id, which lets anyone
//   holding a thread id confirm that it ran a given cell;
// - `cwd` in `runner.prompt.sections` and `runner.prompt.updates[].sections`: a
//   hash of the run directory's path, which confirms a guessed user name.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { findLeaks, privateNames } from '../lib/leaks.mjs';
import { parseArgs, parseJsonl } from '../lib/util.mjs';

/** Fields removed from every record, as key paths. */
export const DROP = [['runner', 'thread']];

// The leak check itself lives in lib/leaks.mjs, shared with scripts/publish-records.mjs.
export { findLeaks, MAX_STRING } from '../lib/leaks.mjs';

/** Deletes the run directory's hash from a record's prompt fingerprint, in place. Returns whether it held one. */
export function dropCwdHash(record) {
  const prompt = record.runner?.prompt;
  const updates = Array.isArray(prompt?.updates) ? prompt.updates : [];
  let dropped = false;
  for (const sections of [prompt?.sections, ...updates.map((u) => u?.sections)]) {
    if (!sections || typeof sections !== 'object' || !('cwd' in sections)) continue;
    delete sections.cwd;
    dropped = true;
  }
  return dropped;
}

/** Returns a copy of the record without the DROP fields and the run directory's hash. */
export function scrubRecord(record, drop = DROP) {
  const out = structuredClone(record);
  for (const path of drop) {
    let o = out;
    for (const k of path.slice(0, -1)) o = o?.[k];
    if (o && typeof o === 'object') delete o[path.at(-1)];
  }
  dropCwdHash(out);
  return out;
}

/** Scrubs and checks a JSONL text. Returns { text, leaks }; text is null when leaks were found. */
export function scrubJsonl(input, opts = {}) {
  const records = parseJsonl(input, { strict: true }).map((r) => scrubRecord(r, opts.drop));
  const leaks = records.flatMap((r) => findLeaks(r, opts));
  return {
    text: leaks.length ? null : records.map((r) => JSON.stringify(r)).join('\n') + '\n',
    leaks,
    count: records.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = parseArgs(process.argv.slice(2));
  if (!a._[0] || !a.out) {
    console.error('usage: scrub-results.mjs <results.jsonl> --out <published.jsonl>');
    process.exit(64);
  }
  const { text, leaks, count } = scrubJsonl(readFileSync(a._[0], 'utf8'), { names: privateNames() });
  if (leaks.length) {
    for (const l of leaks) console.error(`${l.at}: ${l.why}`);
    console.error(`${leaks.length} problem(s); nothing written`);
    process.exit(1);
  }
  writeFileSync(a.out, text);
  console.log(
    `${count} record(s) written to ${a.out}; dropped: ${DROP.map((p) => p.join('.')).join(', ')}, runner.prompt cwd hashes`,
  );
}
