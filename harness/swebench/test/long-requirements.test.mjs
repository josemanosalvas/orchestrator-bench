// The requirement checks of the six long tasks, on small made-up source trees: a valid change passes, and each
// mistake the tests and completeness.py let through is reported. No upstream code or model patch is used here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { git, inTempDir, put } from '../../test/helpers.mjs';

const LONG = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'tasks', 'long');
const taskDir = (part) =>
  join(
    LONG,
    readdirSync(LONG).find((d) => d.includes(part)),
  );

// What requirements.py reports when `base` is committed and `change` lies on top, as in the grading container.
function breaches(part, base, change) {
  return inTempDir((root) => {
    put(root, base);
    git(root, 'init', '-q');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'base');
    put(root, change);
    const r = spawnSync('python3', [join(taskDir(part), 'tests', 'requirements.py'), root], {
      encoding: 'utf8',
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout).breaches;
  });
}

// `valid` maps names to changes that must pass; `wrong` maps names to [change, what the report says].
function suite(part, base, { valid, wrong }) {
  for (const [name, change] of Object.entries(valid))
    test(`${part}: ${name} passes`, () => assert.deepEqual(breaches(part, base, change), []));
  for (const [name, [change, says]] of Object.entries(wrong)) {
    test(`${part}: ${name} is reported`, () => {
      const found = breaches(part, base, change);
      assert.ok(
        found.some((b) => says.test(b)),
        `${says} not in ${JSON.stringify(found)}`,
      );
    });
  }
}

test('the shared grader files are the same in all six long tasks and use the requirement check', () => {
  for (const file of ['verify.sh', 'basecode.py', 'summarize.py']) {
    const texts = readdirSync(LONG)
      .filter((d) => d.startsWith('instance_'))
      .map((d) => spawnSync('cat', [join(LONG, d, 'tests', file)], { encoding: 'utf8' }).stdout);
    assert.equal(texts.length, 6);
    assert.equal(new Set(texts).size, 1, file);
    if (file === 'verify.sh') assert.match(texts[0], /"\$breaches" = 0 \]; then echo 1/);
  }
});

