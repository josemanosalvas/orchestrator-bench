// Facts the docs restate from code, config and the published records. A doc
// may be silent but not wrong: a file or sentence that is absent is skipped;
// one that is present must agree with its source, named in each test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_DIR, EVALS_ROOT } from '../lib/paths.mjs';
import { REPO_ROOT, publishedRecords } from '../lib/pins.mjs';
import { readDoc, section } from '../lib/markdown.mjs';
import { PI_ENV_REMOVED } from '../lib/pi-runner.mjs';
import { partitionAll } from '../lib/render.mjs';
import { listFixtures } from '../lib/fixtures.mjs';
import { loadArms } from '../lib/arms.mjs';

const doc = (...p) => readDoc(join(REPO_ROOT, ...p));
const DOCS = {
  readme: ['README.md'],
  evals: ['evals', 'README.md'],
  piRunner: ['evals', 'docs', 'pi-runner.md'],
  design: ['evals', 'fixtures', 'feedpoll', 'DESIGN.md'],
};
const records = publishedRecords();
const { current: counted } = partitionAll(records);
const arms = JSON.parse(readFileSync(join(CONFIG_DIR, 'arms.json'), 'utf8'));
const cfg = loadArms(undefined, { armsFile: null });
const rootPkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
const evalsPkg = JSON.parse(readFileSync(join(EVALS_ROOT, 'package.json'), 'utf8'));
const minNode = (pkg) => /(\d+\.\d+)(?:\.0)?$/.exec(pkg.engines.node.replace(/^>=\s*/, ''))[1];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n) => WORDS[n] ?? String(n);
const same = (xs) => (xs.every((v) => v === xs[0]) ? xs[0] : `differs: ${xs.join('/')}`);

/** Every match of `re` in the doc must capture `expect()`; no match: skipped. */
function claim(t, key, re, expect, source) {
  const md = doc(...DOCS[key]);
  const matches = md ? [...md.matchAll(re)] : [];
  if (!matches.length) return t.skip(`not in ${DOCS[key].join('/')}`);
  const want = expect(matches);
  for (const m of matches) assert.deepEqual(m.slice(1), want, `${DOCS[key].join('/')} says "${m[0]}"; ${source} gives ${want.join(', ')}`);
}

test('pi-runner.md, Isolation: the environment variables named as removed are exactly those piEnv removes', (t) => {
  const md = doc(...DOCS.piRunner);
  const bullet = md && /^- \*\*Environment\*\*:[\s\S]*?(?=\n- |\n\n|(?![\s\S]))/m.exec(md)?.[0];
  if (!bullet) return t.skip('no Environment bullet in evals/docs/pi-runner.md');
  const named = [...bullet.matchAll(/`([A-Z][A-Z0-9_]*\*?)`/g)].map((m) => m[1]).sort();
  const removed = [...PI_ENV_REMOVED.prefixes.map((p) => `${p}*`), ...PI_ENV_REMOVED.names].sort();
  assert.deepEqual(named, removed, 'evals/docs/pi-runner.md must name every variable PI_ENV_REMOVED (lib/pi-runner.mjs) lists, and no other');
});

test('evals README, Run protocol: runs per cell, cells, fixtures and arms', (t) => {
  claim(t, 'evals', /N = (\d+) (?:pilot|runs? per cell) over all (\d+) cells \((\d+) fixtures x (\d+) arms\)/g, () => {
    const cells = new Map();
    for (const r of counted) cells.set(`${r.fixture}/${r.arm}`, (cells.get(`${r.fixture}/${r.arm}`) ?? 0) + 1);
    const fixtures = listFixtures().length;
    const n = cfg.arms.length;
    return [String(same([...cells.values()])), String(fixtures * n), String(fixtures), String(n)];
  }, 'the counted published records, fixtures/ and config/arms.json');
});

test('evals README, Results: the published records counted and superseded in results/2026-11-29/', (t) => {
  claim(t, 'evals', /\((\d+) records\), the counted runs are the (\d+) T3\s+records except the (\w+) of the earlier skill text \(`skill_version` 0\) and the\s+(\d+) Pi runs re-run on 2026-12-03[\s\S]*?: (\d+) `base-pi` and (\d+) `ext-pi` with planner prompt\s+version 2\. The (\d+) earlier Pi runs[\s\S]*?the (\d+) `ext-pi` runs with prompt version 1 and the (\w+)\s+earlier `skill-t3` runs/g, () => {
    const t3 = records.filter((r) => r.runner?.harness === 't3');
    const pi = records.filter((r) => r.runner?.harness === 'pi');
    const piCounted = pi.filter((r) => counted.includes(r));
    const skill0 = t3.filter((r) => r.skill_version === 0).length;
    const v1 = pi.filter((r) => r.arm === 'ext-pi' && r.variant?.prompt_version == null).length;
    return [records.length, t3.length, word(skill0), piCounted.length, ...['base-pi', 'ext-pi'].map((a) => piCounted.filter((r) => r.arm === a).length), pi.length - piCounted.length - v1, v1, word(skill0)].map(String);
  }, 'results/2026-11-29/results.jsonl');
});

