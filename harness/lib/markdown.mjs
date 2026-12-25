// Reading the repository's Markdown for the doc checks (test/docs.test.mjs,
// test/report-results.test.mjs, test/links.test.mjs). The readers return null
// or [] for a missing file, section or table; the checks use the require*
// helpers, which throw naming what was expected, so that a deleted doc or a
// reworded heading or table header fails instead of being skipped.
import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const shown = (file) => relative(REPO, file) || file;

/** The file's text, or null when it does not exist. */
export function readDoc(file) {
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}

/** The file's text; throws when the file does not exist. */
export function requireDoc(file) {
  const md = readDoc(file);
  if (md == null) throw new Error(`${shown(file)} does not exist; the doc checks read it`);
  return md;
}

/** The section under heading `title`; throws naming the heading and the file when it is not there. */
export function requireSection(md, title, file) {
  const s = section(md, title);
  if (s == null)
    throw new Error(
      `${file}: no heading "${title}" (a doc check reads that section; restore the heading or change the check)`,
    );
  return s;
}

/** The table with exactly these header cells; throws naming the header and the file when it is not there. */
export function requireTable(md, header, file) {
  const t = findTable(md, header);
  if (!t)
    throw new Error(
      `${file}: no table with header | ${header.join(' | ')} | (a doc check reads it; restore the header or change the check)`,
    );
  return t;
}

/** The text with fenced code blocks blanked out (line count kept), so headings and links inside them are ignored. */
export function withoutFences(md) {
  let fence = null;
  return md
    .split('\n')
    .map((line) => {
      const m = /^\s*(```+|~~~+)/.exec(line);
      if (fence) {
        if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
        return '';
      }
      if (m) {
        fence = m[1];
        return '';
      }
      return line;
    })
    .join('\n');
}

/** Headings outside code fences, as { level, text, line }. */
export function headings(md) {
  const out = [];
  withoutFences(md)
    .split('\n')
    .forEach((line, i) => {
      const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
      if (m) out.push({ level: m[1].length, text: m[2], line: i });
    });
  return out;
}

/** The section under the first heading whose text equals `title` (to the next heading of the same or a higher level), or null. */
export function section(md, title) {
  if (md == null) return null;
  const hs = headings(md);
  const i = hs.findIndex((h) => h.text === title);
  if (i === -1) return null;
  const end = hs.slice(i + 1).find((h) => h.level <= hs[i].level);
  return md
    .split('\n')
    .slice(hs[i].line + 1, end ? end.line : undefined)
    .join('\n');
}

const cells = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

/** Every pipe table outside code fences, as { header: [cells], rows: [[cells]] }. */
export function tables(md) {
  if (md == null) return [];
  const lines = withoutFences(md).split('\n');
  const out = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(lines[i + 1])) continue;
    const t = { header: cells(lines[i]), rows: [] };
    let j = i + 2;
    for (; j < lines.length && /^\s*\|/.test(lines[j]); j++) t.rows.push(cells(lines[j]));
    out.push(t);
    i = j - 1;
  }
  return out;
}

/** The table whose header cells equal `header`, or null. */
export function findTable(md, header) {
  return tables(md).find((t) => t.header.length === header.length && t.header.every((c, i) => c === header[i])) ?? null;
}

/** GitHub's anchor for a heading text: lower case, inline markup and punctuation dropped, spaces to hyphens. */
export function slug(text) {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** The anchors a document defines: heading slugs (repeats get -1, -2, ...) and explicit `id`/`name` attributes. */
export function anchors(md) {
  const seen = new Map();
  const out = new Set();
  for (const h of headings(md)) {
    const base = slug(h.text);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  for (const m of withoutFences(md).matchAll(/<[a-z]+[^>]*\s(?:id|name)="([^"]+)"/gi)) out.add(m[1]);
  return out;
}

/** Inline and reference-definition link targets outside code, as { target, line }. Images included. */
export function links(md) {
  const out = [];
  withoutFences(md)
    .split('\n')
    .forEach((raw, i) => {
      const line = raw.replace(/(`+)[^`]*?\1/g, (s) => ' '.repeat(s.length));
      for (const m of line.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g))
        out.push({ target: m[1], line: i + 1 });
      const def = /^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+.*)?$/.exec(line);
      if (def) out.push({ target: def[1], line: i + 1 });
    });
  return out;
}
