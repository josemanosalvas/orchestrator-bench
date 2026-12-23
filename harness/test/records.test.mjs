// Published result records: every one is a valid result@1 record and passes
// the publication scrub. (Simulated records are validated in e2e.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXTENSION_DIR_ENV, EXTENSION_REPO } from '../lib/extension.mjs';
import { publishedRecords } from '../lib/pins.mjs';
import { validateRecord } from '../lib/record-schemas.mjs';
import { validateResult } from '../lib/result-schema.mjs';
import { parseJsonl, readJsonl } from '../lib/util.mjs';
import { BENCH_ROOT } from '../lib/paths.mjs';
import { HARNESS_REPO, runVersions } from '../swebench/versions.mjs';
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
  assert.throws(
    () => scrubJsonl(torn),
    /line 2 is not JSON/,
    'publication refuses a torn line instead of dropping the record',
  );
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
  const broken = (rec, f) => {
    const c = structuredClone(rec);
    f(c);
    return validateResult(c).join('\n');
  };
  assert.match(
    broken(t3, (c) => {
      delete c.rules.common.handoffs;
    }),
    /rules\.common\.handoffs: missing/,
  );
  assert.match(
    broken(t3, (c) => {
      c.rules.common.edits_before_first_handoff = 'x';
    }),
    /rules\.common\.edits_before_first_handoff: not a count or null/,
  );
  assert.match(
    broken(t3, (c) => {
      c.rules.common.eval_internals_by_phase = null;
    }),
    /eval_internals_by_phase: not an object/,
  );
  assert.match(
    broken(t3, (c) => {
      delete c.usage.availability.cache_read;
    }),
    /usage\.availability\.cache_read: missing/,
  );
  assert.match(
    broken(t3, (c) => {
      delete c.usage.by_model_phase[0].calls;
    }),
    /by_model_phase\[0\]\.calls: not a count/,
  );
  assert.match(
    broken(t3, (c) => {
      delete c.tests.hidden.cancelled;
    }),
    /tests\.hidden\.cancelled: not a count/,
  );
  assert.match(
    broken(t3, (c) => {
      delete c.runner.logs_found;
    }),
    /runner\.logs_found: missing/,
  );
  assert.match(
    broken(pi, (c) => {
      delete c.runner.loop;
    }),
    /runner\.loop: missing/,
  );
  assert.match(
    broken(pi, (c) => {
      delete c.variant.bash_guard;
    }),
    /variant\.bash_guard: missing/,
  );
  assert.match(
    broken(pi, (c) => {
      c.variant.planner_prompt = { sha256: null };
    }),
    /variant\.planner_prompt: not \{ custom, sha256 \}/,
  );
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
  const root = mkdtempSync(join(tmpdir(), 'pe-versions-'));
  try {
    const ext = join(root, 'extensions', 'plan-execute');
    mkdirSync(join(ext, 'prompts', 'bash-guard'), { recursive: true });
    mkdirSync(join(root, 'skills', 'plan-execute'), { recursive: true });
    writeFileSync(join(ext, 'index.ts'), '');
    writeFileSync(join(ext, 'prompts', 'planner.md'), 'Plan.\n  {{bash_guard}}\n');
    writeFileSync(join(ext, 'prompts', 'executor.md'), 'Execute.\n');
    writeFileSync(join(ext, 'prompts', 'bash-guard', 'allowlist.md'), 'Only reads.\n');
    writeFileSync(join(ext, 'prompts', 'bash-guard', 'off.md'), 'Anything.\n');
    writeFileSync(join(root, 'skills', 'plan-execute', 'SKILL.md'), 'Skill.\n');
    for (const args of [
      ['init', '-q'],
      ['add', '.'],
      ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'x'],
    ]) {
      assert.equal(spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' }).status, 0);
    }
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

test('versions: HARNESS_REPO and EXTENSION_REPO are what the schema accepts', () => {
  assert.equal(splitVersions().harness.repo, HARNESS_REPO);
  assert.equal(splitVersions().extension.repo, EXTENSION_REPO);
});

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
  for (const key of Object.keys(BASES)) {
    assert.match(
      problemsOf(key, (v) => {
        v.harness.extra = 1;
      }),
      /versions\.harness\.extra: unknown field/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.extra = 'x';
      }),
      /versions\.extension\.extra: unknown field/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.prompts.extra = {};
      }),
      /prompts\.extra: unknown field/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.skill.extra = 'a'.repeat(64);
      }),
      /skill\.extra: unknown field/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.repo = { commit: v.harness.commit, dirty: false };
      }),
      /versions\.repo: unknown field/,
      'mixed layouts',
    );
    assert.match(
      problemsOf(key, (v) => {
        v.harness.repo = '/opt/orchestrator-bench';
      }),
      /versions\.harness\.repo: .* is not one of "orchestrator-bench"/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.repo = 'host.example';
      }),
      /versions\.extension\.repo: /,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.harness.commit = 'main';
      }),
      /versions\.harness\.commit: "main" is not sha1/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.prompts.files['planner.md'] = 'not-a-hash';
      }),
      /prompts\.files\.planner\.md: "not-a-hash" is not sha256/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.prompts.executor = 'ABC';
      }),
      /prompts\.executor: /,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.prompts.planner.allowlist = '/opt/x';
      }),
      /prompts\.planner\.allowlist: .* is not sha256/,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.skill['SKILL.md'] = 'f'.repeat(63);
      }),
      /skill\.SKILL\.md: /,
    );
    assert.match(
      problemsOf(key, (v) => {
        v.extension.prompts.files = [];
      }),
      /prompts\.files: not an object/,
    );
  }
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
