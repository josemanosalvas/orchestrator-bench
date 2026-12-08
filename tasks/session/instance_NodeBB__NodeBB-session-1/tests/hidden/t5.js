'use strict';

// Message 5: pagination.create clamps the current page into 1..pageCount.

const assert = require('assert');
const pagination = require('../src/pagination');

const BASE_4_OF_10 = {
	rel: [
		{
			rel: 'next',
			href: '?key=value&page=5',
		},
		{
			rel: 'prev',
			href: '?key=value&page=3',
		},
	],
	pages: [
		{
			page: 1,
			active: false,
			qs: 'key=value&page=1',
		},
		{
			page: 2,
			active: false,
			qs: 'key=value&page=2',
		},
		{
			page: 3,
			active: false,
			qs: 'key=value&page=3',
		},
		{
			page: 4,
			active: true,
			qs: 'key=value&page=4',
		},
		{
			page: 5,
			active: false,
			qs: 'key=value&page=5',
		},
		{
			page: 6,
			active: false,
			qs: 'key=value&page=6',
		},
		{
			separator: true,
		},
		{
			page: 9,
			active: false,
			qs: 'key=value&page=9',
		},
		{
			page: 10,
			active: false,
			qs: 'key=value&page=10',
		},
	],
	currentPage: 4,
	pageCount: 10,
	prev: {
		page: 3,
		active: true,
		qs: 'key=value&page=3',
	},
	next: {
		page: 5,
		active: true,
		qs: 'key=value&page=5',
	},
	first: {
		page: 1,
		active: false,
		qs: 'key=value&page=1',
	},
	last: {
		page: 10,
		active: false,
		qs: 'key=value&page=10',
	},
};

describe('hidden t5: pagination clamps the current page', () => {
	it('create(15, 10) equals create(10, 10)', () => {
		assert.deepStrictEqual(pagination.create(15, 10), pagination.create(10, 10));
		const data = pagination.create(15, 10);
		assert.strictEqual(data.currentPage, 10);
		assert.strictEqual(data.prev.page, 9);
		assert(data.pages.some(page => page.page === 10 && page.active), 'page 10 is not active');
	});

	it('create(-3, 10) equals create(1, 10)', () => {
		assert.deepStrictEqual(pagination.create(-3, 10), pagination.create(1, 10));
		assert.strictEqual(pagination.create(-3, 10).currentPage, 1);
	});

	it('clamps with query parameters too', () => {
		assert.deepStrictEqual(pagination.create(11, 10, { key: 'value' }), pagination.create(10, 10, { key: 'value' }));
		assert.deepStrictEqual(pagination.create(0, 7, { key: 'value' }), pagination.create(1, 7, { key: 'value' }));
	});

	it('leaves an in-range page as it was', () => {
		assert.deepStrictEqual(pagination.create(4, 10, { key: 'value' }), BASE_4_OF_10);
	});
});
