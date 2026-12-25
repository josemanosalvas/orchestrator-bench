// Publication scrub: drops runner.thread, keeps everything else, and refuses
// records that carry paths, addresses, ids, local names or long text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findLeaks, scrubJsonl, scrubRecord } from '../scripts/scrub-results.mjs';
import { cleanEnv } from '../lib/util.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'scrub-results.mjs');
const rec = (extra = {}) => ({
  schema: 'plan-execute-evals/result@1',
  run_id: 'bytefmt-base-cc-r1',
  fixture: 'bytefmt',
  arm: 'base-cc',
  started_at: '2026-11-29T16:10:25.130Z',
  pass: true,
  checks: { scope_allowlist: { pass: true, detail: '3 path(s)' } },
  scope: { touched: ['src/format.js'] },
  runner: { harness: 't3', thread: '80df556e9924', exit: 'done', models_in_log: ['claude-opus-5-5'] },
  ...extra,
});

test('drops runner.thread and leaves every other field as it was', () => {
  const r = rec();
  const out = scrubRecord(r);
  assert.equal('thread' in out.runner, false);
  assert.equal(r.runner.thread, '80df556e9924', 'input is not modified');
  const { thread, ...runner } = r.runner;
  assert.deepEqual(out, { ...r, runner });
});

test("drops the run directory's hash from the prompt fingerprint and its updates", () => {
  const prompt = {
    sections: { tools: 'aaaaaaaaaaaa', cwd: 'bbbbbbbbbbbb' },
    updates: [{ phase: 'planner', sections: { cwd: 'cccccccccccc', rules: 'dddddddddddd' } }, { phase: 'executor' }],
  };
  assert.deepEqual(scrubRecord(rec({ runner: { harness: 'pi', prompt } })).runner.prompt, {
    sections: { tools: 'aaaaaaaaaaaa' },
    updates: [{ phase: 'planner', sections: { rules: 'dddddddddddd' } }, { phase: 'executor' }],
  });
});

test('a record without a runner block passes through', () => {
  const { runner, ...r } = rec();
  assert.deepEqual(scrubRecord(r), r);
});

test('a clean record has no leaks', () => {
  assert.deepEqual(findLeaks(scrubRecord(rec()), { names: ['someuser', 'somehost'] }), []);
});

test('flags absolute paths, e-mail addresses, UUIDs, local names and long strings, in values and keys', () => {
  const cases = [
    [{ scope: { touched: ['/Users/someone/run/src/a.js'] } }, 'absolute path'],
    [{ note: 'see ~/.cache/x' }, 'absolute path'],
    [{ note: 'C:\\Users\\x' }, 'absolute path'],
    [{ note: 'mail a.b@example.org' }, 'e-mail address'],
    [{ note: '123e4567-e89b-12d3-a456-426614174000' }, 'UUID'],
    [{ note: 'ran on SomeHost' }, 'local user or host name'],
    [{ 'someuser/run': 1 }, 'local user or host name'],
    [{ note: 'x'.repeat(201) }, 'string longer than 200 characters'],
  ];
  for (const [extra, why] of cases) {
    const leaks = findLeaks(rec(extra), { names: ['someuser', 'somehost'] });
    assert.ok(
      leaks.some((l) => l.why === why),
      `${JSON.stringify(extra).slice(0, 60)} -> ${why}`,
    );
  }
});

test('run-relative paths, ISO times and ratios are not flagged', () => {
  const r = rec({ detail: '18 / 24 lines', ts: '2026-11-29T17:14:57.355Z', touched: ['test/config.test.js'] });
  assert.deepEqual(findLeaks(r, { names: [] }), []);
});

test('a local name counts as a whole token only: on a machine whose user is runner, pi-runner.md and the runner block pass', () => {
  const names = ['runner', 'fv-az12-345'];
  const clean = rec({
    touched: ['evals/docs/pi-runner.md', 'test_runner.js', 'runners.md'],
    ids: { 'bytefmt-base-cc-r1.runner': 1 },
  });
  assert.deepEqual(findLeaks(clean, { names }), []);
  for (const note of [
    '/home/runner/x',
    '/Users/Runner/x',
    'C:\\Users\\runner\\x',
    'runner@somehost',
    'ran on runner.',
    'fv-az12-345.local',
  ]) {
    const leaks = findLeaks(rec({ note }), { names });
    assert.ok(
      leaks.some((l) => l.why === 'local user or host name'),
      note,
    );
  }
  assert.ok(
    findLeaks(rec({ 'by runner': 1 }), { names }).some((l) => l.why === 'local user or host name'),
    'a key with the name in it',
  );
  assert.ok(
    findLeaks(rec({ note: 'runner' }), { names }).some((l) => l.why === 'local user or host name'),
    'a value that is the name alone',
  );
});

test('machine names shorter than three characters are ignored', () => {
  assert.deepEqual(findLeaks(rec(), { names: ['t3', 'pi'] }), []);
});

test('scrubJsonl returns no text when anything leaks', () => {
  const bad = JSON.stringify(rec({ note: '/srv/x' }));
  const r = scrubJsonl(`${JSON.stringify(rec())}\n${bad}\n`);
  assert.equal(r.text, null);
  assert.equal(r.leaks.length, 1);
});

test('CLI writes scrubbed records, and refuses to write when a record leaks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scrub-'));
  const input = join(dir, 'in.jsonl');
  const out = join(dir, 'out.jsonl');
  writeFileSync(input, JSON.stringify(rec()) + '\n');
  let r = spawnSync(process.execPath, [SCRIPT, input, '--out', out], { encoding: 'utf8', env: cleanEnv() });
  assert.equal(r.status, 0, r.stderr);
  const written = readFileSync(out, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
  assert.equal(written.length, 1);
  assert.equal('thread' in written[0].runner, false);

  const out2 = join(dir, 'out2.jsonl');
  writeFileSync(input, JSON.stringify(rec({ note: '/tmp/x/y' })) + '\n');
  r = spawnSync(process.execPath, [SCRIPT, input, '--out', out2], { encoding: 'utf8', env: cleanEnv() });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /absolute path/);
  assert.equal(existsSync(out2), false);
});