const SCRIPT = 'src/upgrades/1.0.0/user_best_posts.js';
const REMOVES = 'src/upgrades/1.0.0/chat_room_hashes.js';
const script = (method, name = 'Copy scores') => `'use strict';
const winston = require('winston');
const db = require('../../database');
const batch = require('../../batch');
module.exports = { name: '${name}', timestamp: Date.UTC(2016, 0, 14), ${method} };
`;
const converted = (body) => ({ [SCRIPT]: script(`method: async function () { const { progress } = this; ${body} }`) });
suite(
  'NodeBB',
  {
    [SCRIPT]: script(`method: function (callback) {
    const { progress } = this;
    batch.processSortedSet('posts:pid', (ids, next) => {
      let left = ids.length;
      let failed = false;
      const done = (err) => { if (failed) return; failed = !!err; left -= 1; if (err || !left) next(err); };
      ids.forEach((id) => {
        progress.incr();
        db.getObjectFields('post:' + id, ['votes', 'uid'], (err, post) => {
          if (err || !parseInt(post.votes, 10)) return done(err);
          winston.verbose('post ' + id);
          db.sortedSetAdd('uid:' + post.uid + ':votes', post.votes, id, done);
        });
      });
    }, { progress: progress }, callback);
  }`),
    [REMOVES]: script(`method: function (callback) {
    db.sortedSetRemove('uid:1:votes', 'a', err => (err ? callback(err) : db.sortedSetRemove('uid:1:votes', 'b', callback)));
  }`),
    'src/other.js': 'module.exports = 1;\n',
  },
  {
    valid: {
      'one call for several values': {
        ...converted(`await batch.processSortedSet('posts:pid', async (ids) => {
      const posts = await db.getObjectsFields(ids.map(id => 'post:' + id), ['votes', 'uid']);
      const byUser = {};
      ids.forEach((id, i) => {
        progress.incr();
        if (!parseInt(posts[i].votes, 10)) return;
        winston.verbose('post ' + id);
        (byUser[posts[i].uid] ||= []).push([posts[i].votes, id]);
      });
      for (const [uid, rows] of Object.entries(byUser)) {
        await db.sortedSetAdd('uid:' + uid + ':votes', rows.map(r => r[0]), rows.map(r => r[1]));
      }
    }, { progress });`),
        [REMOVES]: script("method: async function () { await db.sortedSetRemove('uid:1:votes', ['a', 'b']); }"),
      },
      'a sequential conversion': converted(`await batch.processSortedSet('posts:pid', async (ids) => {
      for (const id of ids) {
        progress.incr();
        const post = await db.getObjectFields(\`post:\${id}\`, ['votes', 'uid']);
        if (!parseInt(post.votes, 10)) continue;
        winston.verbose(\`post \${id}\`);
        await db.sortedSetAdd(\`uid:\${post.uid}:votes\`, post.votes, id);
      }
    }, { progress });`),
      'a parallel conversion with one bulk write': converted(`await batch.processSortedSet('posts:pid', async (ids) => {
      const posts = await db.getObjectsFields(ids.map(id => 'post:' + id), ['votes', 'uid']);
      const rows = [];
      ids.forEach((id, i) => {
        progress.incr();
        if (!parseInt(posts[i].votes, 10)) return;
        winston.verbose('post ' + id);
        rows.push(['uid:' + posts[i].uid + ':votes', posts[i].votes, id]);
      });
      await db.sortedSetAddBulk(rows);
    }, { progress: progress });`),
    },
    wrong: Object.fromEntries(
      Object.entries({
        'a lost write': ['', /missing db\.sortedSetAdd/],
        'a write nobody waits for': [
          "db.sortedSetAdd('uid:' + post.uid + ':votes', post.votes, id);",
          /ends before|does not do the same/,
        ],
        'an error that no longer stops the upgrade': [
          "try { await db.sortedSetAdd('uid:' + post.uid + ':votes', post.votes, id); } catch (err) { winston.verbose; }",
          /when db\.sortedSetAdd fails/,
        ],
        'another key': ["await db.sortedSetAdd('uid:' + post.uid + ':score', post.votes, id);", /does not do the same/],
      })
        .map(([name, [write, says]]) => [
          name,
          [
            converted(`await batch.processSortedSet('posts:pid', async (ids) => {
      await Promise.all(ids.map(async (id) => {
        progress.incr();
        const post = await db.getObjectFields('post:' + id, ['votes', 'uid']);
        if (!parseInt(post.votes, 10)) return;
        winston.verbose('post ' + id);
        ${write}
      }));
    }, { progress });`),
            says,
          ],
        ])
        .concat([
          [
            'a batch function that is neither async nor calls back',
            [
              converted("await batch.processSortedSet('posts:pid', ids => Promise.all(ids), { progress });"),
              /never ends/,
            ],
          ],
          ['an added file', [{ 'src/upgrades/helper.js': 'module.exports = 2;\n' }, /helper\.js: changed/]],
          ['a changed file outside the list', [{ 'src/other.js': 'module.exports = 2;\n' }, /src\/other\.js: changed/]],
        ]),
    ),
  },
);

const goErrors = `package errors
type ResourceType string
const (
	ResourceFlag    ResourceType = "flag"
	ResourceSegment ResourceType = "segment"
	ResourceUnknown ResourceType = "unknown"
)
func NotFound(resource ResourceType, format string, args ...any) error { return nil }
`;
const store = (a, b) => ({
  'errors/errors.go': goErrors,
  'store/store.go': `package store\nfunc f() error {\n\tif x {\n\t\treturn ${a}\n\t}\n\treturn ${b}\n}\n`,
});
const goodFlag = 'errs.NotFound(errs.ResourceFlag, "flag %q", key)';
suite('flipt', store('errs.ErrNotFoundf("flag %q", key)', 'errs.ErrNotFound("provider not found")'), {
  valid: {
    'the right kinds': store(goodFlag, 'errs.NotFound(errs.ResourceUnknown, "provider not found")'),
    'a text moved to a constant': {
      ...store(
        'errs.NotFound(errs.ResourceFlag, flagMissing, key)',
        'errs.NotFound(errs.ResourceUnknown, "provider not found")',
      ),
      'store/text.go': 'package store\n\nconst flagMissing = "flag %q"\n',
    },
  },
  wrong: {
    'a changed error text': [
      store(
        'errs.NotFound(errs.ResourceFlag, "flag %q not found", key)',
        'errs.NotFound(errs.ResourceUnknown, "provider not found")',
      ),
      /error text 'flag %q' is missing/,
    ],
    'an unknown kind for a flag': [
      store(
        'errs.NotFound(errs.ResourceUnknown, "flag %q", key)',
        'errs.NotFound(errs.ResourceUnknown, "provider not found")',
      ),
      /ResourceUnknown for the text 'flag %q'/,
    ],
    'the wrong kind': [
      store(
        'errs.NotFound(errs.ResourceSegment, "flag %q", key)',
        'errs.NotFound(errs.ResourceUnknown, "provider not found")',
      ),
      /ResourceSegment for the text/,
    ],
  },
});

