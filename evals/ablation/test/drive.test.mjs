// Driver scheduling: seeded, deterministic, a permutation, opaque cell ids. Nothing is run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
import { cellId, drive, expandCells, resolvePlanPaths, schedule } from '../drive.mjs';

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
