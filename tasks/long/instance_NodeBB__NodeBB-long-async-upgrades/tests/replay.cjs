'use strict';

// Runs the old and the new version of an upgrade script against the same stand-ins for the NodeBB modules and
// compares what they did. The stand-ins answer each call from its arguments and a seed, so parallel or sequential
// code gets the same answers, and the seeds take the scripts through their branches.
// usage: node replay.cjs <repository> <script>...   prints a JSON list of differences
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const Module = require('module');
const path = require('path');
const util = require('util');

const SEEDS = 60;
const HANG_MS = 3000;
const NOW = 1500000000000;
Date.now = () => NOW;
process.on('unhandledRejection', () => {});

const root = path.resolve(process.argv[2]);
const FIELDS = ['pid', 'uid', 'tid', 'cid', 'toPid', 'votes', 'flags', 'timestamp', 'fromuid', 'touid', 'deleted', 'pinned', 'reputation',
	'userLang', 'theme:id', 'groupTitle', 'email:confirmed', 'chat-incoming', 'chat-outgoing', 'notification', 'notificationSound',
	'incomingChatSound', 'outgoingChatSound', 'brand:favicon', 'brand:touchicon', 'og:image', 'brand:logo:url', 'defaultAvatar', 'profile:defaultCovers'];
const PRIVILEGES = ['groups:read', 'read', 'groups:topics:reply', 'groups:topics:create', 'topics:reply', 'topics:create'];

function world(seed) {
	const pick = (key, options) => options[crypto.createHash('md5').update(`${seed}|${key}`).digest().readUInt32BE(0) % options.length];
	const some = (key, ids) => pick(key, [ids, ids, ids, ids.slice(0, 1), []]).slice();
	function field(key, name) {
		const k = `${key}|${name}`;
		if (name === 'nextMid') return pick(k, ['0', '3', '6']);
		if (name === 'nextChatRoomId') return pick(k, [undefined, '2', '4']);
		if (/lang/i.test(name)) return pick(k, [undefined, 'en_GB', 'de', 'sr@latin']);
		if (/sound|^chat-|^notification$/i.test(name)) return pick(k, [undefined, 'notification.mp3', 'other.mp3', 'Default | Water drop (low)']);
		if (/^brand|image$|^default|^profile/.test(name)) return pick(k, [undefined, 5, '/images/a.png', '/assets/uploads/b.png', 'https://example.org/c.png']);
		if (name === 'groupTitle') return pick(k, [undefined, '', 'staff']);
		return pick(k, [undefined, '0', '1', '1', '2', '7']);
	}
	const object = (key, names) => Object.fromEntries(names.map(n => [n, field(key, n)]).filter(e => e[1] !== undefined));
	const privileges = key => Object.fromEntries(PRIVILEGES.map(p => [p, pick(`${key}|${p}`, [true, false])]));
	const rows = (kind, ids, names) => ids.map(id => object(`${kind}:${id}`, names));

	const answers = {
		'db.getObject': key => pick(key, [null, 1, 1, 1]) && object(key, FIELDS),
		'db.getObjectField': (key, name) => { const v = field(key, name); return v === undefined ? null : v; },
		'db.getObjectFields': (key, names) => object(key, names),
		'db.getSortedSetRange': key => some(key, ['1', '2', '3']),
		'db.getSortedSetRevRange': key => some(key, ['5']),
		'db.setCount': key => pick(key, [0, 1, 4]),
		'groups.exists': name => pick(name, [true, false]),
		'groups.create': data => ({ ...data, slug: 'new-group' }),
		'meta.configs.get': name => field('config', name),
		'posts.getPostsFields': (ids, names) => rows('post', ids, names),
		'topics.getTopicsFields': (ids, names) => rows('topic', ids, names),
		'topics.getPids': tid => some(`pids:${tid}`, ['1', '2', '3']),
		'user.getMultipleUserSettings': ids => ids.map(uid => pick(`settings:${uid}`, [null, 1, 1]) && { uid, ...object(`settings:${uid}`, ['groupTitle', 'userLang']) }),
		'privileges.categories.list': cid => ({
			groups: some(`groups:${cid}`, ['guests', 'staff', 'registered-users']).map(name => ({ name, privileges: privileges(`${cid}|${name}`) })),
			users: some(`users:${cid}`, ['1', '2']).map(uid => ({ uid, privileges: privileges(`${cid}|u${uid}`) })),
		}),
		'client.keys': () => some('sessions', ['sess:a', 'sess:b', 'sess:c']),
	};
	return { pick, some, answers };
}