test('feedpoll DESIGN.md, matcher limits: the number of published runs read by hand', (t) => {
  claim(t, 'design', /every published\s+(T3\s+)?`feedpoll`\s+run\s+\(the\s+(\w+)\s+archived\s+cells\s+of\s+2026-11-29\)[^:]*:\s+two\s+reviewers\s+and\s+two\s+fix\s+rounds\s+each\s+read\s+all\s+(\w+),[\s\S]*?The\s+matcher\s+agrees\s+on\s+all\s+(\w+)\./g, (ms) => {
    const fp = records.filter((r) => r.fixture === 'feedpoll' && (!ms[0][1] || r.runner?.harness === 't3'));
    return [ms[0][1], word(fp.length), word(fp.length), word(fp.length)];
  }, 'the published feedpoll records');
});

test('versions: Pi and Node versions in the README and the evals README match package.json', (t) => {
  const pi = rootPkg.devDependencies['@earendil-works/pi-coding-agent'];
  const checks = [
    ['readme', /\bPi (\d+\.\d+\.\d+)/g, () => [pi], 'package.json devDependencies'],
    ['readme', /needs Node (\d+\.\d+) or later/g, () => [minNode(rootPkg)], 'package.json engines'],
    ['readme', /Pi extension: Pi [\d.]+ \(`@earendil-works\/pi-coding-agent`\) and Node (\d+\.\d+) or later/g, () => [minNode(rootPkg)], 'package.json engines'],
    ['readme', /plain Node \((\d+\.\d+) or later\)/g, () => [minNode(evalsPkg)], 'evals/package.json engines'],
    ['readme', /Benchmark: Node (\d+\.\d+) or later/g, () => [minNode(evalsPkg)], 'evals/package.json engines'],
    ['evals', /plain Node \(>= (\d+\.\d+)\)/g, () => [minNode(evalsPkg)], 'evals/package.json engines'],
  ];
  let seen = 0;
  for (const [key, re, want, src] of checks) {
    const md = doc(...DOCS[key]);
    for (const m of md ? md.matchAll(re) : []) { seen++; assert.deepEqual(m.slice(1), want(), `${DOCS[key].join('/')} says "${m[0]}"; ${src} gives ${want()}`); }
  }
  if (!seen) t.skip('no version stated');
});

test('arms: model ids, effort and thinking levels in the README arm list and the evals README match config/arms.json', (t) => {
  let seen = 0;
  const results = section(doc(...DOCS.readme), 'Results');
  for (const m of results ? results.matchAll(/^- `([a-z0-9-]+)`: (.*)$/gm) : []) {
    const arm = cfg.arms.find((a) => a.id === m[1]);
    if (!arm) continue;
    const target = arms.t3?.targets?.[arm.id];
    const own = [arm.planner?.id, arm.executor?.id, target?.model].filter(Boolean);
    for (const [, id, kind, level] of m[2].matchAll(/`([a-z0-9][a-z0-9.-]*-[a-z0-9.-]+)`(?:, (effort|thinking) (\w+))?/g)) {
      if (!Object.values(arms.models).some((x) => x.id === id) && !Object.values(arms.t3?.targets ?? {}).some((x) => x.model === id)) continue;
      seen++;
      assert.ok(own.includes(id), `README.md: arm ${arm.id} names model ${id}; config/arms.json gives ${own.join(', ')}`);
      if (kind === 'thinking' && arm.harness === 'pi') assert.equal(level, id === arm.planner.id ? arms.pi.plannerThinking : arms.pi.executorThinking, `README.md: ${arm.id} ${id} thinking`);
      if (kind === 'effort' && target && id === target.model) assert.equal(level, target.options.effort, `README.md: ${arm.id} ${id} effort`);
    }
  }
  const ev = doc(...DOCS.evals);
  const evClaims = [
    [/planner\s+`([^`]+)`, executor `([^`]+)` \(from `config\/arms\.json`\)/g, [arms.models.planner.id, arms.models.executor.id]],
    [/first line `([^`]+)`/g, [cfg.arms.find((a) => a.id === 'skill-t3').activation.text]],
    [/`([^`]+)` sent as its own input before the task/g, [cfg.arms.find((a) => a.id === 'ext-pi').activation.text]],
    [/selected by model id `([^`]+)`/g, [arms.models.reference.id]],
  ];
  for (const [re, want] of evClaims) {
    for (const m of ev ? ev.matchAll(re) : []) { seen++; assert.deepEqual(m.slice(1), want, `evals/README.md says "${m[0]}"; config/arms.json gives ${want.join(', ')}`); }
  }
  if (!seen) t.skip('no arm facts stated');
});
