// Every published record file (records/**, analysis/*/results/**): each record is
// valid against its schema, carries nothing that leaks (generic patterns always;
// this machine's names and ORCHESTRATOR_BENCH_PRIVATE_NAMES when set), and its
// manifest still describes it. The run-record suites hold every raw row once,
// in source order. Publish only through harness/scripts/publish-records.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { privateNames } from '../lib/leaks.mjs';
import { BENCH_ROOT } from '../lib/paths.mjs';
import { manifestFor, manifestProblems, publishedFiles, recordLeaks, validatePublished } from '../lib/published.mjs';
import { readJsonl } from '../lib/util.mjs';

const files = publishedFiles();
// Published before the publication script existed (scripts/scrub-results.mjs), so it has no manifest.
const LEGACY = ['records/fixtures/2026-11-29/results.jsonl'];
const SUITES = ['swebench-pro', 'swe-rebench', 'long', 'session', 'programbench'];

test('the published files include every suite, the judging councils and the selector calls', () => {
  for (const s of SUITES) assert.ok(files.includes(`records/${s}/results.jsonl`), s);
  assert.ok(files.some((f) => f.startsWith('records/judging/')));
  assert.ok(files.includes('analysis/model-selector-routing/results/calls.jsonl'));
});

test('every published record is valid against its schema', () => {
  const problems = files.flatMap((f) =>
    validatePublished(readJsonl(join(BENCH_ROOT, f), { strict: true })).map((p) => `${f}: ${p}`),
  );
  assert.deepEqual(problems.slice(0, 50), [], `${problems.length} problem(s)`);
});

test("no published record leaks (generic patterns; this machine's names and ORCHESTRATOR_BENCH_PRIVATE_NAMES)", () => {
  const { leaks, records } = recordLeaks(files, { names: privateNames() });
  assert.ok(records > 3000);
  assert.deepEqual(
    leaks.slice(0, 50).map((l) => `${l.file}: ${l.at}: ${l.why}`),
    [],
    `${leaks.length} leak(s)`,
  );
});

test('every published file but the legacy fixture study has a current manifest', () => {
  const problems = files.filter((f) => !LEGACY.includes(f)).flatMap((f) => manifestProblems(f));
  assert.deepEqual(problems, []);
});

test('run-record suites: every source line once, in order, rows in equal rows out, run_id occurrences consistent', () => {
  for (const s of [...SUITES, 'fixtures/2026-11-29-h2h']) {
    const f = `records/${s}/results.jsonl`;
    const recs = readJsonl(join(BENCH_ROOT, f), { strict: true });
    const m = manifestFor(f);
    assert.equal(m.rows_in, m.rows_out, f);
    const sourceOf = (machine, path) => `${machine} ${path}`;
    assert.deepEqual(
      recs.map((r) => sourceOf(r.provenance.machine, r.provenance.source)),
      m.sources.flatMap((x) => Array(x.rows).fill(sourceOf(x.machine, x.path))),
      `${f}: sources in order`,
    );
    for (const { machine, path } of m.sources) {
      const lines = recs
        .filter((r) => r.provenance.machine === machine && r.provenance.source === path)
        .map((r) => r.provenance.line);
      assert.deepEqual(
        lines,
        [...lines].sort((a, b) => a - b),
        `${f}: source order`,
      );
      assert.equal(new Set(lines).size, lines.length, `${f}: each line once`);
    }
    const n = new Map();
    for (const r of recs) {
      n.set(r.run_id, (n.get(r.run_id) ?? 0) + 1);
      assert.equal(r.provenance.occurrence, n.get(r.run_id), `${f}: ${r.run_id} occurrence`);
    }
    for (const r of recs) assert.equal(r.provenance.occurrences, n.get(r.run_id), `${f}: ${r.run_id} occurrences`);
  }
});

test('SWE-bench Pro: hard51 agrees with tasks/sets/hard-51.json; SWE-rebench and long rows carry the corrected label and the original', () => {
  const h51 = new Set(JSON.parse(readFileSync(join(BENCH_ROOT, 'tasks', 'sets', 'hard-51.json'), 'utf8')).tasks);
  const sbp = readJsonl(join(BENCH_ROOT, 'records/swebench-pro/results.jsonl'), { strict: true });
  assert.deepEqual(
    sbp.filter((r) => r.hard51 !== h51.has(r.task)).map((r) => r.run_id),
    [],
  );
  const reb = readJsonl(join(BENCH_ROOT, 'records/swe-rebench/results.jsonl'), { strict: true });
  assert.ok(reb.every((r) => r.benchmark.name === 'swe-rebench'));
  // The runner writes the right label itself since the harness fix that preceded the Opus 5.6 runs.
  const labelled = (r) =>
    /^workspaces\/(opus56(-grid)?|agy-varying14|agy-neon-medium|fable-pairs|opus56-sonnet56|astra63-screen|astra63-sol62|astra63-haiku55-screen|opus56-luna6-screen|openai-shortlist|opus56-haiku55|mix-screens|fable-luna|agy-rest30)\/reb-results(-quota)?\.jsonl$/.test(
      r.provenance.source,
    );
  assert.ok(
    reb.every((r) =>
      labelled(r) ? !r.provenance.original?.benchmark : r.provenance.original?.benchmark?.name === 'swebench-pro-v2',
    ),
  );
  assert.ok(sbp.every((r) => r.benchmark.name === 'swebench-pro-v2' && !r.provenance.original));
  const long = readJsonl(join(BENCH_ROOT, 'records/long/results.jsonl'), { strict: true });
  assert.ok(
    long.every(
      (r) =>
        r.benchmark.name === 'orchestrator-bench-long' &&
        r.provenance.original?.benchmark?.name === 'swebench-pro-v2' &&
        r.provenance.original.benchmark.commit === r.benchmark.commit,
    ),
  );
  const session = readJsonl(join(BENCH_ROOT, 'records/session/results.jsonl'), { strict: true });
  assert.ok(
    session.every((r) => r.benchmark.name === 'sbp-sessions' && !r.provenance.original),
    'session rows were written with their own label and are not relabelled',
  );
});
