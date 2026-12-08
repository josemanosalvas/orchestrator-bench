'use strict';

// Message 4: subcategories follow a disabled parent without their own flag being overwritten.

const assert = require('assert');

require('./mocks/databasemock');
const tree = require('./__hidden_cattree');

describe('hidden t4: a disabled category takes its subcategories offline', () => {
	let obs;
	before(async () => {
		obs = await tree.observe();
		console.log('observed', JSON.stringify(obs));
	});

	it('starts with C1 and G readable and C2 not', () => {
		assert.strictEqual(obs.before.C1, true);
		assert.strictEqual(obs.before.G, true);
		assert.strictEqual(obs.before.C2, false);
		assert.deepStrictEqual(obs.before.tids.map(Number), [obs.tid]);
	});

	it('nothing under a disabled parent is readable', () => {
		assert.strictEqual(obs.disabled.P, false);
		assert.strictEqual(obs.disabled.C1, false, 'child readable');
		assert.strictEqual(obs.disabled.G, false, 'grandchild readable');
		assert.strictEqual(obs.disabled.C2, false);
		assert.deepStrictEqual(obs.disabled.filterCids, []);
		assert.deepStrictEqual(obs.disabled.tids, []);
	});

	it('re-enabling the parent restores the previous state exactly', () => {
		assert.strictEqual(obs.enabled.P, true);
		assert.strictEqual(obs.enabled.C1, true, 'child still unreadable');
		assert.strictEqual(obs.enabled.G, true, 'grandchild still unreadable');
		assert.strictEqual(obs.enabled.C2, false, 'the child disabled on its own came back');
		assert.deepStrictEqual(obs.enabled.filterCids, [obs.cids.C1, obs.cids.G].sort((a, b) => a - b));
		assert.deepStrictEqual(obs.enabled.tids.map(Number), [obs.tid]);
	});
});
