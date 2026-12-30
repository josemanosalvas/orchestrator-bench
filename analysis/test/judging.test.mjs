// The judging scripts, run against stand-ins for the judges' command-line programs: no judge is started.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { loadJudging, preferencesFor, rankedOnly, scoresFor } from '../lib/judged.mjs';
import { inTempDir, put } from '../../harness/test/helpers.mjs';

const JUDGING = join(BENCH_ROOT, 'analysis', 'judging');
const python = (cwd, args, env = {}) =>
  spawnSync('python3', args, { cwd, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', ...env } });
const score = (overall) => ({
  ...Object.fromEntries(['correctness', 'scope', 'fit', 'readability', 'tests', 'completeness'].map((c) => [c, 7])),
  overall,
  reason: 'clear',
});
const reply = (scores) => JSON.stringify({ scores, ranking: ['A', 'B'] });

// One stand-in for claude, codex and agy. The set's text says what the judge does and replies, and the reply is discarded
// (exit code 3) if the program was given an API key or started in a directory with files.
const PROGRAM = `#!/usr/bin/env python3
import json, os, re, sys
text = sys.stdin.read()
if os.path.basename(sys.argv[0]) == 'agy': text = json.loads(text)['message']['content']
does, reply = re.search(r'JUDGE (\\w+) (.*)', text).groups()
if os.listdir('.') or any(k in os.environ for k in ('ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY')): sys.exit(3)
if does == 'fail': sys.exit('no allowance left')
say = lambda **event: print(json.dumps(event))
if os.path.basename(sys.argv[0]) == 'claude':
    assert sys.argv[sys.argv.index('--tools') + 1] == '', sys.argv
    say(type='system', subtype='init')
    model = 'claude-other' if does == 'switch' else sys.argv[sys.argv.index('--model') + 1]
    if does == 'tool': say(type='assistant', message={'model': model, 'content': [{'type': 'tool_use', 'name': 'Bash'}]})
    say(type='assistant', message={'model': model, 'content': [{'type': 'text', 'text': reply}]})
    usage = {'input_tokens': 2, 'cache_read_input_tokens': 10, 'cache_creation_input_tokens': 30, 'output_tokens': 5}
    say(type='result', is_error=False, result=reply, usage={**usage, 'output_tokens_details': {'thinking_tokens': 4}})
elif os.path.basename(sys.argv[0]) == 'agy':
    assert 'command(*)' in json.loads(sys.argv[sys.argv.index('--settings') + 1])['permissions']['deny'], sys.argv
    model = 'gemini-other-high' if does == 'switch' else sys.argv[sys.argv.index('--model') + 1]
    say(event='init', init={'model': model})
    if does == 'tool': say(event='step_update', step_update={'step_type': 'tool', 'tool_name': 'view_file'})
    usage = {'input_tokens': 42, 'cache_read_tokens': 10, 'output_tokens': 5, 'thinking_tokens': 4}
    say(event='result', result={'status': 'SUCCESS', 'response': reply, 'usage': usage})
else:
    assert '--ephemeral' in sys.argv and 'read-only' in sys.argv, sys.argv
    say(type='item.completed', item={'type': 'reasoning', 'text': 'hm'})
    if does == 'tool': say(type='item.completed', item={'type': 'command_execution', 'command': 'ls'})
    say(type='item.completed', item={'type': 'agent_message', 'text': reply})
    say(type='turn.completed', usage={'input_tokens': 42, 'cached_input_tokens': 10, 'output_tokens': 5, 'reasoning_output_tokens': 4})
`;

test('a tool call, a malformed reply, a failed run and an answer of another model are not accepted, no API key reaches a judge, and one process judges at a time', () => {
  inTempDir((root) => {
    const good = reply({ A: score(8), B: score(6) });
    const sets = {
      s1: `JUDGE answer ${good}`,
      s2: `JUDGE tool ${good}`,
      s3: `JUDGE answer ${reply({ A: 7, B: 6 })}`,
      s4: `JUDGE fail ${good}`,
      s5: `JUDGE switch ${good}`,
    };
    const ids = Object.keys(sets);
    const labels = { A: { arm: 'base-pi' }, B: { arm: 'ext-pi' } };
    // Two earlier tries, so that each set gets one more.
    const attempts = [{ note: 'no JSON' }, { note: 'no JSON' }];
    const judges = ['opus56', 'astra'];
    put(root, {
      'bin/claude': PROGRAM,
      'bin/codex': PROGRAM,
      'key/sets-key.json': JSON.stringify({
        sets: Object.fromEntries(ids.map((s) => [s, { orders: { 1: { labels } } }])),
      }),
      'key/full.json': JSON.stringify(
        Object.fromEntries([
          ...ids.flatMap((s) => judges.map((j) => [`${s}-${j}`, { set: s, order: '1', judge: j, attempts }])),
          ['s1-neon', { set: 's1', order: '1', judge: 'neon' }],
        ]),
      ),
      ...Object.fromEntries(ids.map((s) => [`sets/${s}-order1.txt`, `${sets[s]}\n`])),
    });
    spawnSync('chmod', ['+x', join(root, 'bin', 'claude'), join(root, 'bin', 'codex')]);
    const env = { PATH: `${join(root, 'bin')}:${process.env.PATH}`, ANTHROPIC_API_KEY: 'x', OPENAI_API_KEY: 'x' };
    const run = [join(JUDGING, 'run_full.py'), 'reb'];

    const hold = `import subprocess, sys, paths; paths.only_process('key/full.json'); sys.exit(subprocess.run([sys.executable, *sys.argv[1:]]).returncode)`;
    const second = python(root, ['-c', hold, ...run], { ...env, PYTHONPATH: JUDGING });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /another process is judging/);

    const r = python(root, run, env);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /neon skipped/);
    const state = JSON.parse(readFileSync(join(root, 'key', 'full.json'), 'utf8'));
    assert.equal(state['s1-neon'].attempts, undefined);
    for (const j of judges) {
      const last = Object.fromEntries(ids.map((s) => [s, state[`${s}-${j}`]]));
      assert.equal(last.s1.done, true, j);
      const { note, usage, protocol } = last.s1.attempts[2];
      assert.deepEqual([note, protocol], ['ok', 'cli'], j);
      assert.deepEqual([usage.inputTokens, usage.cachedInputTokens, usage.reasoningTokens], [42, 10, 4], j);
      assert.equal(last.s2.done, undefined, j);
      assert.equal(last.s2.attempts[2].note, 'tool call: discarded', j);
      assert.equal(last.s3.done, undefined, j);
      assert.match(last.s3.attempts[2].note, /^scores /, j);
      assert.equal(last.s4.done, undefined, j);
      assert.match(last.s4.attempts[2].note, /^run failed/, j);
      assert.match(last.s4.attempts[2].err, /no allowance left/, j);
    }
    const switched = state['s5-opus56'];
    assert.equal(switched.done, undefined);
    assert.match(switched.attempts[2].err, /answered by claude-other/);
    assert.deepEqual(state['s1-opus56'].attempts[2].models, ['claude-opus-5-6']);
  });
});

