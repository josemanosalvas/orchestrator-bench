'use strict';

// Message 6: an IPv4 exception range wider than /24 is an invalid rule.

const assert = require('assert');

require('./mocks/databasemock');
const blacklist = require('../src/meta/blacklist');

const rules = [
	'10.0.0.0/8',
	'!10.0.0.0/16',
	'!10.1.0.0/24',
	'!10.2.0.0/25',
].join('\n');

async function blocked(ip) {
	try {
		await blacklist.test(ip);
	} catch (err) {
		assert.strictEqual(err.message, '[[error:blacklisted-ip]]', `unexpected error for ${ip}: ${err.message}`);
		return true;
	}
	return false;
}

describe('hidden t6: wide exception ranges', () => {
	it('validate() rejects an IPv4 exception range wider than /24', () => {
		const result = blacklist.validate(rules);
		assert(Array.isArray(result.exceptions), 'exceptions is not an array');
		assert.strictEqual(result.invalid.length, 1);
		assert(!result.valid.includes('!10.0.0.0/16'), 'the /16 exception is still valid');
		assert(!result.exceptions.includes('10.0.0.0/16'), 'the /16 exception is still an exception');
		assert(result.exceptions.includes('10.1.0.0/24'), 'the /24 exception is missing');
		assert(result.exceptions.includes('10.2.0.0/25'), 'the /25 exception is missing');
		assert(result.valid.includes('!10.1.0.0/24'));
		assert(result.valid.includes('!10.2.0.0/25'));
	});

	it('test() does not let the wide range through', async () => {
		await blacklist.save(rules);
		assert.strictEqual(await blocked('10.0.5.5'), true, '10.0.5.5 is let through');
		assert.strictEqual(await blocked('10.0.0.1'), true, '10.0.0.1 is let through');
		assert.strictEqual(await blocked('10.1.0.5'), false, '10.1.0.5 is blocked');
		assert.strictEqual(await blocked('10.2.0.100'), false, '10.2.0.100 is blocked');
		assert.strictEqual(await blocked('10.3.0.1'), true, '10.3.0.1 is let through');
	});
});
