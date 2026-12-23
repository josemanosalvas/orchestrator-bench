// Docs that must exist, and facts the fixture study's report restates from
// config. Each check names the section it reads; when the report or the
// section is missing, the check fails naming what it expected (no silent skip),
// and what is there must agree with its source, named in each test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_DIR } from '../lib/paths.mjs';
import { REPO_ROOT } from '../lib/pins.mjs';
import { requireDoc, requireSection } from '../lib/markdown.mjs';
import { loadArms } from '../lib/arms.mjs';

const REPORT_FILE = 'docs/reports/2026-11-29-fixture-study/README.md';
const REPORT = requireDoc(join(REPO_ROOT, REPORT_FILE));
const arms = JSON.parse(readFileSync(join(CONFIG_DIR, 'arms.json'), 'utf8'));
const cfg = loadArms(undefined, { armsFile: null });

/** Docs that are kept and read by people or agents; each must exist. */
const KEPT_DOCS = [
  'docs/guides/t3-runs.md',
  'docs/reports/2026-11-29-fixture-study/README.md',
  'docs/reports/2026-11-29-fixture-study/NOTES.md',
  'docs/reports/2026-11-29-fixture-study/results.md',
  'docs/reports/2026-12-07-larger-tasks/README.md',
];

test('kept docs: the T3 runs guide and the dated reports exist', () => {
  const missing = KEPT_DOCS.filter((p) => !existsSync(join(REPO_ROOT, p)));
  assert.deepEqual(missing, [], `missing doc(s): ${missing.join(', ')}`);
});

test("arms: model ids, effort and thinking levels in the fixture report's arm list match config/arms.json", () => {
  const results = requireSection(REPORT, 'Results', REPORT_FILE);
  const listed = new Map(
    [...results.matchAll(/^- `([a-z0-9-]+)`: (.*)$/gm)]
      .filter((m) => cfg.arms.some((a) => a.id === m[1]))
      .map((m) => [m[1], m[2]]),
  );
  assert.deepEqual(
    [...listed.keys()].sort(),
    cfg.arms.map((a) => a.id).sort(),
    `${REPORT_FILE}, Results: the arm list ("- \`<arm>\`: ...") must have one line per arm in config/arms.json`,
  );
  for (const [armId, text] of listed) {
    const arm = cfg.arms.find((a) => a.id === armId);
    const target = arms.t3?.targets?.[arm.id];
    const own = [arm.planner?.id, arm.executor?.id, target?.model].filter(Boolean);
    let seen = 0;
    for (const [, id, kind, level] of text.matchAll(
      /`([a-z0-9][a-z0-9.-]*-[a-z0-9.-]+)`(?:, (effort|thinking) (\w+))?/g,
    )) {
      if (
        !Object.values(arms.models).some((x) => x.id === id) &&
        !Object.values(arms.t3?.targets ?? {}).some((x) => x.model === id)
      )
        continue;
      seen++;
      assert.ok(
        own.includes(id),
        `${REPORT_FILE}: arm ${arm.id} names model ${id}; config/arms.json gives ${own.join(', ')}`,
      );
      if (kind === 'thinking' && arm.harness === 'pi')
        assert.equal(
          level,
          id === arm.planner.id ? arms.pi.plannerThinking : arms.pi.executorThinking,
          `${REPORT_FILE}: ${arm.id} ${id} thinking`,
        );
      if (kind === 'effort' && target && id === target.model)
        assert.equal(level, target.options.effort, `${REPORT_FILE}: ${arm.id} ${id} effort`);
    }
    assert.ok(seen > 0, `${REPORT_FILE}: the line for arm ${arm.id} names none of its models (${own.join(', ')})`);
  }
});

test('extension pin: every document that clones the extension checks out the commit CI pins', () => {
  const WORKFLOW = '.github/workflows/check.yml';
  const pin = readFileSync(join(REPO_ROOT, WORKFLOW), 'utf8').match(/^ +EXTENSION_COMMIT: ([0-9a-f]{40})$/m)?.[1];
  assert.ok(pin, `${WORKFLOW}: expected a line "EXTENSION_COMMIT: <40 hex digits>"`);
  const docs = [
    'README.md',
    'CONTRIBUTING.md',
    ...readdirSync(join(REPO_ROOT, 'docs'), { recursive: true })
      .filter((p) => p.endsWith('.md'))
      .map((p) => join('docs', p)),
  ];
  const problems = [];
  let clones = 0;
  for (const doc of docs) {
    const lines = readFileSync(join(REPO_ROOT, doc), 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!/^git clone \S*\/pi-orchestrator-mode(\.git)? /.test(line)) return;
      clones++;
      const want = `git -C ../pi-orchestrator-mode checkout ${pin}`;
      if (lines[i + 1] !== want)
        problems.push(`${doc}:${i + 2}: expected "${want}" after the clone, found "${lines[i + 1]}"`);
    });
  }
  assert.ok(clones > 0, 'no document clones the extension; this check reads nothing');
  assert.deepEqual(
    problems,
    [],
    `a document clones the extension without checking out EXTENSION_COMMIT of ${WORKFLOW}:\n${problems.join('\n')}`,
  );
});
