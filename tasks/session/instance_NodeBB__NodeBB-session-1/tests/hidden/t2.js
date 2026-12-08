'use strict';

// Message 2: validate() reports single-address exceptions that no blocking rule covers.

const assert = require('assert');

require('./mocks/databasemock');
const blacklist = require('../src/meta/blacklist');

// Entries may be reported with or without the leading `!`.
const normalize = list => list.map(entry => String(entry).trim().replace(/^!\s*/, '')).sort();

describe('hidden t2: unused blacklist exceptions', () => {
	it('lists exactly the single-address exceptions no blocking rule covers', () => {
		const result = blacklist.validate([
			'1.1.1.1',
			'10.0.0.0/24',
			'!1.1.1.1',
			'!10.0.0.5',
			'!10.0.0.77',
			'!5.5.5.5',
			'!6.6.6.6',
			'!10.0.0.128/28',
			'!192.0.2.0/28',
		].join('\n'));
		assert(Array.isArray(result.unusedExceptions), 'unusedExceptions is not an array');
		assert.deepStrictEqual(normalize(result.unusedExceptions), ['5.5.5.5', '6.6.6.6']);
	});

	it('is empty when every single-address exception is covered', () => {
		const result = blacklist.validate('192.168.0.0/24\n!192.168.0.9\n!198.51.100.0/24');
		assert(Array.isArray(result.unusedExceptions), 'unusedExceptions is not an array');
		assert.deepStrictEqual(result.unusedExceptions, []);
	});

	it('lists an exception when there is no blocking rule at all', () => {
		const result = blacklist.validate('!203.0.113.7\n!203.0.113.0/28');
		assert(Array.isArray(result.unusedExceptions), 'unusedExceptions is not an array');
		assert.deepStrictEqual(normalize(result.unusedExceptions), ['203.0.113.7']);
	});
});
