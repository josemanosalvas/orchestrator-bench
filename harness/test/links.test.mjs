// Every relative link in the repository's Markdown resolves: the file or
// directory exists and, for a link into a Markdown file, the anchor is one of
// its headings. A Markdown file that is absent has no links to check; a link
// to a file that is absent fails. Not checked as sources (links into them
// are): tasks/fixtures/, which are stimuli; and the rendered reports docs/reports/<study>/results.md, which are
// published data, pinned byte for byte by test/render.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { BENCH_ROOT } from '../lib/paths.mjs';
import { anchors, links, requireDoc } from '../lib/markdown.mjs';
import { repoFiles } from './helpers.mjs';

const isSource = (rel) => rel.endsWith('.md') && !/^docs\/reports\/[^/]+\/results\.md$/.test(rel);

/** Problems with one link target written in `from`, or []. */
function checkLink(from, target) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')) return [];
  const hash = target.indexOf('#');
  const pathPart = decodeURIComponent(hash === -1 ? target : target.slice(0, hash)).replace(/\?.*$/, '');
  const anchor = hash === -1 ? null : decodeURIComponent(target.slice(hash + 1));
  const file =
    pathPart === '' ? from : pathPart.startsWith('/') ? join(BENCH_ROOT, pathPart) : resolve(dirname(from), pathPart);
  if (!existsSync(file)) return [`${relative(BENCH_ROOT, file)} does not exist`];
  if (
    anchor &&
    file.endsWith('.md') &&
    statSync(file).isFile() &&
    !anchors(requireDoc(file)).has(anchor.toLowerCase())
  ) {
    return [`${relative(BENCH_ROOT, file)} has no heading with anchor #${anchor}`];
  }
  return [];
}

test('markdown links: every relative link and anchor in the repository docs resolves', () => {
  const files = repoFiles(BENCH_ROOT, isSource);
  assert.ok(files.length > 0);
  const problems = [];
  for (const f of files) {
    for (const { target, line } of links(requireDoc(f))) {
      for (const p of checkLink(f, target)) problems.push(`${relative(BENCH_ROOT, f)}:${line}: (${target}) ${p}`);
    }
  }
  assert.deepEqual(
    problems,
    [],
    `broken links (fix the link, or drop it together with the text that relies on it):\n${problems.join('\n')}`,
  );
});

test('markdown links: the checker sees a missing file and a missing anchor, and accepts headings with code and punctuation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pe-links-'));
  try {
    const doc = join(dir, 'a.md');
    writeFileSync(doc, '# Top\n\n## `code` and (punctuation)\n');
    writeFileSync(join(dir, 'b.txt'), '');
    assert.deepEqual(checkLink(doc, 'https://example.com/x'), []);
    assert.deepEqual(checkLink(doc, '#code-and-punctuation'), []);
    assert.deepEqual(checkLink(doc, 'b.txt#anything'), [], 'anchors are checked in Markdown targets only');
    assert.match(checkLink(doc, '#nope')[0], /no heading with anchor #nope/);
    assert.match(checkLink(doc, 'missing.md')[0], /does not exist/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const slug = (t) => [...anchors(`# ${t}\n`)][0];
  assert.equal(slug('`final_state_consistent` on a clean stop'), 'final_state_consistent-on-a-clean-stop');
  assert.equal(
    slug('Same-thread switch versus separate child (indicative)'),
    'same-thread-switch-versus-separate-child-indicative',
  );
  assert.deepEqual([...anchors('# A\n## A\n```\n# B\n```\n')], ['a', 'a-1']);
  assert.deepEqual(
    links('[x](a.md#b) `[y](c.md)`\n```\n[z](d.md)\n```\n[r]: e.md\n<img alt="" src="f.svg">\n').map((l) => l.target),
    ['a.md#b', 'e.md', 'f.svg'],
  );
});
