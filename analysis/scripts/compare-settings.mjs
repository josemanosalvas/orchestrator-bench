#!/usr/bin/env node
// Compares two settings on the same tasks: tasks solved, cost per attempt and
// the change in each with a 95% interval that resamples tasks.
//
//   node analysis/scripts/compare-settings.mjs --a <filter> --b <filter> [--where <filter>] <file>...
//
// A filter is field=value pairs separated by commas, all of which must match a
// top-level field of the row. B is the baseline. Files are .csv run lists or
// harness results.jsonl files, and may be mixed. The definitions are in
// analysis/README.md ("Compare two settings") and analysis/lib/compare.mjs.
import { pathToFileURL } from 'node:url';
import { parseArgs } from '../../harness/lib/util.mjs';
import { CompareError, UsageError, compareFiles, formatReport } from '../lib/compare.mjs';

const USAGE = 'usage: compare-settings.mjs --a <filter> --b <filter> [--where <filter>] <file.csv|file.jsonl>...';

/** Runs the command; returns the text to print. Throws UsageError or CompareError. */
export function run(argv) {
  let args;
  try {
    args = parseArgs(argv, { a: 'list', b: 'list', where: 'list' });
  } catch (e) {
    throw new UsageError(e.message);
  }
  const known = new Set(['_', 'a', 'b', 'where']);
  const unknown = Object.keys(args).filter((k) => !known.has(k));
  if (unknown.length) throw new UsageError(`unknown option --${unknown[0]}`);
  for (const k of ['a', 'b']) {
    if (!args[k]) throw new UsageError(`--${k} is required`);
    if (args[k].length > 1) throw new UsageError(`--${k} given ${args[k].length} times; give it once`);
  }
  return formatReport(compareFiles(args._, { a: args.a[0], b: args.b[0], where: args.where ?? [] }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.stdout.write(run(process.argv.slice(2)));
  } catch (e) {
    if (!(e instanceof UsageError || e instanceof CompareError)) throw e;
    console.error(`compare-settings: ${e.message}`);
    if (e instanceof UsageError) console.error(USAGE);
    process.exit(e instanceof UsageError ? 64 : 1);
  }
}
