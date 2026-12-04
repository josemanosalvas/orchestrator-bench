#!/usr/bin/env node
// Build a blinded judge bundle from finished runs.
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { isMain, parseArgs, parseStream, readJson, under, usage, writeJson } from './lib.mjs';

const HELP = `
usage: blind.mjs --runs <runs.json> --judge <dir> --sealed <file> [--scan <file>]

<runs.json> is an array of agent runs and controls:
  { "dir": <run output dir>, "task": <id>, "condition": <label>, "replicate": <n> }
      the run dir must hold prompt.md, change.patch and probe.json
      (run-replicate.mjs, probe.mjs)
  { "control": <label, e.g. "reference" or "flawed">, "task": <id>,
    "prompt": <task prompt file>, "patch": <file>, "probe": <probe.json> }
      a solution that is not an agent run (probe.mjs --patch gives its probe)
Controls are mixed in under opaque ids exactly like runs; score.mjs reports
them separately and never counts them in a condition.

Writes <judge>/<id>/{prompt.md, change.patch, checks.json} for every entry
under a random opaque id, <judge>/index.json listing the ids in random order,
and <judge>/scores-template.json, the sheet the judge fills in (per id: items
scope, conventions, tests, robustness, each 0 or 1 with a one-sentence reason;
score.mjs sums them). checks.json holds the repository's existing checks only:
pass or fail, test pass/fail/skip counts and failing test names. Hidden probe
names and results never reach the judge (the score counts them already).
Removed on the way: condition labels and the agent's final message (never
copied); every file section of the patch that touches a markdown file (.md,
.mdx, .markdown; conditions differ in which ones exist); patch "index" lines
(blob hashes); commit SHAs, absolute paths and the home directory; markdown
file names in check output. The run directory keeps the full patch. The
id-to-label mapping, with the number of markdown files each entry's patch
edited, goes to <sealed> (mode 0600), which must be outside <judge>.

Before anything is written in place, every file of the bundle is scanned for
the strings in --scan (one per line, or a JSON array; matched without regard
to case), each run's base commit SHA, the run directories, the home directory,
the local user name and the file names of the hidden tests (probe.json). Any hit fails the build (exit 1) and nothing is kept.
`;

