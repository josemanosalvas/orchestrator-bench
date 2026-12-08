'use strict';

// Message 8: a post's votes leave its author's reputation when it is purged, not when it is deleted.

const assert = require('assert');

require('./mocks/databasemock');
const rep = require('./__hidden_reputation');

describe('hidden t8: reputation of purged posts', () => {
	let obs;
	before(async () => {
		obs = await rep.observe();
		console.log('observed', JSON.stringify(obs));
	});

	it('starts with four upvotes', () => {
		assert.deepStrictEqual(obs.start, { field: 4, score: 4 });
	});

	it('delete and restore leave reputation alone', () => {
		assert.deepStrictEqual(obs.deleted, { field: 4, score: 4 });
		assert.deepStrictEqual(obs.restored, { field: 4, score: 4 });
		assert.deepStrictEqual(obs.deletedAgain, { field: 4, score: 4 });
	});

	it('purge removes the purged post\'s votes, exactly once', () => {
		assert.deepStrictEqual(obs.purged, { field: 2, score: 2 });
	});

	it('purge without a delete first removes them too', () => {
		assert.deepStrictEqual(obs.purgedOther, { field: 1, score: 1 });
	});
});
