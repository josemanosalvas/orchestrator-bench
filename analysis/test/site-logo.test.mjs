// The logo: one shape in the top bar, the chart, the favicon and docs/assets/, coloured by the configuration it stands for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_SOURCES } from '../lib/site.mjs';
import { loadPage, plain } from './load-page.mjs';

const { OB, data } = loadPage();
const read = (file) => readFileSync(join(BENCH_ROOT, file), 'utf8');
const { ring, stroke, dot } = OB.TARGET;

test("the top bar and the repository icon draw the shape of the chart's pairs", () => {
  const bar = /<svg class="logo"[\s\S]*?<\/svg>/.exec(read(SITE_SOURCES.html))[0],
    icon = read('docs/assets/icon.svg');
  for (const svg of [bar, icon]) {
    assert.match(svg, /viewBox="0 0 32 32"/);
    assert.deepEqual(
      [...svg.matchAll(/cx="16" cy="16" r="([\d.]+)"/g)].map((m) => Number(m[1])),
      [ring, dot],
    );
  }
  assert.ok(
    icon.includes(`stroke-width="${stroke}"`) &&
      read('analysis/site/parts/header.css').includes(`stroke-width:${stroke}}`),
  );
});

test('the favicon is an SVG inside the page, for light and dark browsers', () => {
  const links = [...read(SITE_SOURCES.html).matchAll(/<link rel="icon"[^>]*href="([^"]*)"/g)];
  assert.equal(links.length, 1);
  assert.ok(links[0][1].startsWith('data:image/svg+xml,'));
  const svg = decodeURIComponent(links[0][1].slice('data:image/svg+xml,'.length));
  assert.match(svg, /^<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg'.*<\/svg>$/);
  assert.match(svg, /prefers-color-scheme:dark/);
});

test("a pair has its planner's colour outside and its executor's inside, a single model one colour", () => {
  const seen = new Set();
  for (const suite of data.suites)
    for (const e of suite.entries) {
      const colours = plain(OB.targetColours(e));
      assert.deepEqual(colours, {
        ring: OB.provider(e.planner),
        dot: OB.provider(OB.isPair(e) ? e.executor : e.planner),
      });
      if (!OB.isPair(e)) assert.equal(colours.ring, colours.dot);
      seen.add(OB.isPair(e) && colours.ring !== colours.dot);
    }
  assert.ok(seen.has(true) && seen.has(false));
});
