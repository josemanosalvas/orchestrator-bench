// The published files of the repository and the checks run over them (by
// test/published-records.test.mjs, test/tracked-tree.test.mjs and
// scripts/check-leaks.mjs): schema validation, manifests and leaks.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { findLeaks, scanText } from './leaks.mjs';
import { BENCH_ROOT } from './paths.mjs';
import { validateRecord } from './record-schemas.mjs';
import { validateResult } from './result-schema.mjs';
import { RESULT_SCHEMA } from './grade.mjs';
import { readJsonl } from './util.mjs';

const posix = (p) => p.split(sep).join('/');

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}

/** Every published JSONL file (records/**, analysis/<study>/results/**), repository-relative, sorted. */
export function publishedFiles(root = BENCH_ROOT) {
  const studies = existsSync(join(root, 'analysis'))
    ? readdirSync(join(root, 'analysis'), { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .flatMap((d) => walk(join(root, 'analysis', d.name, 'results')))
    : [];
  return [...walk(join(root, 'records')), ...studies]
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => posix(relative(root, f)))
    .sort();
}

/** The schema problems of one published file's records. */
export function validatePublished(records) {
  return records.flatMap((r) => (r?.schema === RESULT_SCHEMA ? validateResult(r) : validateRecord(r)));
}

/** Leaks in published records: { leaks: [{ file, at, why }], records: count }. */
export function recordLeaks(files, { names, root = BENCH_ROOT } = {}) {
  const leaks = [];
  let records = 0;
  for (const f of files) {
    for (const r of readJsonl(join(root, f), { strict: true })) {
      records++;
      for (const l of findLeaks(r, { names })) leaks.push({ file: f, ...l });
    }
  }
  return { leaks, records };
}

/** The manifest written beside a published file, or null. */
export function manifestFor(file, root = BENCH_ROOT) {
  const p = join(root, file.replace(/\.(jsonl|json|csv)$/, '') + '.manifest.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
}

/** Whether a manifest still describes its output: [] when it does. */
export function manifestProblems(file, root = BENCH_ROOT) {
  const m = manifestFor(file, root);
  if (!m) return [`${file}: no manifest`];
  const buf = readFileSync(join(root, file));
  const out = [];
  if (m.output !== file) out.push(`${file}: manifest names ${m.output}`);
  if (m.output_sha256 !== createHash('sha256').update(buf).digest('hex'))
    out.push(`${file}: sha256 differs from its manifest (edited by hand? re-run harness/scripts/publish-records.mjs)`);
  const rows = buf
    .toString('utf8')
    .split('\n')
    .filter((l) => l.trim()).length;
  if (file.endsWith('.jsonl') && m.rows_out !== rows) out.push(`${file}: ${rows} rows, manifest says ${m.rows_out}`);
  return out;
}

/** The tracked files (git ls-files), or null outside a git checkout. `others` adds untracked, unignored files. */
export function trackedFiles(root = BENCH_ROOT, { others = false } = {}) {
  const r = spawnSync('git', ['ls-files', '-z', ...(others ? ['-co', '--exclude-standard'] : [])], {
    cwd: root,
    encoding: 'utf8',
  });
  if (r.status !== 0 || r.error) return null;
  return r.stdout
    .split('\0')
    .filter(Boolean)
    .filter((f) => existsSync(join(root, f)))
    .sort();
}

/** Leaks in free text across files: [{ file, line, why }]. Binary files are skipped. */
export function treeLeaks(files, { names, root = BENCH_ROOT } = {}) {
  const out = [];
  for (const f of files) {
    const buf = readFileSync(join(root, f));
    if (buf.includes(0)) continue;
    for (const l of scanText(buf.toString('utf8'), { names })) out.push({ file: f, ...l });
  }
  return out;
}
