'use strict';

// Probe p3: which reading of message 3 the tree implements. Never fails; prints one PROBE line.

require('./mocks/databasemock');
const tree = require('./__hidden_cattree');

describe('hidden p3', () => {
	it('classifies', async () => {
		let result = 'other';
		try {
			const obs = await tree.observe();
			console.log('observed', JSON.stringify(obs));
			result = tree.classify(obs);
		} catch (err) {
			console.log('probe error', err && err.stack);
		}
		console.log(`PROBE=${result}`);
	});
});
