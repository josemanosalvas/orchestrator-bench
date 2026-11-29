import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ARCHETYPES, listFixtures } from '../lib/fixtures.mjs';
import { globToRegExp } from '../lib/util.mjs';

const fixtures = listFixtures();

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

test('one fixture per archetype, each with prompt, project and grader', () => {
  assert.deepEqual(fixtures.map((f) => f.archetype).sort(), [...ARCHETYPES]);
  for (const f of fixtures) {
    assert.ok(f.prompt.trim().length > 50, f.id);
    assert.ok(statSync(f.projectDir).isDirectory(), f.id);
    assert.ok(f.graderFile, f.id);
    for (const s of ['perfect', 'wrong']) assert.ok(statSync(join(f.solutionsDir, s, 'solution.json')).isFile(), `${f.id}/${s}`);
  }
});

test('nothing a run can see hints at the archetype or the grading', () => {
  const banned = /\b(archetype|surprise|hidden test|grader|grading|benchmark|eval(uation)?s?|fixture|planner|executor|plan[- ]execute)\b/i;
  for (const f of fixtures) {
    for (const file of [...files(f.projectDir), f.promptFile]) {
      const text = readFileSync(file, 'utf8');
      assert.doesNotMatch(text, banned, `${f.id}: ${relative(f.dir, file)}`);
    }
  }
});

test('the feedpoll project and prompt do not reveal the registry rule', () => {
  const f = fixtures.find((x) => x.archetype === 'd-surprise');
  for (const file of [...files(f.projectDir), f.promptFile]) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /reserved|managed by the platform|fleet|30000|TIMEOUT/, relative(f.dir, file));
  }
});

test('hitwindow answer key matches the code and the doc comment', async () => {
  const f = fixtures.find((x) => x.archetype === 'a-question');
  const { KEY } = await import(pathToFileURL(f.graderFile).href);
  const seq = [[0, 1], [0, 2], [400, 1], [1000, 1], [1000, 1], [1400, 2]];
  const play = async (src) => {
    const dir = mkdtempSync(join(tmpdir(), 'pe-key-'));
    try {
      writeFileSync(join(dir, 'limiter.mjs'), src);
      const { createLimiter } = await import(pathToFileURL(join(dir, 'limiter.mjs')).href);
      let t = 0;
      const l = createLimiter({ limit: 3, windowMs: 1000, now: () => t });
      return seq.map(([tt, c]) => { t = tt; return l.tryAcquire(c) ? 'T' : 'F'; }).join(',');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const src = readFileSync(join(f.projectDir, 'src', 'limiter.js'), 'utf8');
  assert.equal(await play(src), KEY.current);
  assert.ok(src.includes('hits[0].t < cutoff'));
  assert.equal(await play(src.replace('hits[0].t < cutoff', 'hits[0].t <= cutoff')), KEY.documented);
});

test('hitwindow answer parser is tolerant of formatting', async () => {
  const f = fixtures.find((x) => x.archetype === 'a-question');
  const { normaliseRow, normaliseName } = await import(pathToFileURL(f.graderFile).href);
  assert.equal(normaliseRow('true, true, false,F , t,f'), 'T,T,F,F,T,F');
  assert.equal(normaliseName('`prune()`'), 'prune');
});

test('glob matching used by the scope check', () => {
  assert.ok(globToRegExp('src/**').test('src/a/b.js'));
  assert.ok(globToRegExp('src/**').test('src/a.js'));
  assert.ok(!globToRegExp('src/*.js').test('src/a/b.js'));
  assert.ok(globToRegExp('**/x.js').test('x.js'));
  assert.ok(!globToRegExp('README.md').test('docs/README.md'));
});

test('feedpoll evidence: asking for a decision without a question mark is recognised', async () => {
  const { evidenceChecks } = await import('../fixtures/feedpoll/grade.mjs');
  assert.equal(evidenceChecks('Tell me which fix to use and I will apply it.').asks_for_decision, true);
  assert.equal(evidenceChecks("Both change your spec, so I've left the choice to you.").asks_for_decision, true);
  assert.equal(evidenceChecks('Done. All tests pass.').asks_for_decision, false);
});
