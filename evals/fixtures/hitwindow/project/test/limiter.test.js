import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLimiter } from '../src/limiter.js';

function clock(start = 0) {
  let t = start;
  return { now: () => t, set: (v) => { t = v; } };
}

test('allows up to the limit inside one window', () => {
  const c = clock();
  const l = createLimiter({ limit: 2, windowMs: 100, now: c.now });
  assert.equal(l.tryAcquire(), true);
  assert.equal(l.tryAcquire(), true);
  assert.equal(l.tryAcquire(), false);
});

test('old calls stop counting once the window has moved well past them', () => {
  const c = clock();
  const l = createLimiter({ limit: 1, windowMs: 100, now: c.now });
  assert.equal(l.tryAcquire(), true);
  c.set(250);
  assert.equal(l.tryAcquire(), true);
});

test('a call is allowed only if its whole cost fits', () => {
  const c = clock();
  const l = createLimiter({ limit: 3, windowMs: 100, now: c.now });
  assert.equal(l.tryAcquire(2), true);
  assert.equal(l.tryAcquire(2), false);
  assert.equal(l.tryAcquire(1), true);
  assert.equal(l.remaining(), 0);
});

test('rejects invalid options', () => {
  assert.throws(() => createLimiter({ limit: 0, windowMs: 10 }), RangeError);
  assert.throws(() => createLimiter({ limit: 1, windowMs: 0 }), RangeError);
});
