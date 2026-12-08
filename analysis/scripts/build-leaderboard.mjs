#!/usr/bin/env node
// Generates the leaderboard from records/ (no archive needed):
//   experiments/<suite>/<YYYYMMDD>_<configuration>/{metadata.yaml, README.md, results/results.json}
//   experiments/README.md, experiments/leaderboard.json, docs/leaderboard.md,
//   and the results block of README.md, between its two leaderboard comments
//   (the rest of README.md is written by hand and is never touched)
//
//   node analysis/scripts/build-leaderboard.mjs (--write | --check)
//
// --write  writes every file whose content changed and deletes files under
//          experiments/ that are no longer generated.
// --check  writes nothing; exits 1 if any file differs, is missing or is stale.
// The selection rule is analysis/lib/selection.mjs; the statistics are
// analysis/lib/stats.mjs, described in analysis/README.md.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { renderAll } from '../lib/leaderboard.mjs';

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
}

/** { differing, missing, stale } between the generated files and the tree under `root`. */
export function compareTree(files, root = BENCH_ROOT) {
  const differing = []; const missing = [];
  for (const [rel, text] of files) {
    const p = join(root, rel);
    if (!existsSync(p)) missing.push(rel);
    else if (readFileSync(p, 'utf8') !== text) differing.push(rel);
  }
  const stale = walk(join(root, 'experiments')).map((f) => relative(root, f).split(sep).join('/')).filter((f) => !files.has(f)).sort();
  return { differing, missing, stale };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode !== '--write' && mode !== '--check') {
    console.error('usage: build-leaderboard.mjs (--write | --check)');
    process.exit(64);
  }
  const files = renderAll();
  const { differing, missing, stale } = compareTree(files);
  if (mode === '--check') {
    for (const [what, list] of [['differs', differing], ['missing', missing], ['stale', stale]]) for (const f of list) console.error(`${what}: ${f}`);
    if (differing.length || missing.length || stale.length) process.exit(1);
    console.log(`${files.size} generated files match`);
  } else {
    for (const rel of [...differing, ...missing]) {
      const p = join(BENCH_ROOT, rel);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, files.get(rel));
    }
    for (const rel of stale) rmSync(join(BENCH_ROOT, rel));
    // Remove directories left empty under experiments/.
    const prune = (d) => { for (const x of readdirSync(d, { withFileTypes: true })) if (x.isDirectory()) prune(join(d, x.name)); if (d !== join(BENCH_ROOT, 'experiments') && !readdirSync(d).length) rmSync(d, { recursive: true }); };
    if (existsSync(join(BENCH_ROOT, 'experiments'))) prune(join(BENCH_ROOT, 'experiments'));
    console.log(`${files.size} generated files: ${differing.length + missing.length} written, ${stale.length} stale removed`);
  }
}