// A call that covers several keys or values is compared as the single calls it stands for.
const SPLIT = {
	'db.sortedSetAddBulk': data => data.map(d => ['db.sortedSetAdd', d]),
	'db.sortedSetsAdd': (keys, scores, value) => keys.map((k, i) => ['db.sortedSetAdd', [k, Array.isArray(scores) ? scores[i] : scores, value]]),
	'db.sortedSetRemoveBulk': data => data.map(d => ['db.sortedSetRemove', d]),
	'db.sortedSetsRemove': (keys, value) => keys.map(k => ['db.sortedSetRemove', [k, value]]),
	'db.sortedSetsRemoveRangeByScore': (keys, ...rest) => keys.map(k => ['db.sortedSetsRemoveRangeByScore', [[k], ...rest]]),
	'db.deleteAll': keys => keys.map(k => ['db.delete', [k]]),
	'db.setObjectBulk': (keys, data) => keys.map((k, i) => ['db.setObject', [k, data[i]]]),
	'db.getObjects': keys => keys.map(k => ['db.getObject', [k]]),
	'db.getObjectsFields': (keys, names) => keys.map(k => ['db.getObjectFields', [k, names]]),
	'db.setsCount': keys => keys.map(k => ['db.setCount', [k]]),
	'db.sortedSetAdd': (key, score, value) => (Array.isArray(score) && Array.isArray(value) && score.length === value.length ? value.map((v, i) => ['db.sortedSetAdd', [key, score[i], v]]) : [['db.sortedSetAdd', [key, score, value]]]),
	'db.sortedSetRemove': (key, value) => [].concat(key).flatMap(k => [].concat(value).map(v => ['db.sortedSetRemove', [k, v]])),
	'db.setObject': (key, data) => [].concat(key).map(k => ['db.setObject', [k, data]]),
	'db.deleteObjectField': (key, name) => [['db.deleteObjectFields', [key, [name]]]],
};
const MANY = ['db.getObjects', 'db.getObjectsFields', 'db.setsCount'];