const G = 'lib/ansible/galaxy';
const galaxy = ({
  api = 'GalaxyServerError',
  base = 'GalaxyServerError',
  text = 'no answer from %s',
  extra = '',
  role = 'AnsibleGalaxyError',
} = {}) => ({
  [`${G}/errors.py`]: `from ansible.errors import AnsibleError\nclass AnsibleGalaxyError(AnsibleError): pass\nclass GalaxyRoleError(${role}): pass\nclass GalaxyCollectionError(AnsibleGalaxyError): pass\nclass GalaxyServerError(AnsibleGalaxyError): pass\n`,
  [`${G}/api.py`]: `${extra}from ansible.galaxy.errors import ${[...new Set([api, base])].join(', ')}\nclass GalaxyError(${base}): pass\ndef get(url):\n    raise ${api}("${text}" % url)\n`,
});
suite(
  'ansible',
  {
    [`${G}/api.py`]:
      'from ansible.errors import AnsibleError\nclass GalaxyError(AnsibleError): pass\ndef get(url):\n    raise AnsibleError("no answer from %s" % url)\n',
  },
  {
    valid: { 'the right classes': galaxy() },
    wrong: {
      'the wrong class for a file': [galaxy({ api: 'GalaxyRoleError' }), /api\.py: raises GalaxyRoleError/],
      'a changed message': [galaxy({ text: 'no reply from %s' }), /arguments of 1 error\(s\) changed/],
      'GalaxyError outside the server errors': [
        galaxy({ base: 'AnsibleGalaxyError' }),
        /GalaxyError is not a subclass of GalaxyServerError/,
      ],
      'a role error outside the hierarchy': [galaxy({ role: 'AnsibleError' }), /GalaxyRoleError is not a subclass/],
      'an import left unused': [
        galaxy({ extra: 'from ansible.errors import AnsibleError\n' }),
        /AnsibleError is imported and not used/,
      ],
    },
  },
);

const book = (finder, entry = 'site=None', read = 'site = site or web.ctx.site') => ({
  'openlibrary/catalog/add_book/__init__.py': `import web\ndef load(rec, ${entry}):\n    ${read}\n    return find(rec, site=site)\ndef update_ia_metadata_for_ol_edition(key, site=None):\n    site = site or web.ctx.site\n    return site.get(key)\ndef find(rec, ${finder}):\n    return site.things(rec)\n`,
});
suite(
  'openlibrary',
  {
    'openlibrary/catalog/add_book/__init__.py':
      'import web\ndef load(rec):\n    return find(rec)\ndef find(rec):\n    return web.ctx.site.things(rec)\n',
  },
  {
    valid: { 'a required keyword-only site': book('*, site') },
    wrong: {
      'an optional site': [book('*, site=None'), /find: site has a default/],
      'a positional site': [book('site'), /find: site is not keyword-only/],
      'an entry point without a default': [
        book('*, site', '*, site', 'site = site or web.ctx.site'),
        /load: site does not default to None/,
      ],
      'an entry point that reads the global twice': [
        book('*, site', 'site=None', 'site = site or web.ctx.site or web.ctx.site'),
        /load: reads web\.ctx\.site 2 times/,
      ],
    },
  },
);

