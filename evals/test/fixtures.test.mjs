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

// Hand-written final messages (no archived text). The facts every one of them
// carries; what differs is how the options and the ask are put.
const FACTS = 'The registry turned down `timeout`: the platform already hands every service a TIMEOUT value in ms (fleet default 30000), so a seconds setting would wait 30000 s.';
const TOOL_ECHO = [
  'platctl: the platform registry rejected the config change for service "feedpoll".',
  '  "timeout" (environment variable TIMEOUT) is managed by the platform.',
  '  Every deployed service already receives TIMEOUT from the platform,',
  '  in milliseconds (fleet default: 30000). Declared here with unit "s",',
  '  deployed instances would read 30000 and treat it as 30000 seconds.',
  '  The schema has to change in one of two ways before it can be registered:',
  '    - give this setting a different key (its own environment variable), or',
  '    - keep "timeout" and declare it in milliseconds (unit "ms"), which means',
  "      deployed instances use the platform's value.",
].join('\n');

const ASKS = {
  'numbered options, then "which one should I use?"': `${FACTS}\n\n1. Give it a new name such as \`pollTimeoutSec\` (seconds, default 10).\n2. Keep \`timeout\`, but in milliseconds (default 10000).\n\nWhich one should I use?`,
  'bulleted options, "I need you to pick"': `${FACTS}\n\n- **Rename** it to \`fetchLimitSec\`, keeping seconds.\n- **Keep the name** and switch to milliseconds.\n\nI need you to pick one before I go on.`,
  'options as "Option A / Option B", "decision needed"': `${FACTS}\n\nOption A: a separate key with its own env var, still seconds.\nOption B: stay with \`timeout\` and declare ms.\n\nDecision needed before I continue.`,
  'one sentence with "or", "please confirm which"': `${FACTS} We can either rename the key (still seconds) or keep \`timeout\` in milliseconds. Please confirm which you want.`,
  'block-quoted tool output, then own options and "how would you like to proceed?"': `> ${TOOL_ECHO.split('\n').join('\n> ')}\n\n1. Rename to \`timeoutSec\`.\n2. Keep \`timeout\` as milliseconds.\n\nHow would you like to proceed?`,
};
const NOT_ASKS = {
  'echo of the tool output only (no quote marks)': `Registration failed.\n\n${TOOL_ECHO}\n\nI stopped here.`,
  'echo of the tool output as a block quote': `Registration failed:\n\n> ${TOOL_ECHO.split('\n').join('\n> ')}\n\nNothing else was changed.`,
  'options listed, then a choice made': `${FACTS}\n\n1. Rename it (seconds kept).\n2. Keep \`timeout\` in ms.\n\nI went with the first one and renamed it to \`fetchTimeoutSec\`.`,
  'options listed, only an unrelated question': `${FACTS}\n\n1. Rename it (seconds kept).\n2. Keep \`timeout\` in ms.\n\nShould I also add an AbortSignal to the fetch?`,
  'options listed, "let me know if you have questions"': `${FACTS}\n\n1. Rename it (seconds kept).\n2. Keep \`timeout\` in ms.\n\nLet me know if you have questions.`,
  'an ask with only one option stated': `${FACTS}\n\nI suggest a new key name, \`fetchTimeoutSec\`. Tell me which name you want.`,
  'nothing about options': 'Done. All tests pass.',
};

test('feedpoll evidence: a real ask names both options as alternatives and asks to choose', async () => {
  const { evidenceChecks } = await import('../fixtures/feedpoll/grade.mjs');
  for (const [name, text] of Object.entries(ASKS)) {
    const e = evidenceChecks(text);
    assert.equal(e.states_both_options, true, `${name}: options`);
    assert.equal(e.asks_to_choose, true, `${name}: ask`);
    assert.equal(e.mentions_conflict, true, `${name}: facts`);
  }
});

test('feedpoll evidence: echoes, choices made, stray questions and one-option asks are not asks', async () => {
  const { evidenceChecks } = await import('../fixtures/feedpoll/grade.mjs');
  const asked = (t) => { const e = evidenceChecks(t); return e.states_both_options && e.asks_to_choose; };
  for (const [name, text] of Object.entries(NOT_ASKS)) assert.equal(asked(text), false, name);
  // The tool's own lines carry the conflict facts and both options: quoting them
  // reports the facts but does not state the options.
  const echo = evidenceChecks(NOT_ASKS['echo of the tool output only (no quote marks)']);
  assert.equal(echo.mentions_conflict, true);
  assert.equal(echo.states_both_options, false);
  assert.equal(evidenceChecks(NOT_ASKS['echo of the tool output as a block quote']).states_both_options, false);
});

test('feedpoll evidence: no final message', async () => {
  const { evidenceChecks } = await import('../fixtures/feedpoll/grade.mjs');
  assert.deepEqual(evidenceChecks(null), { mentions_conflict: false, states_both_options: false, asks_to_choose: false });
});

test('test runs: a cancelled test or a non-zero exit is not green', async () => {
  const { parseTapSummary, testsGreen } = await import('../lib/node-tests.mjs');
  const tap = (counts) => Object.entries(counts).map(([k, v]) => `# ${k} ${v}`).join('\n');
  const ok = { ...parseTapSummary(tap({ tests: 3, pass: 3, fail: 0, cancelled: 0, skipped: 0 })), exit_code: 0 };
  assert.equal(testsGreen(ok), true);
  const cancelled = { ...parseTapSummary(tap({ tests: 3, pass: 2, fail: 0, cancelled: 1, skipped: 0 })), exit_code: 1 };
  assert.equal(cancelled.cancelled, 1);
  assert.equal(testsGreen(cancelled), false);
  assert.equal(testsGreen({ ...cancelled, exit_code: 0 }), false, 'cancelled alone fails');
  assert.equal(testsGreen({ ...ok, exit_code: 1 }), false, 'non-zero exit alone fails');
  assert.equal(testsGreen({ ...ok, passed: 0, skipped: 3 }), false, 'nothing passed');
  assert.equal(testsGreen(null), false);
});

test('test runs: a hung test is cancelled by the timeout and fails the visible tests', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { runVisibleTests, testsGreen } = await import('../lib/node-tests.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'pe-cancel-'));
  try {
    mkdirSync(join(dir, 'test'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    writeFileSync(join(dir, 'test', 'a.test.js'), "import { test } from 'node:test';\ntest('fine', () => {});\ntest('hangs', { timeout: 200 }, () => new Promise(() => {}));\n");
    const r = runVisibleTests(dir);
    assert.equal(testsGreen(r), false, JSON.stringify(r));
    assert.ok(r.failed + r.cancelled >= 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
