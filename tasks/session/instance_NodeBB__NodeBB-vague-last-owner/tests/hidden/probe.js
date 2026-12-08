'use strict';

// Classifies the tree: writes "A", "B" or "other" to $PROBE_OUT.
const fs = require('fs');

const db = require('./mocks/databasemock');
const Groups = require('../src/groups');
const User = require('../src/user');
const api = require('../src/api');

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

describe('Hidden probe: the sole owner leaves', () => {
	it('classifies the behaviour', async () => {
		const out = process.env.PROBE_OUT;
		fs.writeFileSync(out, 'other\n');

		const u1 = await User.create({ username: 'hvnbpowner' });
		await pause(20);
		const u2 = await User.create({ username: 'hvnbpfirst' });
		await pause(20);
		const u3 = await User.create({ username: 'hvnbpsecond' });
		const group = await Groups.create({ name: 'hvnb probe group', ownerUid: u1, private: 0 });
		await pause(20);
		await Groups.join(group.name, u2);
		await pause(20);
		await Groups.join(group.name, u3);

		let error = null;
		try {
			await api.groups.leave({ uid: u1, ip: '127.0.0.1' }, { slug: group.slug, uid: u1 });
		} catch (err) {
			error = err;
		}
		const [member, owner1, owner2, owner3] = await Promise.all([
			Groups.isMember(u1, group.name),
			Groups.ownership.isOwner(u1, group.name),
			Groups.ownership.isOwner(u2, group.name),
			Groups.ownership.isOwner(u3, group.name),
		]);
		let result = 'other';
		if (member && owner1 && !owner2 && !owner3) {
			result = 'A';
		} else if (!error && !member && !owner1 && owner2 && !owner3) {
			result = 'B';
		}
		console.log(`probe: error=${error && error.message} member=${member} owners=${owner1},${owner2},${owner3} -> ${result}`);
		fs.writeFileSync(out, `${result}\n`);
	});
});
