// The judging scripts, run against a stand-in for T3 and its database: no judge is started.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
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

// The set's text is the thread's id and its reply: what the judge did in that thread is in the database.
const T3 = `#!/usr/bin/env python3
import json, re, sys
thread, reply = re.search(r'THREAD (\\w+) (.*)', sys.stdin.read()).groups()
print(json.dumps({'threadId': thread, 'status': 'completed', 'reply': reply}))
`;
const DB = `
import sqlite3
c = sqlite3.connect('t3.sqlite')
c.execute('create table orchestration_v2_projection_turn_items (turn_item_id, thread_id, type, status, payload_json)')
c.execute('create table orchestration_v2_turn_item_positions (turn_item_id, thread_id, ordinal)')
c.execute('create table orchestration_v2_projection_provider_turns (thread_id, payload_json)')
for n, (thread, kind) in enumerate([('notice', 'system_notice'), ('tool', 'command_execution')]):
    c.execute('insert into orchestration_v2_projection_turn_items values (?, ?, ?, ?, ?)', (n, thread, kind, 'completed', '{"input": "ls"}'))
    c.execute('insert into orchestration_v2_turn_item_positions values (?, ?, ?)', (n, thread, n))
c.commit()
`;

test('a notice does not discard a judge reply, a tool call and a malformed reply do, and one process judges at a time', () => {
  inTempDir((root) => {
    const good = reply({ A: score(8), B: score(6) });
    const sets = {
      s1: `THREAD notice ${good}`,
      s2: `THREAD tool ${good}`,
      s3: `THREAD shape ${reply({ A: 7, B: 6 })}`,
    };
    const ids = Object.keys(sets);
    const labels = { A: { arm: 'base-pi' }, B: { arm: 'ext-pi' } };
    // Two earlier tries, so that each set gets one more.
    const attempts = [{ note: 'no JSON' }, { note: 'no JSON' }];
    put(root, {
      t3: T3,
      'key/sets-key.json': JSON.stringify({
        sets: Object.fromEntries(ids.map((s) => [s, { orders: { 1: { labels } } }])),
      }),
      'key/full.json': JSON.stringify(
        Object.fromEntries(ids.map((s) => [s, { set: s, order: '1', judge: 'opus', attempts }])),
      ),
      ...Object.fromEntries(ids.map((s) => [`sets/${s}-order1.txt`, `${sets[s]}\n`])),
    });
    spawnSync('chmod', ['+x', join(root, 't3')]);
    assert.equal(python(root, ['-c', DB]).status, 0);
    const env = { T3_BIN: join(root, 't3'), T3_STATE_DB: join(root, 't3.sqlite') };
    const run = [join(JUDGING, 'run_full.py'), 'reb', '--judges', 'opus'];

    const hold = `import subprocess, sys, paths; paths.only_process('key/full.json'); sys.exit(subprocess.run([sys.executable, *sys.argv[1:]]).returncode)`;
    const second = python(root, ['-c', hold, ...run], { ...env, PYTHONPATH: JUDGING });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /another process is judging/);

    const r = python(root, run, env);
    assert.equal(r.status, 0, r.stderr);
    const state = JSON.parse(readFileSync(join(root, 'key', 'full.json'), 'utf8'));
    const last = Object.fromEntries(ids.map((s) => [s, [Boolean(state[s].done), state[s].attempts[2]?.note]]));
    assert.deepEqual(last.s1, [true, 'ok']);
    assert.deepEqual(last.s2, [false, 'tool call: discarded']);
    assert.equal(last.s3[0], false);
    assert.match(last.s3[1], /^scores /);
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
