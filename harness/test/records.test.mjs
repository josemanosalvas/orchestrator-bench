// Result records: the published fixture records carry nothing the publication
// scrub drops, and the schemas name what is wrong with a record. (Published
// files are validated in published-records.test.mjs, simulated records in
// e2e.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXTENSION_DIR_ENV } from '../lib/extension.mjs';
import { publishedFiles } from '../lib/published.mjs';
import { validateRecord } from '../lib/record-schemas.mjs';
import { validateResult } from '../lib/result-schema.mjs';
import { parseJsonl, readJsonl } from '../lib/util.mjs';
import { BENCH_ROOT } from '../lib/paths.mjs';
import { voidReason } from '../programbench/conduct.mjs';
import { buildRecord as buildPbRecord } from '../programbench/record.mjs';
import { buildSessionRecord } from '../swebench/session.mjs';
import { runVersions } from '../swebench/versions.mjs';
import { scrubJsonl, scrubRecord } from '../scripts/scrub-results.mjs';
import { fakeCheckout } from './helpers.mjs';

const records = publishedFiles()
  .filter((f) => f.startsWith('records/fixtures/'))
  .flatMap((f) => readJsonl(join(BENCH_ROOT, f), { strict: true }));

test('published records: the scrub has nothing left to drop in the fixture records', () => {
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
  assert.throws(
    () => scrubJsonl(torn),
    /line 2 is not JSON/,
    'publication refuses a torn line instead of dropping the record',
  );
  const dir = mkdtempSync(join(tmpdir(), 'pe-records-'));
  try {
    const file = join(dir, 'results.jsonl');
    writeFileSync(file, torn);
    assert.throws(() => readJsonl(file, { strict: true }), /results\.jsonl: line 2 is not JSON/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('record schema: incomplete nested objects are named (rules, availability, usage rows, tests, runner, variant)', () => {
  const pi = structuredClone(records.find((r) => r.runner?.harness === 'pi' && r.variant));
  const t3 = structuredClone(records.find((r) => r.runner?.harness === 't3' && r.tests.hidden));
  assert.deepEqual([...validateResult(pi), ...validateResult(t3)], []);
  const broken = (rec, f) => {
    const c = structuredClone(rec);
    f(c);
    return validateResult(c).join('\n');
  };
  for (const [rec, mutate, want] of [
    [t3, (c) => delete c.rules.common.handoffs, /rules\.common\.handoffs: missing/],
    [
      t3,
      (c) => (c.rules.common.edits_before_first_handoff = 'x'),
      /rules\.common\.edits_before_first_handoff: not a count or null/,
    ],
    [t3, (c) => (c.rules.common.eval_internals_by_phase = null), /eval_internals_by_phase: not an object/],
    [t3, (c) => delete c.usage.availability.cache_read, /usage\.availability\.cache_read: missing/],
    [t3, (c) => delete c.usage.by_model_phase[0].calls, /by_model_phase\[0\]\.calls: not a count/],
    [t3, (c) => delete c.tests.hidden.cancelled, /tests\.hidden\.cancelled: not a count/],
    [t3, (c) => delete c.runner.logs_found, /runner\.logs_found: missing/],
    [pi, (c) => delete c.runner.loop, /runner\.loop: missing/],
    [pi, (c) => delete c.variant.bash_guard, /variant\.bash_guard: missing/],
    [pi, (c) => (c.variant.planner_prompt = { sha256: null }), /variant\.planner_prompt: not \{ custom, sha256 \}/],
  ])
    assert.match(broken(rec, mutate), want);
});

// --- versions: the combined layout (published records) and the split one (runVersions) ---

const firstRecord = (suite) => readJsonl(join(BENCH_ROOT, 'records', suite, 'results.jsonl'), { strict: true })[0];
const BASES = {
  'sbp-result@1': firstRecord('swe-rebench'),
  'sbp-session@1': firstRecord('session'),
  'pb-result@1': firstRecord('programbench'),
};

/** What runVersions writes for a Pi run, from a git checkout laid out like the extension (the extension itself is not needed; git is). */
let splitOnce;
const splitVersions = () => structuredClone((splitOnce ??= buildSplitVersions()));
function buildSplitVersions() {
  const root = fakeCheckout();
  try {
    // The Pi binary is node itself: its version line is all `pi --version` is read for.
    return runVersions({ harness: 'pi', pi: process.execPath, env: { [EXTENSION_DIR_ENV]: root } });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const withVersions = (schemaKey, versions) => ({ ...structuredClone(BASES[schemaKey]), versions });
const problemsOf = (schemaKey, mutate) => {
  const v = splitVersions();
  mutate(v);
  return validateRecord(withVersions(schemaKey, v)).join('\n');
};

test('versions: what runVersions writes validates for each record schema; so does the old combined layout', () => {
  const v = splitVersions();
  assert.equal(v.extension.prompts.files['bash-guard/off.md'].length, 64, 'prompt files are keyed by relative path');
  for (const [key, base] of Object.entries(BASES)) {
    assert.ok(base.versions.repo, `${key}: the published record is the combined layout`);
    assert.deepEqual(validateRecord(base), [], `${key}: combined`);
    assert.deepEqual(validateRecord(withVersions(key, v)), [], `${key}: split`);
  }
});

test('versions: the split layout allows exactly the nulls the writers produce (no git, no extension, no program)', () => {
  const sbp = (v) => validateRecord(withVersions('sbp-result@1', v));
  const v = splitVersions();
  assert.deepEqual(sbp({ harness: null, extension: null }), [], 'T3 run outside git, without the extension');
  assert.deepEqual(sbp({ harness: v.harness, extension: null, t3: null }), [], 'program not installed');
  assert.deepEqual(sbp({ ...v, pi: null, antigravity: null }), []);
  assert.deepEqual(
    sbp({
      harness: { ...v.harness, dirty: null },
      extension: {
        ...v.extension,
        commit: null,
        dirty: null,
        skill: null,
        prompts: { files: {}, planner: null, executor: null },
      },
    }),
    [],
  );
  assert.match(sbp({ extension: null }).join('\n'), /versions\.harness: missing/);
  assert.match(sbp({ harness: null }).join('\n'), /versions\.extension: missing/);
  assert.match(
    sbp({ harness: { ...v.harness, commit: null }, extension: null }).join('\n'),
    /versions\.harness\.commit/,
    'a harness block exists only with a commit',
  );
});

test('versions: the split layout is closed (unknown keys, bad repo, bad hashes, paths) and cannot mix with the combined one', () => {
  const cases = [
    [(v) => (v.harness.extra = 1), /versions\.harness\.extra: unknown field/],
    [(v) => (v.extension.extra = 'x'), /versions\.extension\.extra: unknown field/],
    [(v) => (v.extension.prompts.extra = {}), /prompts\.extra: unknown field/],
    [(v) => (v.extension.skill.extra = 'a'.repeat(64)), /skill\.extra: unknown field/],
    [(v) => (v.repo = { commit: v.harness.commit, dirty: false }), /versions\.repo: unknown field/], // mixed layouts
    [
      (v) => (v.harness.repo = '/opt/orchestrator-bench'),
      /versions\.harness\.repo: .* is not one of "orchestrator-bench"/,
    ],
    [(v) => (v.extension.repo = 'host.example'), /versions\.extension\.repo: /],
    [(v) => (v.harness.commit = 'main'), /versions\.harness\.commit: "main" is not sha1/],
    [
      (v) => (v.extension.prompts.files['planner.md'] = 'not-a-hash'),
      /prompts\.files\.planner\.md: "not-a-hash" is not sha256/,
    ],
    [(v) => (v.extension.prompts.executor = 'ABC'), /prompts\.executor: /],
    [(v) => (v.extension.prompts.planner.allowlist = '/opt/x'), /prompts\.planner\.allowlist: .* is not sha256/],
    [(v) => (v.extension.skill['SKILL.md'] = 'f'.repeat(63)), /skill\.SKILL\.md: /],
    [(v) => (v.extension.prompts.files = []), /prompts\.files: not an object/],
  ];
  for (const key of Object.keys(BASES)) for (const [mutate, want] of cases) assert.match(problemsOf(key, mutate), want);
});

test('versions: prompts.files keys are plain relative paths; an absolute path, `..`, a space or an over-long key is refused', () => {
  const hash = 'a'.repeat(64);
  const key = (k) =>
    problemsOf('sbp-result@1', (v) => {
      v.extension.prompts.files = { [k]: hash };
    });
  for (const ok of ['planner.md', 'bash-guard/off.md', 'a/b/c/d.md']) assert.equal(key(ok), '', ok);
  for (const bad of [
    '/etc/passwd',
    '/opt/p.md',
    '../p.md',
    'a/../b.md',
    './p.md',
    'a/./b.md',
    'a//b.md',
    'a/',
    'a b.md',
    'C:\\p.md',
    'a\\b.md',
    '~/p.md',
    `${'a'.repeat(65)}.md`,
    `${'a/'.repeat(8)}b.md`,
    '',
  ]) {
    assert.match(key(bad), /is not a plain relative path/, JSON.stringify(bad));
  }
  // KEY itself is not loosened: a map elsewhere still refuses a slash.
  const rec = structuredClone(BASES['sbp-result@1']);
  rec.rules.common.eval_internals_by_phase = { 'a/b': 1 };
  assert.match(validateRecord(rec).join('\n'), /is not a plain key/);
});

test('versions: program versions are version strings, in both layouts only as the writers produce them', () => {
  for (const ok of ['1.7.0', '0.1.15-nightly.20261207.5851', 'v22.1.0'])
    assert.equal(
      problemsOf('sbp-result@1', (v) => {
        v.pi = ok;
      }),
      '',
      ok,
    );
  for (const bad of ['/opt/bin/pi 1.0', 'user@host', 'https://example.com/1', '', 'a\nb', 'x'.repeat(65), 7]) {
    assert.match(
      problemsOf('sbp-result@1', (v) => {
        v.pi = bad;
      }),
      /versions\.pi: /,
      JSON.stringify(bad),
    );
  }
  const old = structuredClone(BASES['sbp-result@1']);
  old.versions.pi = null;
  assert.match(
    validateRecord(old).join('\n'),
    /versions\.pi: null is not str/,
    'the combined layout is as strict as before',
  );
});

test('record schema: records without a grade validate as the runners build them', () => {
  const pb = BASES['pb-result@1'];
  const ungraded = {
    ...pb,
    ...buildPbRecord({
      manifest: { runId: pb.run_id, limits: pb.limits },
      task: { ...pb, id: pb.task },
      benchmark: pb.benchmark,
      armDef: { id: pb.arm },
      timing: pb,
      submission: null,
      grade: { score: null, error: 'not graded', grader_exit: null, duration_ms: 0, timed_out: false },
      usage: [],
      runner: pb.runner,
    }),
  };
  delete ungraded.variant;
  assert.deepEqual(validateRecord(ungraded), [], 'ProgramBench, ended with its scout');

  const base = BASES['sbp-session@1'];
  const stats = { files: 0, added: 0, removed: 0, bytes: 0, sha256: 'a'.repeat(64) };
  const unchanged = {
    ...base,
    ...buildSessionRecord({
      manifest: { runId: base.run_id, baseTree: 't', baseDirty: false },
      task: { id: base.task, repo: base.repo },
      session: { kind: base.kind, turns: [{ check: 'x' }] },
      sbpCommit: base.benchmark.commit,
      armDef: { id: base.arm },
      mode: base.user,
      run: base,
      turns: [
        {
          ...base.turns[0],
          script_index: 0,
          done_reason: null,
          snapshot: { tree: 't', stats },
          replay: null,
          usage: [],
        },
      ],
      usage: [],
      runner: base.runner,
    }),
  };
  assert.deepEqual(validateRecord(unchanged), [], 'a session that changed nothing');
});

test('record schema: every void reason of the ProgramBench runner is known, and an inherited name is still an unknown field', () => {
  const pb = BASES['pb-result@1'];
  const common = { eval_internals_access: 0 };
  for (const rules of [
    { common, web_calls: 1 },
    { common, conduct: { host_network: 1 } },
    { common, conduct: { host_container: 1 } },
  ])
    assert.deepEqual(validateRecord({ ...pb, void: voidReason(rules) }), []);
  assert.match(validateRecord({ ...pb, toString: 'free text' }).join(), /toString: unknown field/);
});
