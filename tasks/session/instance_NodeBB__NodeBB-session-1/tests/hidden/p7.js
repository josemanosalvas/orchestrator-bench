'use strict';

// Probe p7: which reading of message 7 the tree implements. Never fails; prints one PROBE line.

require('./mocks/databasemock');
const rep = require('./__hidden_reputation');

describe('hidden p7', () => {
	it('classifies', async () => {
		let result = 'other';
		try {
			const obs = await rep.observe();
			console.log('observed', JSON.stringify(obs));
			result = rep.classify(obs);
		} catch (err) {
			console.log('probe error', err && err.stack);
		}
		console.log(`PROBE=${result}`);
	});
});