test('the Gemini judge runs through Antigravity, and a tool call or an answer of another model is not accepted', () => {
  inTempDir((root) => {
    const good = reply({ A: score(8), B: score(6) });
    const sets = { s1: `JUDGE answer ${good}`, s2: `JUDGE tool ${good}`, s3: `JUDGE switch ${good}` };
    const ids = Object.keys(sets);
    const labels = { A: { arm: 'base-pi' }, B: { arm: 'ext-pi' } };
    const attempts = [{ note: 'no JSON' }, { note: 'no JSON' }];
    put(root, {
      'bin/agy': PROGRAM,
      'key/sets-key.json': JSON.stringify({
        sets: Object.fromEntries(ids.map((s) => [s, { orders: { 1: { labels } } }])),
      }),
      'key/full.json': JSON.stringify(
        Object.fromEntries(ids.map((s) => [s, { set: s, order: '1', judge: 'neon', attempts }])),
      ),
      ...Object.fromEntries(ids.map((s) => [`sets/${s}-order1.txt`, `${sets[s]}\n`])),
    });
    spawnSync('chmod', ['+x', join(root, 'bin', 'agy')]);
    const env = { ANTIGRAVITY_BIN: join(root, 'bin', 'agy'), GEMINI_API_KEY: 'x' };
    const r = python(root, [join(JUDGING, 'run_full.py'), 'reb'], env);
    assert.equal(r.status, 0, r.stderr);
    const state = JSON.parse(readFileSync(join(root, 'key', 'full.json'), 'utf8'));
    assert.equal(state.s1.done, true, r.stdout);
    const { models, usage } = state.s1.attempts[2];
    assert.deepEqual(models, ['gemini-4-neon']);
    assert.deepEqual([usage.inputTokens, usage.cachedInputTokens, usage.reasoningTokens], [42, 10, 4]);
    assert.equal(state.s2.attempts[2].note, 'tool call: discarded');
    assert.match(state.s3.attempts[2].err, /answered by gemini-other/);
  });
});

