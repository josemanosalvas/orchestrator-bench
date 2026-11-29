import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPoller } from '../src/poller.js';
import { loadConfig } from '../src/config/load.js';
import { PollError } from '../src/errors.js';

test('hands items to onItems, capped at maxItems', async () => {
  const seen = [];
  const poller = createPoller({
    config: loadConfig({}, { maxItems: 2 }),
    fetchFeed: async () => [1, 2, 3],
    onItems: (items) => seen.push(...items),
  });
  assert.equal(await poller.pollOnce(), 2);
  assert.deepEqual(seen, [1, 2]);
});

test('retries failed fetches, then gives up with PollError', async () => {
  let calls = 0;
  const poller = createPoller({
    config: loadConfig({}, { retries: 2 }),
    fetchFeed: async () => { calls++; throw new Error('boom'); },
  });
  await assert.rejects(poller.pollOnce(), (err) => err instanceof PollError && err.cause.message === 'boom');
  assert.equal(calls, 3);
});

test('a later attempt can succeed', async () => {
  let calls = 0;
  const poller = createPoller({
    config: loadConfig({}, { retries: 1 }),
    fetchFeed: async () => { if (++calls === 1) throw new Error('flaky'); return ['x']; },
  });
  assert.equal(await poller.pollOnce(), 1);
});
