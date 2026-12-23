// The generated files must not depend on the machine's locale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ANALYSIS = fileURLToPath(new URL('..', import.meta.url));
const sources = ['lib', 'scripts'].flatMap((d) =>
  readdirSync(join(ANALYSIS, d))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => join(ANALYSIS, d, f)),
);

test('every localeCompare in analysis/lib and analysis/scripts names its locale', () => {
  assert.ok(sources.length > 0);
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\.localeCompare\(/g)) {
      // Take the call's argument text up to its matching parenthesis.
      let depth = 1;
      let i = m.index + m[0].length;
      for (; i < text.length && depth; i++) depth += text[i] === '(' ? 1 : text[i] === ')' ? -1 : 0;
      const args = text.slice(m.index + m[0].length, i - 1);
      assert.match(
        args,
        /,\s*'en'\s*$/,
        `${file}: localeCompare(${args}) needs the locale 'en' as its second argument`,
      );
    }
  }
});

test('the generated files check out under a locale that sorts differently (da_DK)', () => {
  const r = spawnSync(process.execPath, [join(ANALYSIS, 'scripts/build-leaderboard.mjs'), '--check'], {
    env: { ...process.env, LC_ALL: 'da_DK.UTF-8', LANG: 'da_DK.UTF-8' },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /generated files match/);
});