test('a long round is judged and saved in the same way', () => {
  inTempDir((root) => {
    const labels = { A: { arm: 'base-pi' }, B: { arm: 'new-arm' } };
    put(root, {
      'bin/claude': PROGRAM,
      'key/r9-key.json': JSON.stringify({ sets: { s1: { rep: 1, chars: 9, labels } } }),
      'sets/s1.txt': `JUDGE answer ${reply({ A: score(8), B: score(6) })}\n`,
    });
    spawnSync('chmod', ['+x', join(root, 'bin', 'claude')]);
    const env = { PATH: `${join(root, 'bin')}:${process.env.PATH}` };
    const r = python(root, [join(JUDGING, 'long', 'run.py'), 'r9', '--judges', 'opus56'], env);
    assert.equal(r.status, 0, r.stderr);
    const state = JSON.parse(readFileSync(join(root, 'key', 'r9-run.json'), 'utf8'));
    assert.equal(state['s1/opus56'].done, true, r.stdout);
  });
});

test('the report of a long round shows an arm it has no printed name for', () => {
  inTempDir((root) => {
    const labels = { A: { arm: 'base-pi' }, B: { arm: 'new-arm' } };
    put(root, {
      'key/r9-key.json': JSON.stringify({ sets: { s1: { short: 'task', labels } } }),
      'key/r9-run.json': JSON.stringify({
        's1/opus': {
          set: 's1',
          judge: 'opus',
          done: true,
          attempts: [{ reply: reply({ A: score(8), B: score(6) }) }],
        },
      }),
    });
    const r = python(root, [join(JUDGING, 'long', 'report.py'), 'r9']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Opus alone \(high\) minus new-arm: \+2\.00/);
  });
});

test('a panel that only ranked gives a preference and no scores', () => {
  inTempDir((root) => {
    const row = (set, order, ranks) => ({
      council: 'ranks',
      round: null,
      set,
      order,
      judge: 'astra',
      task: set,
      valid: true,
      rubric: { reference_fix_shown: false },
      candidates: ranks.map((rank, i) => ({ run_id: `r${i + 1}`, rank, scores: null })),
    });
    const rows = [row('s1', '1', [1, 2]), row('s1', '2', [2, 1]), row('s2', '1', [1, 2])];
    const file = (xs) => xs.map((r) => `${JSON.stringify(r)}\n`).join('');
    // The panel with more sets comes first, whatever the file names.
    put(root, {
      'records/judging/ranks.jsonl': file(rows),
      'records/judging/part.jsonl': file([{ ...rows[0], council: 'part' }]),
    });
    const units = loadJudging(root);
    const [a, b] = [new Set(['r1']), new Set(['r2'])];
    assert.deepEqual(
      [...preferencesFor(units, a, b).get('ranks')],
      [
        ['s1', 0.5],
        ['s2', 1],
      ],
    );
    assert.equal(scoresFor(units, a).size, 0);
    assert.deepEqual(rankedOnly(units, a), [
      { unit: 'ranks', file: 'records/judging/ranks.jsonl', sets: 2 },
      { unit: 'part', file: 'records/judging/part.jsonl', sets: 1 },
    ]);
    assert.deepEqual(rankedOnly(units, new Set(['other'])), []);
  });
});
