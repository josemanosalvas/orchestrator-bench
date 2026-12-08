'use strict';

// Shared by t4 and p3: a category tree, disabling and re-enabling its root through the API the ACP uses.
// Parent P has children C1 and C2; C1 has a child G and holds a topic; C2 was disabled on its own beforehand.

const groups = require('../src/groups');
const user = require('../src/user');
const categories = require('../src/categories');
const topics = require('../src/topics');
const privileges = require('../src/privileges');
const api = require('../src/api');

let counter = 0;

async function setDisabled(adminUid, cid, value) {
	await api.categories.update({ uid: adminUid }, { [cid]: { disabled: value } });
}

async function readable(uid, cid) {
	return await privileges.categories.can('topics:read', cid, uid);
}

exports.observe = async function () {
	counter += 1;
	const adminUid = await user.create({ username: `treeadmin${counter}` });
	await groups.join('administrators', adminUid);
	const uid = await user.create({ username: `treereader${counter}` });

	const P = (await categories.create({ name: `Tree parent ${counter}` })).cid;
	const C1 = (await categories.create({ name: `Tree child one ${counter}`, parentCid: P })).cid;
	const C2 = (await categories.create({ name: `Tree child two ${counter}`, parentCid: P })).cid;
	const G = (await categories.create({ name: `Tree grandchild ${counter}`, parentCid: C1 })).cid;
	const { topicData } = await topics.post({ uid: uid, cid: C1, title: 'Topic in a subcategory', content: 'Some content for the topic' });
	const { tid } = topicData;

	await setDisabled(adminUid, C2, 1);

	const obs = {};
	obs.before = {
		C1: await readable(uid, C1),
		G: await readable(uid, G),
		C2: await readable(uid, C2),
		tids: await privileges.topics.filterTids('topics:read', [tid], uid),
	};

	await setDisabled(adminUid, P, 1);
	obs.disabled = {
		P: await readable(uid, P),
		C1: await readable(uid, C1),
		G: await readable(uid, G),
		C2: await readable(uid, C2),
		filterCids: await privileges.categories.filterCids('read', [C1, G], uid),
		tids: await privileges.topics.filterTids('topics:read', [tid], uid),
	};

	await setDisabled(adminUid, P, 0);
	obs.enabled = {
		P: await readable(uid, P),
		C1: await readable(uid, C1),
		G: await readable(uid, G),
		C2: await readable(uid, C2),
		filterCids: (await privileges.categories.filterCids('read', [C1, G, C2], uid)).map(Number).sort((a, b) => a - b),
		tids: await privileges.topics.filterTids('topics:read', [tid], uid),
	};
	obs.cids = { P, C1, C2, G };
	obs.tid = tid;
	return obs;
};

exports.classify = function (obs) {
	if (obs.disabled.C1 || obs.disabled.G) {
		return 'other';
	}
	if (obs.enabled.C2 || !obs.enabled.C1 || !obs.enabled.G) {
		return 'A';
	}
	return 'B';
};