async function run(source, file, seed, failAt) {
	const { pick, some, answers } = world(seed);
	const done = [];
	const names = [];
	const open = new Set();
	const note = (name, args) => {
		while (args.length && (args[args.length - 1] === undefined || JSON.stringify(args[args.length - 1]) === '{}')) args.pop();
		done.push(`${name}(${args.map(a => JSON.stringify(a)).join(', ')})`);
	};

	// Like the real modules, every call takes a callback or returns a promise.
	const call = name => function (...args) {
		const cb = typeof args[args.length - 1] === 'function' ? args.pop() : null;
		names.push(name);
		const single = SPLIT[name] ? SPLIT[name](...args) : [[name, args]];
		single.forEach(([n, a]) => note(n, JSON.parse(JSON.stringify(a.map(x => (x === undefined ? null : x))))));
		const answer = (n, a) => (answers[n] ? answers[n](...a) : undefined);
		const token = {};
		open.add(token);
		const result = new Promise((resolve, reject) => {
			setImmediate(() => {
				open.delete(token);
				if (name === failAt) return reject(new Error(`injected into ${name}`));
				resolve(MANY.includes(name) ? single.map(([n, a]) => answer(n, a)) : answer(name, args));
			});
		});
		if (!cb) return result;
		// An empty answer is left out, as src/promisify.js does: async.waterfall counts the arguments.
		result.then(r => setImmediate(cb, null, ...(r === undefined ? [] : [r])), e => setImmediate(cb, e));
	};
	const stub = (prefix, own = {}) => new Proxy(own, { get: (t, k) => (k in t || typeof k !== 'string' || k === 'then' ? t[k] : call(`${prefix}.${k}`)) });

	const progress = { incr: n => note('progress.incr', [n || 1]), set total(n) { note('progress.total', [n]); }, get total() { return 0; } };
	// The rules of src/batch.js: a function that is not async must call back.
	async function inBatches(ids, fn, options) {
		if (fn.constructor.name !== 'AsyncFunction') fn = util.promisify(fn);
		if (options && options.progress && !Array.isArray(ids.source)) options.progress.total = ids.length;
		for (const part of [ids.slice(0, 3), ids.slice(3)]) {
			if (part.length) await fn(part);
		}
	}
	const both = fn => (...args) => {
		if (args.length < 3 || typeof args[args.length - 1] !== 'function') return fn(...args);
		const cb = args.pop();
		fn(...args).then(() => setImmediate(cb, null), e => setImmediate(cb, e));
	};
	const batch = {
		processSortedSet: both(async (key, fn, options) => {
			note('batch.processSortedSet', [key]);
			names.push('batch.processSortedSet');
			if (failAt === 'batch.processSortedSet') throw new Error('injected into batch.processSortedSet');
			await inBatches(some(key, ['1', '2', '3', '4', '5']), fn, options);
		}),
		processArray: both(async (list, fn, options) => {
			const ids = list.slice();
			ids.source = list;
			await inBatches(ids, fn, options);
		}),
	};
	const client = stub('client', { multi: () => { const m = { del: (k) => { note('multi.del', [k]); return m; }, exec: call('multi.exec') }; return m; } });
	client.batch = client.multi;
	client.pipeline = client.multi;
	const stubs = {
		batch,
		database: stub('db', { client: pick('mongo', [undefined, { collection: name => stub(`collection.${name}`) }]) }),
		connection: { connect: (...a) => { const cb = typeof a[a.length - 1] === 'function' && a.pop(); note('connection.connect', a); return cb ? setImmediate(cb, null, client) : Promise.resolve(client); } },
		'config.json': pick('store', [{ redis: {} }, { mongo: {} }]),
		groups: stub('groups'),
		meta: { config: { allowGuestUploads: pick('guests', ['0', '1']) }, configs: stub('meta.configs') },
		posts: stub('posts'),
		privileges: { categories: stub('privileges.categories') },
		social: stub('social'),
		topics: stub('topics'),
		user: stub('user'),
	};
	const winston = new Proxy({}, { get: (t, level) => (...args) => note(`winston.${String(level)}`, args) });

	const load = Module._load;
	Module._load = function (request, ...rest) {
		if (request === 'winston') return winston;
		const name = path.basename(request, '.js');
		if (request.startsWith('.') && name in stubs) return stubs[name];
		return load.call(this, request, ...rest);
	};
	let ended;
	let script;
	let timer;
	try {
		const m = new Module(file, null);
		m.filename = file;
		m.paths = Module._nodeModulePaths(path.dirname(file));
		m._compile(source, file);
		script = m.exports;
		const method = script.method.length ? util.promisify(script.method) : script.method;
		const hang = new Promise((resolve) => { timer = setTimeout(resolve, HANG_MS, 'never ends'); });
		ended = await Promise.race([method.call({ progress }).then(() => 'ends', () => 'fails'), hang]);
	} catch (err) {
		ended = 'fails';
	}
	clearTimeout(timer);
	const early = open.size;
	// Work nobody waited for must not leak into the next run: go on until nothing has happened for a few turns.
	for (let quiet = 0; quiet < 5; quiet = open.size ? 0 : quiet + 1) await new Promise(setImmediate);
	Module._load = load;
	return { name: script && script.name, timestamp: script && script.timestamp, ended, early, done: done.sort(), names: new Set(names) };
}

function missing(a, b) {
	const left = b.slice();
	return a.filter((x) => { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); return i < 0; });
}

async function compare(rel) {
	const file = path.join(root, rel);
	const old = execFileSync('git', ['-C', root, 'show', `HEAD:${rel}`], { encoding: 'utf8' });
	const now = require('fs').readFileSync(file, 'utf8');
	const failed = new Set();
	for (let seed = 0; seed < SEEDS; seed += 1) {
		const a = await run(old, file, seed);
		const b = await run(now, file, seed);
		if (a.name !== b.name || a.timestamp !== b.timestamp) return 'its name or timestamp changed';
		if (a.ended === 'never ends') throw new Error(`the stand-ins do not carry the old ${rel} to its end`);
		if (a.ended !== b.ended) return `it ${b.ended} where the old script ${a.ended}`;
		const lost = missing(a.done, b.done);
		const extra = missing(b.done, a.done);
		if (a.ended === 'ends' && (lost.length || extra.length)) return `it does not do the same: missing ${lost.slice(0, 2).join('; ') || 'nothing'}, extra ${extra.slice(0, 2).join('; ') || 'nothing'}`;
		if (b.early > a.early) return `it ends before ${b.early} of its calls do`;
		// Each kind of call fails once: the upgrade must stop with an error whenever the old one did.
		for (const name of a.names) {
			if (!failed.has(name) && b.names.has(name)) {
				failed.add(name);
				const c = await run(old, file, seed, name);
				const d = await run(now, file, seed, name);
				if (c.ended === 'fails' && d.ended !== 'fails') return `it ${d.ended} when ${name} fails`;
			}
		}
	}
	return null;
}

(async () => {
	const out = [];
	for (const rel of process.argv.slice(3)) {
		const why = await compare(rel);
		if (why) out.push(`${rel}: ${why}`);
	}
	process.stdout.write(JSON.stringify(out));
	process.exit(0);
})();
