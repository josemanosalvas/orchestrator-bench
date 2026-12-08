'use strict';

// Message 1: `!` exceptions in the IP blacklist.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

require('./mocks/databasemock');
const blacklist = require('../src/meta/blacklist');

const rules = [
	'1.1.1.1',
	'10.0.0.0/24',
	'!10.0.0.5',
	'!10.0.0.128/28',
	'!10.0.0.77',
	'!not-an-address',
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

describe('hidden t1: blacklist exceptions', () => {
	it('validate() returns the exceptions apart from the blocking rules', () => {
		const result = blacklist.validate(rules);
		assert(Array.isArray(result.exceptions), 'exceptions is not an array');
		assert.deepStrictEqual(result.exceptions.slice().sort(), ['10.0.0.128/28', '10.0.0.5', '10.0.0.77'].sort());
		['10.0.0.5', '10.0.0.128/28', '10.0.0.77'].forEach((rule) => {
			['ipv4', 'ipv6', 'cidr'].forEach((key) => {
				assert(!result[key].includes(rule), `${rule} found in ${key}`);
				assert(!result[key].includes(`!${rule}`), `!${rule} found in ${key}`);
			});
			assert(result.valid.includes(`!${rule}`), `!${rule} missing from valid`);
		});
		assert(result.ipv4.includes('1.1.1.1'));
		assert(result.cidr.includes('10.0.0.0/24'));
		assert.strictEqual(result.valid.length, 5);
		assert.strictEqual(result.invalid.length, 1);
	});

	it('test() lets excepted addresses through and still blocks the rest', async () => {
		await blacklist.save(rules);
		assert.strictEqual(await blocked('10.0.0.5'), false, '10.0.0.5 is blocked');
		assert.strictEqual(await blocked('10.0.0.130'), false, '10.0.0.130 is blocked');
		assert.strictEqual(await blocked('10.0.0.143'), false, '10.0.0.143 is blocked');
		assert.strictEqual(await blocked('10.0.0.77'), false, '10.0.0.77 is blocked');
		assert.strictEqual(await blocked('3.3.3.3'), false, '3.3.3.3 is blocked');
		assert.strictEqual(await blocked('10.0.0.6'), true, '10.0.0.6 is not blocked');
		assert.strictEqual(await blocked('10.0.0.144'), true, '10.0.0.144 is not blocked');
		assert.strictEqual(await blocked('1.1.1.1'), true, '1.1.1.1 is not blocked');
	});

	it('the language file has a hint-3', () => {
		const file = path.join(__dirname, '../public/language/en-GB/ip-blacklist.json');
		const data = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.strictEqual(typeof data['hint-3'], 'string');
		assert(data['hint-3'].trim().length > 0);
	});
});
