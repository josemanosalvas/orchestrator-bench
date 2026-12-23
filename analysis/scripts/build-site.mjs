#!/usr/bin/env node
// Generates the results page from records/ (no archive needed):
//   site/index.html, one self-contained file: analysis/site/page.html with
//   its parts, its fonts and the leaderboard's data written into it.
//
//   node analysis/scripts/build-site.mjs (--write | --check | --data | --out <file>)
//
// --write  writes site/index.html when its content changed.
// --check  writes nothing; exits 1 if the committed page differs or is missing.
// --data   prints the page's data as JSON, for inspection.
// --out    writes the page to <file> and leaves site/index.html alone.
// The numbers are the leaderboard's (analysis/lib/leaderboard.mjs); the page
// adds per-task outcomes and the cost split (analysis/lib/site.mjs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_FILE, renderSite, siteData } from '../lib/site.mjs';

/** 'same', 'differs' or 'missing': the committed page against the generated text. */
export function compareSite(text, root = BENCH_ROOT) {
  const p = join(root, SITE_FILE);
  if (!existsSync(p)) return 'missing';
  return readFileSync(p, 'utf8') === text ? 'same' : 'differs';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === '--data') {
    console.log(JSON.stringify(siteData(), null, 2));
  } else if (mode === '--out' && process.argv[3]) {
    writeFileSync(process.argv[3], renderSite());
    console.log(`${process.argv[3]}: written`);
  } else if (mode === '--write' || mode === '--check') {
    const text = renderSite();
    const state = compareSite(text);
    if (mode === '--check') {
      if (state !== 'same') {
        console.error(`${state}: ${SITE_FILE}`);
        process.exit(1);
      }
      console.log(`${SITE_FILE} matches`);
    } else {
      if (state !== 'same') {
        mkdirSync(dirname(join(BENCH_ROOT, SITE_FILE)), { recursive: true });
        writeFileSync(join(BENCH_ROOT, SITE_FILE), text);
      }
      console.log(
        `${SITE_FILE}: ${state === 'same' ? 'unchanged' : 'written'} (${(Buffer.byteLength(text) / 1024).toFixed(0)} KiB)`,
      );
    }
  } else {
    console.error('usage: build-site.mjs (--write | --check | --data | --out <file>)');
    process.exit(64);
  }
}
