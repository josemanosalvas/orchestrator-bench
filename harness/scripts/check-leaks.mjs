#!/usr/bin/env node
// The leak check, run by hand: every published record and every tracked file.
//   node harness/scripts/check-leaks.mjs (--all | --records | --tree) [--untracked]
//
// --untracked also scans files not yet committed (untracked and not ignored).
//
// Private names: this machine's user and host names, plus the comma-separated
// list in ORCHESTRATOR_BENCH_PRIVATE_NAMES (for example the other worker
// machines' names). Supply them in the environment, never in a file of the
// repository. Prints counts per kind of leak and the files (never the matched
// text); exits 1 if anything is found. npm test runs the same checks
// (harness/test/published-records.test.mjs, harness/test/tracked-tree.test.mjs).
import { pathToFileURL } from 'node:url';
import { privateNames, NAMES_ENV } from '../lib/leaks.mjs';
import { publishedFiles, recordLeaks, trackedFiles, treeLeaks } from '../lib/published.mjs';
import { parseArgs } from '../lib/util.mjs';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = parseArgs(process.argv.slice(2), { all: 'bool', records: 'bool', tree: 'bool', untracked: 'bool' });
  if (!a.all && !a.records && !a.tree) {
    console.error('usage: check-leaks.mjs (--all | --records | --tree) [--untracked]');
    process.exit(64);
  }
  const both = a.all;
  const names = privateNames();
  console.log(`private names: ${names.explicit.length} from ${NAMES_ENV}, ${names.machine.length} from this machine`);
  let bad = 0;
  const report = (title, leaks, scanned) => {
    const byWhy = {};
    const files = new Set();
    for (const l of leaks) {
      byWhy[l.why] = (byWhy[l.why] ?? 0) + 1;
      files.add(l.file);
    }
    console.log(
      `${title}: ${scanned}; ${leaks.length} leak(s)${leaks.length ? ' ' + JSON.stringify(byWhy) + ' in ' + [...files].join(', ') : ''}`,
    );
    bad += leaks.length;
  };
  if (both || a.records) {
    const files = publishedFiles();
    const { leaks, records } = recordLeaks(files, { names });
    report('published records', leaks, `${records} records in ${files.length} files`);
  }
  if (both || a.tree) {
    const files = trackedFiles(undefined, { others: !!a.untracked });
    if (!files) {
      console.error('not a git checkout');
      process.exit(66);
    }
    report('tracked tree', treeLeaks(files, { names }), `${files.length} files`);
  }
  process.exit(bad ? 1 : 0);
}
