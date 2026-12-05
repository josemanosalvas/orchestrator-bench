// Facts the root README restates from code and config. Each check names the
// sentence or section it reads; when the README, the section or the sentence
// is missing, the check fails naming what it expected (no silent skip), and
// what is there must agree with its source, named in each test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_DIR, EVALS_ROOT } from '../lib/paths.mjs';
import { REPO_ROOT } from '../lib/pins.mjs';
import { requireDoc, requireSection } from '../lib/markdown.mjs';
import { loadArms } from '../lib/arms.mjs';

const README = requireDoc(join(REPO_ROOT, 'README.md'));
const arms = JSON.parse(readFileSync(join(CONFIG_DIR, 'arms.json'), 'utf8'));
const cfg = loadArms(undefined, { armsFile: null });
const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
const evalsPkg = JSON.parse(readFileSync(join(EVALS_ROOT, 'package.json'), 'utf8'));
const minNode = (pkg) => /(\d+\.\d+)(?:\.0)?$/.exec(pkg.engines.node.replace(/^>=\s*/, ''))[1];

/** Docs that are kept and read by people or agents; each must exist. */
const KEPT_DOCS = ['README.md', 'docs/pi-extension.md', 'AGENTS.md', 'evals/docs/t3-runbook.md', 'evals/results/2026-11-29/NOTES.md'];

test('kept docs: README.md, docs/pi-extension.md, AGENTS.md, evals/docs/t3-runbook.md and evals/results/2026-11-29/NOTES.md exist', () => {
  const missing = KEPT_DOCS.filter((p) => !existsSync(join(REPO_ROOT, p)));
  assert.deepEqual(missing, [], `missing doc(s): ${missing.join(', ')}`);
});

test('versions: Pi and Node versions in the README match package.json', () => {
  const pi = rootPkg.devDependencies['@earendil-works/pi-coding-agent'];
  const checks = [
    [/\bPi (\d+\.\d+\.\d+)/g, [pi], 'package.json devDependencies'],
    [/needs Node (\d+\.\d+) or later/g, [minNode(rootPkg)], 'package.json engines'],
    [/Pi extension: Pi [\d.]+ \(`@earendil-works\/pi-coding-agent`\) and Node (\d+\.\d+) or later/g, [minNode(rootPkg)], 'package.json engines'],
    [/plain Node \((\d+\.\d+) or later\)/g, [minNode(evalsPkg)], 'evals/package.json engines'],
    [/Benchmark: Node (\d+\.\d+) or later/g, [minNode(evalsPkg)], 'evals/package.json engines'],
  ];
  for (const [re, want, src] of checks) {
    const matches = [...README.matchAll(re)];
    assert.ok(matches.length > 0, `README.md: no sentence matching ${re} (the check reads it; restore the sentence or change the check)`);
    for (const m of matches) assert.deepEqual(m.slice(1), want, `README.md says "${m[0]}"; ${src} gives ${want}`);
  }
});

test('arms: model ids, effort and thinking levels in the README arm list match config/arms.json', () => {
  const results = requireSection(README, 'Results', 'README.md');
  const listed = new Map([...results.matchAll(/^- `([a-z0-9-]+)`: (.*)$/gm)].filter((m) => cfg.arms.some((a) => a.id === m[1])).map((m) => [m[1], m[2]]));
  assert.deepEqual([...listed.keys()].sort(), cfg.arms.map((a) => a.id).sort(), 'README.md, Results: the arm list ("- `<arm>`: ...") must have one line per arm in config/arms.json');
  for (const [armId, text] of listed) {
    const arm = cfg.arms.find((a) => a.id === armId);
    const target = arms.t3?.targets?.[arm.id];
    const own = [arm.planner?.id, arm.executor?.id, target?.model].filter(Boolean);
    let seen = 0;
    for (const [, id, kind, level] of text.matchAll(/`([a-z0-9][a-z0-9.-]*-[a-z0-9.-]+)`(?:, (effort|thinking) (\w+))?/g)) {
      if (!Object.values(arms.models).some((x) => x.id === id) && !Object.values(arms.t3?.targets ?? {}).some((x) => x.model === id)) continue;
      seen++;
      assert.ok(own.includes(id), `README.md: arm ${arm.id} names model ${id}; config/arms.json gives ${own.join(', ')}`);
      if (kind === 'thinking' && arm.harness === 'pi') assert.equal(level, id === arm.planner.id ? arms.pi.plannerThinking : arms.pi.executorThinking, `README.md: ${arm.id} ${id} thinking`);
      if (kind === 'effort' && target && id === target.model) assert.equal(level, target.options.effort, `README.md: ${arm.id} ${id} effort`);
    }
    assert.ok(seen > 0, `README.md: the line for arm ${arm.id} names none of its models (${own.join(', ')})`);
  }
});