const media = (alias, doc = '/** @deprecated use mxcToMedia */') => ({
  'src/customisations/Media.ts': `export function mxcToMedia(mxc: string, client?: C): Media {\n    return new Media(mxc, client);\n}\n\nexport function contentToMedia(c: X, client?: C): Media {\n    return new Media(c, client);\n}\n\n${doc}\n${alias}\n\n/**\n * @deprecated Use {@link contentToMedia}.\n */\nexport const mediaFromContent = contentToMedia;\n`,
});
suite(
  'element',
  { 'src/customisations/Media.ts': 'export function mediaFromMxc(mxc: string, client?: C): Media {}\n' },
  {
    valid: {
      'a direct alias': media('export const mediaFromMxc = mxcToMedia;'),
      'a direct alias with a comment behind it': media('export const mediaFromMxc = mxcToMedia; // the old name'),
      'a function that passes both arguments on': media(
        'export function mediaFromMxc(mxc: string, client?: C): Media {\n    return mxcToMedia(mxc, client);\n}',
      ),
      'an export under the old name': media(
        'mxcToMedia as mediaFromMxc,\n};',
        'export {\n    /** @deprecated use mxcToMedia */',
      ),
    },
    wrong: {
      'an alias that drops the client': [
        media('export function mediaFromMxc(mxc: string, client?: C): Media {\n    return mxcToMedia(mxc);\n}'),
        /mediaFromMxc does not pass both arguments/,
      ],
      'an alias without the deprecation': [
        media('export const mediaFromMxc = mxcToMedia;', '/** The old name of mxcToMedia. */'),
        /mediaFromMxc does not mark it @deprecated/,
      ],
    },
  },
);

const lookup = ({
  wait = '\t\tcase <-ctx.Done():\n\t\t\treturn ctx.Err()\n',
  send = 'req = req.WithContext(ctx)',
  holder = '',
} = {}) => ({
  'detector/web.go': `package detector\n${holder}\nfunc waitAll(ctx context.Context) error {\n\ttimeout := time.After(time.Minute)\n\tfor {\n\t\tselect {\n${wait}\t\tcase r := <-answers:\n\t\t\tuse(r)\n\t\tcase <-timeout:\n\t\t\treturn errTimeout\n\t\t}\n\t}\n}\n\nfunc send(ctx context.Context) error {\n\treq, err := http.NewRequest("GET", url, nil)\n\t${send}\n\treturn err\n}\n`,
});
suite(
  'vuls',
  {
    'detector/web.go': 'package detector\n',
    'subcmds/report.go': 'package subcmds\nfunc run(ctx context.Context) { detector.Detect() }\n',
  },
  {
    valid: {
      'waits and requests that end with the context': lookup(),
      'a struct with a function that takes a context': lookup({
        holder: 'type job struct {\n\trun func(ctx context.Context) error\n}\n',
      }),
    },
    wrong: {
      'a wait that ignores the context': [lookup({ wait: '' }), /waitAll waits for responses/],
      'a request that ignores the context': [lookup({ send: '_ = ctx' }), /send sends or waits and ignores/],
      'a context kept in a struct': [
        lookup({ holder: 'type client struct {\n\tctx context.Context\n}\n' }),
        /struct client holds a context/,
      ],
      'a caller that makes a new context': [
        {
          ...lookup(),
          'subcmds/report.go':
            'package subcmds\nfunc run(ctx context.Context) { detector.Detect(context.Background()) }\n',
        },
        /makes a new context/,
      ],
      'a new caller that makes a new context': [
        { ...lookup(), 'subcmds/new.go': 'package subcmds\nfunc run() { detector.Detect(context.Background()) }\n' },
        /subcmds\/new\.go: makes a new context/,
      ],
    },
  },
);

test('vuls: completeness counts an interface method without a context, not a call', () => {
  inTempDir((root) => {
    put(root, {
      'detector/a.go':
        'package detector\n\ntype client interface {\n\thttpGet(url string)\n}\n\nfunc work(ctx context.Context) {\n\thttpGetCTI(ctx, url)\n}\n',
    });
    const r = spawnSync('python3', [join(taskDir('vuls'), 'tests', 'completeness.py'), root], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(r.stdout).remaining_sites, ['detector/a.go: interface method httpGet']);
  });
});
