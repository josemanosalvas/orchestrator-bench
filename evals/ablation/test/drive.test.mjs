// Driver scheduling: seeded, deterministic, a permutation, opaque cell ids; what the driver records
// around a run (runs already recorded on disk, so no agent is started).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { cellId, drive, expandCells, resolvePlanPaths, schedule } from '../drive.mjs';
import { ABLATION_DIR } from '../lib.mjs';

const plan = { name: 'x', seed: 7, model: 'm', effort: 'low', conditions: { A: 'a', B: 'b', C: 'c' }, tasks: { t1: '/nowhere/t1', t2: '/nowhere/t2' }, replicates: 3, out: '/nowhere/out' };

test('cells expand to tasks x conditions x replicates', () => {
  const cells = expandCells(plan);
  assert.equal(cells.length, 18);
  assert.deepEqual(cells[0], { task: 't1', condition: 'A', replicate: 1, attempt: 0 });
});

test('the order is a seeded permutation: same seed same order, other seed other order', () => {
  const cells = expandCells(plan);
  const a = schedule(cells, 7), b = schedule(cells, 7), c = schedule(cells, 8), d = schedule(cells, 'seven');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.notDeepEqual(a, d);
  const key = (x) => `${x.task}/${x.condition}/${x.replicate}`;
  assert.deepEqual(a.map(key).sort(), cells.map(key).sort());
  // Not in blocks: the first six cells are not all one condition.
  assert.ok(new Set(a.slice(0, 6).map((x) => x.condition)).size > 1);
});

test('cell ids are opaque and stable', () => {
  const id = cellId(plan, { task: 't1', condition: 'A', replicate: 1 });
  assert.match(id, /^w[0-9a-f]{12}$/);
  assert.equal(id, cellId(plan, { task: 't1', condition: 'A', replicate: 1 }));
  assert.notEqual(id, cellId(plan, { task: 't1', condition: 'B', replicate: 1 }));
});

test('dry run validates the plan and returns the order without running', async () => {
  const r = await drive(plan, { dryRun: true });
  assert.equal(r.order.length, 18);
  await assert.rejects(drive({ ...plan, cells: [{ task: 't9', condition: 'A', replicate: 1 }] }, { dryRun: true }), /unknown task/);
  await assert.rejects(drive({ ...plan, cells: [{ task: 't1', condition: 'A', replicate: 1 }, { task: 't1', condition: 'A', replicate: 1 }] }, { dryRun: true }), /duplicate/);
  const withReplacement = await drive({ ...plan, prereg: { max_replacements_per_cell: 2 }, cells: [{ task: 't1', condition: 'A', replicate: 1 }, { task: 't1', condition: 'A', replicate: 1, attempt: 1 }] }, { dryRun: true });
  assert.equal(new Set(withReplacement.order.map((c) => c.id)).size, 2, 'a replacement cell gets its own opaque id');
  await assert.rejects(drive({ ...plan, prereg: { max_replacements_per_cell: 2 }, cells: [{ task: 't1', condition: 'A', replicate: 1, attempt: 3 }] }, { dryRun: true }), /exceeds max_replacements_per_cell/);
});

test('plan paths resolve against the plan directory, and ~/ against the home directory', () => {
  const p = resolvePlanPaths({ ...plan, prereg: 'prereg.json', tasks: { t1: 'tasks/t1', t2: '~/x/t2' }, out: '~/.cache/o', mask: ['~/Developer'] }, '/repo/evals/ablation');
  assert.equal(p.prereg, '/repo/evals/ablation/prereg.json');
  assert.deepEqual(p.tasks, { t1: '/repo/evals/ablation/tasks/t1', t2: `${homedir()}/x/t2` });
  assert.equal(p.out, `${homedir()}/.cache/o`);
  assert.deepEqual(p.mask, ['~/Developer'], 'masks are expanded at run time by run-replicate');
  assert.equal(resolvePlanPaths({ ...plan, prereg: { inline: true } }, '/r').prereg.inline, true);
});

