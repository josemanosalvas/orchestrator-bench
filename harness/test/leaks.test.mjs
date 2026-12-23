// The leak check (lib/leaks.mjs): generic patterns that hold everywhere, and
// private names from the machine and from ORCHESTRATOR_BENCH_PRIVATE_NAMES.
// Credential-shaped strings are assembled at run time from harmless parts, so
// no file of the repository holds one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostname, userInfo } from 'node:os';
import { findLeaks, hasExplicitName, lineLeaks, NAMES_ENV, privateNames, scanText, textLeaks } from '../lib/leaks.mjs';

const rec = (extra = {}) => ({
  schema: 'x@1',
  run_id: 'sbp-h51-ansible-e9e60012-base-pi-r1',
  task: 'instance_a__b-1',
  ...extra,
});
const whys = (leaks) => leaks.map((l) => l.why);
// Joined at run time so that the tracked-tree scan does not see them in this file.
const at = (a, b) => [a, b].join('@');
const home = (u) => ['', 'home', u].join('/');

// Shapes only: prefix + filler, never a real value.
const filler = (n) => 'x'.repeat(n);
const SHAPES = {
  'credential shape (GitHub token)': ['gh', 'p_', filler(36)].join(''),
  'credential shape (GitHub fine-grained token)': ['github', '_pat_', filler(30)].join(''),
  'credential shape (sk- key)': ['s', 'k-', 'ant-', filler(30)].join(''),
  'credential shape (AWS access key id)': ['AK', 'IA', 'X'.repeat(16)].join(''),
  'credential shape (PEM private key)': ['-----BEGIN', ' RSA', ' PRIVATE', ' KEY-----'].join(''),
  'credential shape (Bearer token)': ['Bea', 'rer ', filler(24)].join(''),
};

test('credential shapes are found in record values, keys and free text, with no names supplied', () => {
  for (const [why, s] of Object.entries(SHAPES)) {
    assert.ok(whys(findLeaks(rec({ note: `see ${s} here` }))).includes(why), `value: ${why}`);
    assert.ok(whys(findLeaks(rec({ [`k ${s}`]: 1 }))).includes(why), `key: ${why}`);
    assert.ok(lineLeaks(`x ${s} y`).includes(why), `text: ${why}`);
  }
});

test('ordinary strings are not credential shapes', () => {
  for (const s of [
    'sk-ant-test',
    'task-sk-learn',
    'disk-usage',
    'ghp_short',
    'a Bearer of news',
    'AKIA',
    'BEGIN PUBLIC KEY',
  ]) {
    assert.deepEqual(findLeaks(rec({ note: s })), [], s);
  }
});

test('generic patterns: absolute paths in records, home paths in text, addresses, ssh targets and UUIDs', () => {
  assert.ok(whys(findLeaks(rec({ p: '/var/home/someone/x' }))).includes('absolute path'));
  assert.ok(whys(findLeaks(rec({ p: at('cm-sbp-u', '10.0.0.7') }))).includes('e-mail address'));
  assert.ok(whys(findLeaks(rec({ p: '123e4567-e89b-12d3-a456-426614174000' }))).includes('UUID'));
  assert.ok(textLeaks(`cd ${home('zed')}/x`).includes('home path'));
  assert.ok(textLeaks(`ssh ${at('u', '192.168.0.9')}`).includes('user@address'));
  assert.deepEqual(textLeaks('cd /tmp/x && cat /etc/hosts'), [], 'system paths are ordinary in text');
});

test('strings longer than the limit are refused in records', () => {
  assert.ok(whys(findLeaks(rec({ t: 'y'.repeat(201) }))).some((w) => w.startsWith('string longer')));
});

test('explicit names: no minimum length, any case, bounded by non-alphanumerics', () => {
  const names = { explicit: ['qx'], machine: [] };
  for (const s of ['qx', 'run on qx', 'qx.local', 'u@qx', 'x-qx-y', '/srv/QX/data', 'raw/qx/workspaces']) {
    assert.ok(textLeaks(s, { names }).includes('private name'), s);
    assert.ok(whys(findLeaks(rec({ note: s }), { names })).includes('private name'), `record: ${s}`);
  }
  for (const s of ['qxa', 'aqx', 'qx1', 'equxe']) assert.deepEqual(textLeaks(s, { names }), [], s);
  assert.ok(hasExplicitName('a three-letter host: abc.', 'abc'), 'a three-letter name');
  assert.ok(whys(findLeaks(rec({ qx: 1 }), { names })).includes('private name'), 'an explicit name as a key counts');
});

test('machine names: whole tokens only, at least three characters, the bare key allowed', () => {
  const names = { explicit: [], machine: ['abc', 'runner', 'pi'] };
  assert.ok(
    whys(findLeaks(rec({ n: 'ran on abc.' }), { names })).includes('local user or host name'),
    'a three-letter host name',
  );
  assert.ok(whys(findLeaks(rec({ n: 'u@abc' }), { names })).includes('local user or host name'));
  assert.deepEqual(
    findLeaks(rec({ n: 'pi-runner.md', runner: { a: 1 } }), { names }),
    [],
    'joined tokens and the runner key pass',
  );
  assert.deepEqual(findLeaks(rec({ n: 'pi' }), { names }), [], 'two-letter machine names are ignored');
});

test('privateNames reads the comma-separated variable and the machine, without duplicates', () => {
  const n = privateNames({ env: { [NAMES_ENV]: ' Qx, ab ,,qx' } });
  assert.deepEqual(n.explicit, ['qx', 'ab']);
  const local = [userInfo().username, hostname(), hostname().split('.')[0]]
    .filter((x) => x.length >= 3)
    .map((x) => x.toLowerCase());
  for (const x of n.machine) assert.ok(local.includes(x));
  assert.deepEqual(privateNames({ env: {}, machine: false }), { explicit: [], machine: [] });
});

test('free-text scan: synthetic examples pass, real-looking ones are reported with their line', () => {
  const text = [
    '/home/someone/x and a.b@example.org',
    '0000aaaa-1111-2222-3333-444455556666',
    `mail ${at('c', 'corp.io')}`,
    `token ${SHAPES['credential shape (GitHub token)']}`,
  ].join('\n');
  assert.deepEqual(scanText(text), [
    { line: 3, why: 'e-mail address' },
    { line: 4, why: 'credential shape (GitHub token)' },
  ]);
  assert.deepEqual(
    scanText('the runner block', { names: { machine: ['runner'] } }),
    [],
    'generic machine names are skipped in text',
  );
  assert.deepEqual(scanText('from abc', { names: { machine: ['abc'] } }), [
    { line: 1, why: 'local user or host name' },
  ]);
});
