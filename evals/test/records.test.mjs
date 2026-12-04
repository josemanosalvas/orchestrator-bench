// Published result records: every one is a valid result@1 record and passes
// the publication scrub. (Simulated records are validated in e2e.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishedRecords } from '../lib/pins.mjs';
import { validateResult } from '../lib/result-schema.mjs';
import { findLeaks, scrubRecord } from '../scripts/scrub-results.mjs';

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
