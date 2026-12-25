// Facts the documents restate: the fixture study's report from config, and the
// extension commit from the CI workflow. Each check names the section it reads;
// when the report or the section is missing, the check fails naming what it
// expected (no silent skip), and what is there must agree with its source, named
// in each test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../lib/paths.mjs';
import { requireDoc, requireSection } from '../lib/markdown.mjs';
import { loadArms } from '../lib/arms.mjs';

const REPORT_FILE = 'docs/reports/2026-11-29-fixture-study/README.md';
const REPORT = requireDoc(join(BENCH_ROOT, REPORT_FILE));
const cfg = loadArms(undefined, { armsFile: null });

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
    const target = cfg.t3?.targets?.[arm.id];
    const own = [arm.planner?.id, arm.executor?.id, target?.model].filter(Boolean);
    const seen = new Set();
    for (const [, id, kind, level] of text.matchAll(
      /`([a-z0-9][a-z0-9.-]*-[a-z0-9.-]+)`(?:, (effort|thinking) (\w+))?/g,
    )) {
      if (
        !Object.values(cfg.models).some((x) => x.id === id) &&
        !Object.values(cfg.t3?.targets ?? {}).some((x) => x.model === id)
      )
        continue;
      seen.add(id);
      assert.ok(
        own.includes(id),
        `${REPORT_FILE}: arm ${arm.id} names model ${id}; config/arms.json gives ${own.join(', ')}`,
      );
      if (kind === 'thinking' && arm.harness === 'pi')
        assert.equal(
          level,
          id === arm.planner.id ? cfg.pi.plannerThinking : cfg.pi.executorThinking,
          `${REPORT_FILE}: ${arm.id} ${id} thinking`,
        );
      if (kind === 'effort' && target && id === target.model)
        assert.equal(level, target.options.effort, `${REPORT_FILE}: ${arm.id} ${id} effort`);
    }
    assert.deepEqual([...seen].sort(), [...new Set(own)].sort(), `${REPORT_FILE}: the models of arm ${arm.id}`);
  }
});

test('extension pin: every document that clones the extension checks out the commit CI pins', () => {
  const WORKFLOW = '.github/workflows/check.yml';
  const pin = readFileSync(join(BENCH_ROOT, WORKFLOW), 'utf8').match(/^ +EXTENSION_COMMIT: ([0-9a-f]{40})$/m)?.[1];
  assert.ok(pin, `${WORKFLOW}: expected a line "EXTENSION_COMMIT: <40 hex digits>"`);
  const docs = [
    'README.md',
    'CONTRIBUTING.md',
    ...readdirSync(join(BENCH_ROOT, 'docs'), { recursive: true })
      .filter((p) => p.endsWith('.md'))
      .map((p) => join('docs', p)),
  ];
  const problems = [];
  let clones = 0;
  for (const doc of docs) {
    const lines = readFileSync(join(BENCH_ROOT, doc), 'utf8').split('\n');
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
