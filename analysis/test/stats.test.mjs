// The statistics of analysis/lib/stats.mjs: known values and determinism.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootstrap, median, pairedDiff, resolvedRate, round, wilson } from '../lib/stats.mjs';
import { toYaml } from '../lib/yaml.mjs';

test('wilson: textbook values', () => {
  const [lo, hi] = wilson(27, 44);
  assert.equal(round(lo, 4), 0.4662);
  assert.equal(round(hi, 4), 0.7428);
  assert.deepEqual(wilson(0, 3).map((x) => round(x, 4)), [0, 0.5615]);
  assert.equal(wilson(0, 0), null);
});

test('bootstrap: same label, same interval; another label draws other resamples', () => {
  const xs = [0.1, 0.9, 0.35, 0.7, 0.2, 0.55, 0.8, 0.05, 0.6, 0.45];
  const m = (s) => s.reduce((a, b) => a + b, 0) / s.length;
  assert.deepEqual(bootstrap(xs, m, 'x'), bootstrap(xs, m, 'x'));
  assert.notDeepEqual(bootstrap(xs, m, 'x', { B: 200 }), bootstrap(xs, m, 'y', { B: 200 }));
  assert.equal(bootstrap([1], m, 'x'), null);
});

test('resolvedRate: Wilson for one trial per task, task bootstrap for repeats, Wilson over tasks when there is no spread', () => {
  const one = resolvedRate([{ task: 'a', trials: 1, resolved: 1 }, { task: 'b', trials: 1, resolved: 0 }], 't1');
  assert.equal(one.micro.method, 'wilson');
  assert.equal(one.micro.value, 0.5);
  const rep = resolvedRate([{ task: 'a', trials: 3, resolved: 3 }, { task: 'b', trials: 1, resolved: 0 }, { task: 'c', trials: 2, resolved: 1 }], 't2');
  assert.equal(rep.micro.method, 'task-bootstrap');
  assert.equal(round(rep.micro.value, 4), round(4 / 6, 4));
  assert.equal(round(rep.macro.value, 4), round((1 + 0 + 0.5) / 3, 4));
  const all = resolvedRate([{ task: 'a', trials: 3, resolved: 3 }, { task: 'b', trials: 2, resolved: 2 }], 't3');
  assert.equal(all.micro.method, 'wilson-over-tasks');
  assert.deepEqual(all.micro.ci, wilson(2, 2));
});

test('resolvedRate: with equal trials per task the run rate and the task average share one interval; with unequal trials each has its own', () => {
  const equal = [1, 1, 0, 1, 0, 1, 0, 1].map((r, i) => ({ task: `t${i}`, trials: 2, resolved: i % 3 === 0 ? 2 : r }));
  const e = resolvedRate(equal, 'eq');
  assert.equal(e.micro.method, 'task-bootstrap');
  assert.equal(round(e.micro.value, 9), round(e.macro.value, 9));
  assert.deepEqual(e.micro.ci, e.macro.ci);
  assert.deepEqual(e.macro.ci, bootstrap(equal, (s) => s.reduce((a, t) => a + t.resolved / t.trials, 0) / s.length, 'eq/macro'));
  const unequal = equal.map((t, i) => (i < 3 ? { ...t, trials: 3, resolved: Math.min(t.resolved + 1, 3) } : t));
  const u = resolvedRate(unequal, 'ne');
  assert.notEqual(u.micro.value, u.macro.value);
  const microStat = (s) => s.reduce((a, t) => a + t.resolved, 0) / s.reduce((a, t) => a + t.trials, 0);
  assert.deepEqual(u.micro.ci, bootstrap(unequal, microStat, 'ne/micro'));
  assert.deepEqual(u.macro.ci, bootstrap(unequal, (s) => s.reduce((a, t) => a + t.resolved / t.trials, 0) / s.length, 'ne/macro'));
  assert.notDeepEqual(u.micro.ci, u.macro.ci);
});

test('pairedDiff: mean of differences and whether the interval excludes zero', () => {
  const d = pairedDiff([{ a: 1, b: 0 }, { a: 1, b: 0 }, { a: 1, b: 0.5 }, { a: 0.5, b: 0 }], 'p');
  assert.equal(d.n, 4);
  assert.equal(round(d.diff, 4), 0.75);
  assert.equal(d.excludes_zero, true);
  const z = pairedDiff([{ a: 1, b: 1 }, { a: 0, b: 0 }], 'z');
  assert.deepEqual(z.ci, [0, 0]);
  assert.equal(z.excludes_zero, false);
  assert.equal(pairedDiff([], 'e').diff, null);
});

test('median and round', () => {
  assert.equal(median([3, 1, 2, 10]), 2.5);
  assert.equal(round(0.125, 2), 0.13);
  assert.equal(round(-0.125, 2), -0.13);
});

test('toYaml: quotes what YAML would misread', () => {
  assert.equal(toYaml({ a: 'plain', b: 'two words', c: 'true', d: '1.7.0', e: null, f: [], g: { h: [1, { i: 'x' }] } }),
    'a: plain\nb: "two words"\nc: "true"\nd: "1.7.0"\ne: null\nf: []\ng:\n  h:\n    - 1\n    - i: x\n');
});
