'use strict';

const assert = require('assert');

const db = require('./mocks/databasemock');
const Groups = require('../src/groups');
const User = require('../src/user');
const api = require('../src/api');

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

describe('Hidden: the last owner leaving a group', () => {
	let u1;
	let u2;
	let u3;
	let u4;
	let u5;

	before(async () => {
		// Non-administrators, created in this order so that account age and join order agree.
		u1 = await User.create({ username: 'hvnbowner' });
		await pause(20);
		u2 = await User.create({ username: 'hvnbfirst' });
		await pause(20);
		u3 = await User.create({ username: 'hvnbsecond' });
		await pause(20);
		u4 = await User.create({ username: 'hvnbcoowner' });
		await pause(20);
		u5 = await User.create({ username: 'hvnbmember' });
	});

	it('lets the sole owner leave and makes the longest-standing remaining member the owner', async () => {
		const group = await Groups.create({ name: 'hvnb sole owner', ownerUid: u1, private: 0 });
		await pause(20);
		await Groups.join(group.name, u2);
		await pause(20);
		await Groups.join(group.name, u3);
		assert.strictEqual(await Groups.ownership.isOwner(u2, group.name), false, 'setup: u2 must not start as owner');

		await api.groups.leave({ uid: u1, ip: '127.0.0.1' }, { slug: group.slug, uid: u1 });

		assert.strictEqual(await Groups.isMember(u1, group.name), false, 'the owner should have left');
		assert.strictEqual(await Groups.ownership.isOwner(u1, group.name), false, 'the leaver should no longer be an owner');
		assert.strictEqual(await Groups.isMember(u2, group.name), true);
		assert.strictEqual(await Groups.isMember(u3, group.name), true);
		assert.strictEqual(await Groups.ownership.isOwner(u2, group.name), true, 'the longest-standing remaining member should be owner');
		assert.strictEqual(await Groups.ownership.isOwner(u3, group.name), false, 'only the longest-standing member should be promoted');
	});

	it('promotes nobody when another owner remains', async () => {
		const group = await Groups.create({ name: 'hvnb two owners', ownerUid: u1, private: 0 });
		await pause(20);
		await Groups.join(group.name, u5);
		await pause(20);
		await Groups.join(group.name, u4);
		await Groups.ownership.grant(u4, group.name);

		await api.groups.leave({ uid: u1, ip: '127.0.0.1' }, { slug: group.slug, uid: u1 });

		assert.strictEqual(await Groups.isMember(u1, group.name), false, 'the owner should have left');
		assert.strictEqual(await Groups.ownership.isOwner(u4, group.name), true, 'the other owner stays owner');
		assert.strictEqual(await Groups.ownership.isOwner(u5, group.name), false, 'nobody else should be promoted');
	});
});