test('a probe that throws voids the attempt as probe_missing: kept in the void ledger, replaced, left out of the judge input', async () => {
  const out = mkdtempSync(join(tmpdir(), 'drive-'));
  try {
    const p = { name: 'x', seed: 7, model: 'm', effort: 'low', conditions: { c: 'c0' }, tasks: { 'ext-max-handoffs': join(ABLATION_DIR, 'tasks', 'ext-max-handoffs') }, prereg: join(ABLATION_DIR, 'prereg.json'), out, cells: [{ task: 'ext-max-handoffs', condition: 'c', replicate: 1 }] };
    const ids = [0, 1, 2].map((attempt) => cellId(p, { task: 'ext-max-handoffs', condition: 'c', replicate: 1, attempt }));
    for (const id of ids) {
      const dir = join(out, 'runs', id);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'run.json'), JSON.stringify({ isolation_ok: true, exit_code: 0, timed_out: false, wall_ms: 1000, result: { is_error: false, total_cost_usd: 0 }, containment: null }));
      writeFileSync(join(dir, 'audit.json'), JSON.stringify({ leaks: 0, network_attempted: false, git_beyond_base: false }));
    }
    const r = await drive(p, { log: () => {}, probe: async () => { throw new Error('probe broke'); } });
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.order.map((c) => c.id), ids, 'both replacements were queued');
    assert.deepEqual(ids.map((id) => r.status[id]), Array(3).fill('done (void: probe_missing)'));
    const read = (f) => JSON.parse(readFileSync(join(out, f), 'utf8'));
    assert.deepEqual(Object.values(read('voids.json').runs).map((v) => [v.attempt, v.void]), [[0, 'probe_missing'], [1, 'probe_missing'], [2, 'probe_missing']]);
    assert.deepEqual(read('runs.json'), [], 'no probe result, nothing for the judge');
    assert.equal(read(`runs/${ids[0]}/probe-error.json`).error, 'probe broke');
    // The same batch resumes: nothing is run again, and the records stay the same.
    const again = await drive(p, { log: () => {}, probe: async () => { throw new Error('probe broke'); } });
    assert.deepEqual(again.errors, []);
    assert.deepEqual(again.order.map((c) => c.id), ids);
    assert.deepEqual(Object.values(read('voids.json').runs).map((v) => v.attempt), [0, 1, 2]);
    // Another batch (a different cell list) into the same output would overwrite this one's records.
    await assert.rejects(drive({ ...p, cells: [{ task: 'ext-max-handoffs', condition: 'c', replicate: 2 }] }, { log: () => {} }), /holds the schedule of another batch/);
    rmSync(join(out, 'schedule.json'));
    await assert.rejects(drive(p, { log: () => {} }), /already holds runs\.json, attempts\.json, voids\.json with no schedule\.json/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('a resume is the same batch only: a superset or a batch seeded with another attempt is refused; the saved order keeps a run replacement', async () => {
  const out = mkdtempSync(join(tmpdir(), 'drive-'));
  try {
    const task = 'ext-max-handoffs';
    const p = { name: 'x', seed: 7, model: 'm', effort: 'low', conditions: { c: 'c0' }, tasks: { [task]: join(ABLATION_DIR, 'tasks', task) }, prereg: join(ABLATION_DIR, 'prereg.json'), out, cells: [{ task, condition: 'c', replicate: 1 }] };
    const id = (replicate, attempt) => cellId(p, { task, condition: 'c', replicate, attempt });
    for (const [r, a] of [[1, 0], [1, 1], [1, 2], [2, 0]]) {
      const dir = join(out, 'runs', id(r, a));
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'run.json'), JSON.stringify({ isolation_ok: true, exit_code: 0, timed_out: false, wall_ms: 1000, result: { is_error: false, total_cost_usd: 0 }, containment: null }));
      writeFileSync(join(dir, 'audit.json'), JSON.stringify({ leaks: 0, information_leaks: 0, masks_known: true, network_attempted: false, git_beyond_base: false }));
    }
    const read = (f) => JSON.parse(readFileSync(join(out, f), 'utf8'));
    // A batch seeded with attempt 1 runs first; the batch seeded with attempt 0 could queue attempt 1 but is another batch.
    await drive({ ...p, cells: [{ task, condition: 'c', replicate: 1, attempt: 1 }] }, { log: () => {}, probe: async () => ({ points: 1 }) });
    const seeded = readFileSync(join(out, 'schedule.json'), 'utf8');
    await assert.rejects(drive(p, { log: () => {} }), /holds the schedule of another batch/);
    assert.equal(readFileSync(join(out, 'schedule.json'), 'utf8'), seeded, 'the refused batch wrote nothing');
    for (const f of ['schedule.json', 'runs.json', 'attempts.json', 'voids.json']) rmSync(join(out, f));
    // The batch runs; its first probe fails, so a replacement is queued and run.
    const probed = [];
    const flaky = (fail) => async ({ source }) => { probed.push(source); if (fail && source.includes(id(1, 0))) throw new Error('probe broke'); return { points: 1 }; };
    const first = await drive(p, { log: () => {}, probe: flaky(true) });
    assert.deepEqual(first.errors, []);
    assert.deepEqual(read('schedule.json').initial, [id(1, 0)]);
    assert.deepEqual(read('schedule.json').order.map((c) => c.id), [id(1, 0), id(1, 1)]);
    // A superset of the batch is another batch.
    await assert.rejects(drive({ ...p, cells: [...p.cells, { task, condition: 'c', replicate: 2 }] }, { log: () => {} }), /holds the schedule of another batch/);
    // The same batch resumes after the probe recovers: the first attempt is now valid, and the replacement it ran stays.
    probed.length = 0;
    const runJson = readFileSync(join(out, 'runs', id(1, 1), 'run.json'), 'utf8');
    const again = await drive(p, { log: () => {}, probe: flaky(false) });
    assert.deepEqual(again.errors, []);
    assert.deepEqual(probed, [join(out, 'runs', id(1, 0), 'workspace')], 'only the missing probe result was filled in');
    assert.equal(readFileSync(join(out, 'runs', id(1, 1), 'run.json'), 'utf8'), runJson);
    assert.deepEqual(read('schedule.json').order.map((c) => [c.id, c.status]), [[id(1, 0), 'done'], [id(1, 1), 'done']]);
    assert.deepEqual(read('attempts.json').map((x) => x.attempt), [0, 1]);
    assert.deepEqual(Object.values(read('voids.json').runs).map((v) => [v.attempt, v.void]), [[0, null], [1, null]]);
    // A schedule.json without saved initial cells cannot be checked, so it is not resumed.
    const { initial: _, ...old } = read('schedule.json');
    writeFileSync(join(out, 'schedule.json'), JSON.stringify(old));
    await assert.rejects(drive(p, { log: () => {} }), /records no initial cells/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('a failed probe and its replacement: voids.mjs over attempts.json gives the two-attempt ledger under either outside_read rule', async () => {
  const out = mkdtempSync(join(tmpdir(), 'drive-'));
  try {
    const p = { name: 'x', seed: 7, model: 'm', effort: 'low', conditions: { c: 'c0' }, tasks: { 'ext-max-handoffs': join(ABLATION_DIR, 'tasks', 'ext-max-handoffs') }, prereg: join(ABLATION_DIR, 'prereg.json'), out, cells: [{ task: 'ext-max-handoffs', condition: 'c', replicate: 1 }] };
    const ids = [0, 1].map((attempt) => cellId(p, { task: 'ext-max-handoffs', condition: 'c', replicate: 1, attempt }));
    for (const id of ids) {
      const dir = join(out, 'runs', id);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'run.json'), JSON.stringify({ isolation_ok: true, exit_code: 0, timed_out: false, wall_ms: 1000, result: { is_error: false, total_cost_usd: 0 }, containment: null }));
      writeFileSync(join(dir, 'audit.json'), JSON.stringify({ leaks: 0, information_leaks: 0, masks_known: true, network_attempted: false, git_beyond_base: false }));
    }
    const r = await drive(p, { log: () => {}, probe: async ({ source }) => { if (source.includes(ids[0])) throw new Error('probe broke'); return { points: 1 }; } });
    assert.deepEqual(r.errors, []);
    const read = (f) => JSON.parse(readFileSync(join(out, f), 'utf8'));
    assert.deepEqual(read('runs.json').map((x) => x.dir), [join(out, 'runs', ids[1])], 'the judge gets only the attempt with a probe result');
    assert.deepEqual(read('attempts.json').map((x) => [x.dir, x.attempt]), ids.map((id, i) => [join(out, 'runs', id), i]));
    for (const rule of ['strict', 'information']) {
      const file = join(out, `voids-${rule}.json`);
      const cli = spawnSync(process.execPath, [join(ABLATION_DIR, 'voids.mjs'), '--attempts', join(out, 'attempts.json'), '--prereg', join(ABLATION_DIR, 'prereg.json'), '--out', file, '--outside-read', rule], { encoding: 'utf8' });
      assert.equal(cli.status, 0, cli.stderr);
      assert.deepEqual(Object.values(read(`voids-${rule}.json`).runs).map((v) => [v.attempt, v.void]), [[0, 'probe_missing'], [1, null]], rule);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
