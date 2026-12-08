// Published result records: every one is a valid result@1 record and passes
// the publication scrub. (Simulated records are validated in e2e.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publishedRecords } from '../lib/pins.mjs';
import { validateResult } from '../lib/result-schema.mjs';
import { parseJsonl } from '../lib/util.mjs';
import { findLeaks, scrubJsonl, scrubRecord } from '../scripts/scrub-results.mjs';

const records = publishedRecords();

test('published records: every record is a valid result@1 record', () => {
  assert.ok(records.length > 0);
  const problems = records.flatMap(validateResult);
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('published records: the scrub finds no leak and has nothing left to drop (publish only through scripts/scrub-results.mjs)', () => {
  const leaks = records.flatMap((r) => findLeaks(r).map((l) => `${l.at}: ${l.why}`));
  assert.deepEqual(leaks, [], leaks.join('\n'));
  const unscrubbed = records.filter((r) => JSON.stringify(scrubRecord(r)) !== JSON.stringify(r)).map((r) => r.run_id);
  assert.deepEqual(unscrubbed, [], 'records still carrying a field the scrub drops');
});

test('record schema: the validator names a missing field, a wrong type, an unknown field and an inconsistent pass', () => {
  const good = structuredClone(records[0]);
  assert.deepEqual(validateResult(good), []);
  const { checks: _, ...noChecks } = good;
  assert.match(validateResult(noChecks).join('\n'), /\.checks: missing/);
  assert.match(validateResult({ ...good, rep: 0 }).join('\n'), /\.rep: not a positive integer/);
  assert.match(validateResult({ ...good, extra_field: 1 }).join('\n'), /\.extra_field: unknown field/);
  assert.match(validateResult({ ...good, pass: !good.pass }).join('\n'), /\.pass: /);
  assert.match(validateResult({ ...good, void: 'other' }).join('\n'), /\.void: "other" is not null/);
  const zero = structuredClone(good);
  zero.usage.by_model_phase[0].cache_write = -1;
  assert.match(validateResult(zero).join('\n'), /cache_write: not a count or null/);
});

test('published records: a line that is not JSON fails the read, naming file and line; provider logs still skip a torn line', () => {
  const torn = `${JSON.stringify(records[0])}\n{"schema": "plan-execute-evals/result@1", "run_id"\n`;
  assert.deepEqual(parseJsonl(torn).length, 1, 'lenient by default (logs being written)');
  assert.throws(() => parseJsonl(torn, { strict: true }), /line 2 is not JSON/);
  assert.throws(() => scrubJsonl(torn), /line 2 is not JSON/, 'publication refuses a torn line instead of dropping the record');
  const dir = mkdtempSync(join(tmpdir(), 'pe-records-'));
  try {
    mkdirSync(join(dir, '2026-01-01'));
    writeFileSync(join(dir, '2026-01-01', 'results.jsonl'), torn);
    assert.throws(() => publishedRecords(dir), /2026-01-01\/results\.jsonl: line 2 is not JSON/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('record schema: incomplete nested objects are named (rules, availability, usage rows, tests, runner, variant)', () => {
  const pi = structuredClone(records.find((r) => r.runner?.harness === 'pi' && r.variant));
  const t3 = structuredClone(records.find((r) => r.runner?.harness === 't3' && r.tests.hidden));
  assert.deepEqual([...validateResult(pi), ...validateResult(t3)], []);
  const broken = (rec, f) => { const c = structuredClone(rec); f(c); return validateResult(c).join('\n'); };
  assert.match(broken(t3, (c) => { delete c.rules.common.handoffs; }), /rules\.common\.handoffs: missing/);
  assert.match(broken(t3, (c) => { c.rules.common.edits_before_first_handoff = 'x'; }), /rules\.common\.edits_before_first_handoff: not a count or null/);
  assert.match(broken(t3, (c) => { c.rules.common.eval_internals_by_phase = null; }), /eval_internals_by_phase: not an object/);
  assert.match(broken(t3, (c) => { delete c.usage.availability.cache_read; }), /usage\.availability\.cache_read: missing/);
  assert.match(broken(t3, (c) => { delete c.usage.by_model_phase[0].calls; }), /by_model_phase\[0\]\.calls: not a count/);
  assert.match(broken(t3, (c) => { delete c.tests.hidden.cancelled; }), /tests\.hidden\.cancelled: not a count/);
  assert.match(broken(t3, (c) => { delete c.runner.logs_found; }), /runner\.logs_found: missing/);
  assert.match(broken(pi, (c) => { delete c.runner.loop; }), /runner\.loop: missing/);
  assert.match(broken(pi, (c) => { delete c.variant.bash_guard; }), /variant\.bash_guard: missing/);
  assert.match(broken(pi, (c) => { c.variant.planner_prompt = { sha256: null }; }), /variant\.planner_prompt: not \{ custom, sha256 \}/);
});
