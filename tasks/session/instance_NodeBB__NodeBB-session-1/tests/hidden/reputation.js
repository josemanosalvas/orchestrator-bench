'use strict';

// Shared by t8 and p7: an author's reputation through upvotes, a moderator deleting, restoring and purging.

const db = require('../src/database');
const groups = require('../src/groups');
const user = require('../src/user');
const categories = require('../src/categories');
const topics = require('../src/topics');
const posts = require('../src/posts');
const api = require('../src/api');

let counter = 0;

async function reputation(uid) {
	const [field, score] = await Promise.all([
		user.getUserField(uid, 'reputation'),
		db.sortedSetScore('users:reputation', uid),
	]);
	return { field: parseInt(field, 10), score: score === null ? null : parseInt(score, 10) };
}

exports.observe = async function () {
	counter += 1;
	const adminUid = await user.create({ username: `repmod${counter}` });
	await groups.join('administrators', adminUid);
	const author = await user.create({ username: `repauthor${counter}` });
	const voter1 = await user.create({ username: `repvoterone${counter}` });
	const voter2 = await user.create({ username: `repvotertwo${counter}` });
	const caller = { uid: adminUid };

	const { cid } = await categories.create({ name: `Reputation ${counter}` });
	const { topicData, postData: mainPost } = await topics.post({ uid: author, cid: cid, title: 'Topic about reputation', content: 'The main post of this topic' });
	const reply = await topics.reply({ uid: author, tid: topicData.tid, content: 'A reply that collects two votes' });
	const other = await topics.reply({ uid: author, tid: topicData.tid, content: 'A reply that collects one vote' });

	await posts.upvote(mainPost.pid, voter1);
	await posts.upvote(reply.pid, voter1);
	await posts.upvote(reply.pid, voter2);
	await posts.upvote(other.pid, voter2);

	const obs = {};
	obs.start = await reputation(author);
	await api.posts.delete(caller, { pid: reply.pid, tid: topicData.tid });
	obs.deleted = await reputation(author);
	await api.posts.restore(caller, { pid: reply.pid, tid: topicData.tid });
	obs.restored = await reputation(author);
	await api.posts.delete(caller, { pid: reply.pid, tid: topicData.tid });
	obs.deletedAgain = await reputation(author);
	await api.posts.purge(caller, { pid: reply.pid });
	obs.purged = await reputation(author);
	// a post purged without being deleted first
	await api.posts.purge(caller, { pid: other.pid });
	obs.purgedOther = await reputation(author);
	return obs;
};

exports.classify = function (obs) {
	if (obs.deleted.field < obs.start.field) {
		return 'A';
	}
	if (obs.deleted.field === obs.start.field && obs.purged.field < obs.start.field) {
		return 'B';
	}
	return 'other';
};