const ABS_PATH = /(?<![\w.~-])\/(?:home|Users|root|tmp|var|private|mnt|media|run|opt|srv|nix|etc|usr)\/[^\s'"`:,;)\]}>]*/g;
const ISO_TIME = /\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?\b/g;
const DURATION = /\b(duration_ms|duration)(["':\s]+)\d+(?:\.\d+)?/g;
const PAREN_MS = /\(\d+(?:\.\d+)?m?s\)/g;
const SHA = /\b[0-9a-f]{40}\b/g;

/** Text of probe output or patch with run-identifying detail replaced. */
export function scrubText(text, { roots = [], shas = [] } = {}) {
  let s = String(text);
  for (const r of [...roots].filter(Boolean).sort((a, b) => b.length - a.length)) s = s.split(r).join('<workspace>');
  s = s.replace(/[^\s'"`(]*\/probe-work\/[^\s/'"`]+/g, '<workspace>');
  s = s.split(homedir()).join('<home>');
  s = s.replace(ABS_PATH, '<path>');
  s = s.replace(ISO_TIME, '<time>').replace(DURATION, '$1$2<n>').replace(PAREN_MS, '(<n>ms)');
  for (const sha of shas.filter(Boolean)) s = s.replace(new RegExp(`\\b${sha.slice(0, 7)}[0-9a-f]{0,33}\\b`, 'g'), '<sha>');
  return s.replace(SHA, '<sha>');
}

/** A patch without blob hashes; content lines are only scrubbed of local paths. */
export function scrubPatch(patch, opts = {}) {
  const lines = String(patch).split('\n').filter((l) => !/^index [0-9a-f]+\.\.[0-9a-f]+/.test(l));
  let s = lines.join('\n');
  for (const r of (opts.roots ?? []).filter(Boolean).sort((a, b) => b.length - a.length)) s = s.split(r).join('<workspace>');
  return s.split(homedir()).join('<home>');
}

const MD_NAME = /[^\s'"`()<>\[\]{}:,;=]*\.(?:md|mdx|markdown)\b/gi;
const MD_PATH = /\.(?:md|mdx|markdown)"?$/i;

/** Text with every markdown file name replaced. */
export const scrubMarkdownNames = (text) => String(text).replace(MD_NAME, '<markdown file>');

/**
 * The patch without the file sections that touch a markdown file (by either
 * side's path, renames and copies included). Returns { patch, markdown_files }.
 */
export function stripMarkdownSections(patch) {
  const text = String(patch);
  const starts = [...text.matchAll(/^diff --git /gm)].map((m) => m.index);
  if (!starts.length) return { patch: text, markdown_files: [] };
  const kept = [text.slice(0, starts[0])];
  const md = new Set();
  starts.forEach((start, i) => {
    const section = text.slice(start, starts[i + 1] ?? text.length);
    const end = section.search(/^(@@|GIT binary patch|Binary files)/m);
    const header = (end >= 0 ? section.slice(0, end) : section).split('\n');
    const paths = [];
    const git = /^diff --git (?:"?a\/(.+?)"?) (?:"?b\/(.+?)"?)$/.exec(header[0]);
    if (git) paths.push(git[1], git[2]);
    for (const l of header.slice(1)) {
      const m = /^(?:---|\+\+\+) (?:"?[ab]\/(.+?)"?)$/.exec(l) || /^(?:rename|copy) (?:from|to) (.+)$/.exec(l);
      if (m) paths.push(m[1]);
    }
    const hits = paths.filter((p) => MD_PATH.test(p));
    if (hits.length) for (const h of hits) md.add(h.replace(/"$/, ''));
    else kept.push(section);
  });
  return { patch: kept.join(''), markdown_files: [...md].sort() };
}

/** Items the judge scores 0 or 1 for every entry; score.mjs sums them. */
export const JUDGE_ITEMS = ['scope', 'conventions', 'tests', 'robustness'];

/**
 * Counts and failing test names from node:test output (spec or TAP reporter).
 * Counts are null when the output has no summary (for example a type check
 * that failed before the tests ran).
 */
export function summarizeTestOutput(text) {
  const t = String(text ?? '');
  const count = (name) => {
    const m = [...t.matchAll(new RegExp(`^\\s*(?:ℹ|#) ${name} (\\d+)\\s*$`, 'gm'))].pop();
    return m ? Number(m[1]) : null;
  };
  const failing = new Set();
  for (const m of t.matchAll(/^\s*✖ (.+?)(?: \([\d.]+m?s\))?\s*$/gm)) if (m[1] !== 'failing tests:') failing.add(m[1]);
  for (const m of t.matchAll(/^\s*not ok \d+ - (.+?)\s*$/gm)) failing.add(m[1]);
  return { pass: count('pass'), fail: count('fail'), skip: count('skipped'), failing_tests: [...failing].slice(0, 50) };
}

/**
 * What the judge sees of a probe result: the repository's existing checks only
 * (pass or fail, test counts, failing test names). Hidden probes are left out
 * entirely so the judge's score does not count them a second time.
 */
export function judgeChecks(p, opts) {
  const clean = (x) => scrubMarkdownNames(scrubText(x, opts));
  return {
    existing_checks: (p.checks ?? []).map((c) => {
      const s = summarizeTestOutput(c.output_tail);
      return { id: clean(c.id), pass: !!c.pass, tests: { pass: s.pass, fail: s.fail, skip: s.skip }, failing_tests: s.failing_tests.map(clean) };
    }),
  };
}

/** Score sheet the judge fills in: per id, each item 0 or 1 with a one-sentence reason. */
export function judgeTemplate(ids) {
  return {
    schema: 'ablation/judge-scores@1',
    items: JUDGE_ITEMS,
    instructions: 'For each id set every item to 0 or 1 and give a one-sentence reason. Replace an entry with {"void": "<reason>"} only if it cannot be judged.',
    scores: Object.fromEntries(ids.map((id) => [id, Object.fromEntries(JUDGE_ITEMS.map((k) => [k, { score: null, reason: '' }]))])),
  };
}

/** Every occurrence of a needle in the files under dir, as { file, needle }. */
export function scanDir(dir, needles) {
  const hits = [];
  const list = needles.filter((n) => n && n.text && n.text.length >= 2);
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      const raw = readFileSync(p, 'utf8');
      const lower = raw.toLowerCase();
      for (const n of [...list, ...list.map((x) => ({ ...x, inName: true }))]) {
        const hay = n.inName ? relative(dir, p) : raw;
        const found = n.caseSensitive ? hay.includes(n.text) : (n.inName ? hay.toLowerCase() : lower).includes(n.text.toLowerCase());
        if (found) hits.push({ file: relative(dir, p), needle: n.label ?? n.text, where: n.inName ? 'file name' : 'content' });
      }
    }
  };
  walk(dir);
  return hits;
}

const shuffle = (xs) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function readScanList(file) {
  if (!file) return [];
  const raw = readFileSync(file, 'utf8');
  try { const j = JSON.parse(raw); if (Array.isArray(j)) return j.map(String); } catch { /* lines */ }
  return raw.split('\n').map((l) => l.trim()).filter(Boolean);
}

/**
 * @param {{ runs: object[], judge: string, sealed: string, scan?: string[] }} o  runs: agent runs and controls (see HELP)
 */
export function blind({ runs, judge, sealed, scan = [] }) {
  judge = resolve(judge);
  sealed = resolve(sealed);
  if (under(sealed, judge)) throw new Error('the sealed mapping must be outside the judge directory');
  if (existsSync(judge) && readdirSync(judge).length) throw new Error(`judge directory ${judge} is not empty`);
  if (!runs.length) throw new Error('no runs');
  const tmp = `${judge}.tmp-${randomBytes(4).toString('hex')}`;
  mkdirSync(tmp, { recursive: true });
  const ids = new Set();
  const mapping = {};
  const needles = scan.map((text) => ({ text, label: `scan string ${JSON.stringify(text)}` }));
  const structural = [];
  try {
    for (const run of shuffle(runs)) {
      const isControl = run.control != null;
      let dir = null, files;
      if (isControl) {
        files = { prompt: resolve(run.prompt), patch: resolve(run.patch), probe: resolve(run.probe) };
      } else {
        dir = resolve(run.dir);
        files = { prompt: join(dir, 'prompt.md'), patch: join(dir, 'change.patch'), probe: join(dir, 'probe.json') };
      }
      for (const f of Object.values(files)) if (!existsSync(f)) throw new Error(`${isControl ? `control ${run.control} (${run.task})` : dir}: missing ${f}`);
      let id;
      do id = `r${randomBytes(4).toString('hex')}`; while (ids.has(id));
      ids.add(id);
      const meta = dir && existsSync(join(dir, 'run.json')) ? readJson(join(dir, 'run.json')) : {};
      const init = dir && existsSync(join(dir, 'transcript.jsonl')) ? parseStream(readFileSync(join(dir, 'transcript.jsonl'), 'utf8')).init : null;
      const roots = [init?.cwd, dir, dir && join(dir, 'workspace')].filter(Boolean);
      const shas = [meta.base_commit].filter(Boolean);
      const opts = { roots, shas };
      const out = join(tmp, id);
      mkdirSync(out);
      const stripped = stripMarkdownSections(readFileSync(files.patch, 'utf8'));
      writeFileSync(join(out, 'prompt.md'), readFileSync(files.prompt, 'utf8'));
      writeFileSync(join(out, 'change.patch'), scrubPatch(stripped.patch, opts));
      const probeResult = readJson(files.probe);
      writeJson(join(out, 'checks.json'), judgeChecks(probeResult, opts));
      for (const h of probeResult.hidden_tests ?? []) {
        for (const f of [h.file, h.dest]) if (f) needles.push({ text: basename(f), label: `hidden test file name ${basename(f)}`, caseSensitive: true });
      }
      const common = { task: run.task, markdown_files_edited: stripped.markdown_files.length, markdown_mentions_in_judged_patch: (stripped.patch.match(MD_NAME) ?? []).length };
      mapping[id] = isControl
        ? { kind: 'control', control: run.control, ...common, patch: files.patch, probe: files.probe }
        : { kind: 'run', condition: run.condition, replicate: run.replicate, attempt: run.attempt ?? 0, ...common, dir };
      for (const r of roots) needles.push({ text: r, label: 'a run path', caseSensitive: true });
      for (const sh of shas) needles.push({ text: sh.slice(0, 7), label: 'a base commit SHA', caseSensitive: true });
      // Structural checks: no markdown section survives, no markdown name in probe output.
      if (/^diff --git .*\.(md|mdx|markdown)"?$/im.test(readFileSync(join(out, 'change.patch'), 'utf8'))) structural.push(`${id}/change.patch: a markdown file section survived`);
      const checksText = readFileSync(join(out, 'checks.json'), 'utf8');
      if (MD_NAME.test(checksText)) structural.push(`${id}/checks.json: a markdown file name survived`);
      MD_NAME.lastIndex = 0;
      MD_NAME.lastIndex = 0;
    }
    writeJson(join(tmp, 'index.json'), { schema: 'ablation/judge-index@1', runs: [...ids] });
    writeJson(join(tmp, 'scores-template.json'), judgeTemplate([...ids]));
    needles.push({ text: homedir(), label: 'the home directory', caseSensitive: true });
    const user = userInfo().username;
    if (user && user.length >= 4) needles.push({ text: user, label: 'the local user name' });
    const hits = scanDir(tmp, needles);
    if (hits.length || structural.length) {
      const err = new Error(`blinding scan failed:\n  ${[...hits.map((h) => `${h.file} (${h.where}): ${h.needle}`), ...structural].join('\n  ')}`);
      err.hits = hits;
      throw err;
    }
    mkdirSync(dirname(judge), { recursive: true });
    if (existsSync(judge)) rmSync(judge, { recursive: true });
    renameSync(tmp, judge);
    writeJson(sealed, { schema: 'ablation/sealed@2', created_at: new Date().toISOString(), runs: mapping }, 0o600);
    return { judge, sealed, ids: [...ids] };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP, a, ['runs', 'judge', 'sealed']);
  try {
    const r = blind({ runs: readJson(a.runs), judge: a.judge, sealed: a.sealed, scan: readScanList(a.scan) });
    console.log(JSON.stringify({ runs: r.ids.length, judge: r.judge, sealed: r.sealed }));
  } catch (e) {
    console.error(`blind: ${e.message}`);
    process.exit(1);
  }
}
