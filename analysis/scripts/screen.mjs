#!/usr/bin/env node
// Gives the verdict of the entry screen: a new configuration (A) against the
// published runs of a single model (B), on all 44 SWE-rebench tasks.
//
//   node analysis/scripts/screen.mjs --a <filter> --b <filter> [--where <filter>] <file>...
//
// Filters and files are those of compare-settings.mjs. The schedule and the
// rule are in docs/guides/configurations.md ("Screen first") and
// analysis/lib/screen.mjs.
import { isMain, parseArgs } from '../../harness/lib/util.mjs';
import { CompareError, UsageError } from '../lib/compare.mjs';
import { formatScreen, screenFiles } from '../lib/screen.mjs';

const USAGE = 'usage: screen.mjs --a <filter> --b <filter> [--where <filter>] <file.csv|file.jsonl>...';

/** Runs the command; returns the text to print. Throws UsageError or CompareError. */
export function run(argv) {
  let args;
  try {
    args = parseArgs(argv, { a: 'list', b: 'list', where: 'list' });
  } catch (e) {
    throw new UsageError(e.message);
  }
  for (const k of ['a', 'b']) {
    if (!args[k]) throw new UsageError(`--${k} is required`);
    if (args[k].length > 1) throw new UsageError(`--${k} given ${args[k].length} times; give it once`);
  }
  return formatScreen(screenFiles(args._, { a: args.a[0], b: args.b[0], where: args.where ?? [] }));
}

if (isMain(import.meta.url)) {
  try {
    process.stdout.write(run(process.argv.slice(2)));
  } catch (e) {
    if (!(e instanceof UsageError || e instanceof CompareError)) throw e;
    console.error(`screen: ${e.message}`);
    if (e instanceof UsageError) console.error(USAGE);
    process.exit(e instanceof UsageError ? 64 : 1);
  }
}
