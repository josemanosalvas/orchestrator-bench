// scripts/publish-records.mjs on a small synthetic archive (no private data is
// needed): every row is published in source order with provenance, the named
// transformations apply, judge replies and selector text are reduced to hashes,
// manifests count rows, a second run is identical, and a leak stops the run
// before anything is written. The templates are published records of this
// repository with their provenance removed and the dropped fields put back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAll, locateMachines, parseRanking, parseVerdict, writeAll } from '../scripts/publish-records.mjs';
import { NAMES_ENV } from '../lib/leaks.mjs';
import { ARTIFACTS_ENV } from '../lib/paths.mjs';
import { cleanEnv, parseJsonl } from '../lib/util.mjs';
import { inTempDir, put } from './helpers.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = join(ROOT, 'harness', 'scripts', 'publish-records.mjs');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const first = (rel, pred = () => true) => {
  for (const line of readFileSync(join(ROOT, rel), 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    if (!pred(r)) continue;
    delete r.provenance;
    return r;
  }
};
const NO_NAMES = { explicit: [], machine: [] };

/** The record as the runner writes it when its price table does not list the model: a null cost, and what Pi reported. */
function unpriced(r) {
  r.usage.by_model_phase = r.usage.by_model_phase.map((m) => ({
    ...m,
    cost_usd_est: null,
    price_key: null,
    reported_cost_usd: 0.25,
    cost_basis_missing: ['price'],
  }));
  r.usage.cost_usd_est = null;
  return r;
}

/** Raw-looking records: the fields the publication drops are put back. */
function rawRecords() {
  const t3 = first('records/swebench-pro/results.jsonl', (r) => r.runner.harness === 't3');
  t3.runner.thread = 'abcdef012345';
  const pi = first('records/swebench-pro/results.jsonl', (r) => r.runner.harness === 'pi');
  pi.runner.prompt.sections.cwd = '0123456789ab';
  const rerun = { ...structuredClone(pi), graded_at: '2026-12-31T00:00:00.000Z' };
  const reb = first('records/swe-rebench/results.jsonl');
  reb.benchmark = { name: 'swebench-pro-v2', commit: null };
  const long = first('records/long/results.jsonl');
  long.benchmark = { ...long.benchmark, name: 'swebench-pro-v2' };
  const swe = (run_id, extra = {}) => [{ ...first('records/swe-rebench/results.jsonl'), run_id, ...extra }];
  return {
    sbp: [t3, pi, rerun],
    reb: [reb],
    long: [long],
    session: [first('records/session/results.jsonl')],
    pb: [first('records/programbench/results.jsonl')],
    h2h: [first('records/fixtures/2026-11-29-h2h/results.jsonl')],
    contributed: [{ ...structuredClone(reb), run_id: 'sbp-reb-x-base-pi-r2-r1' }],
    late: [unpriced({ ...structuredClone(reb), run_id: 'h17-p01' })],
    opus56: swe('sbp-reb-x-base-pi-opus56-high-r1'),
    grid: swe('sbp-reb-x-base-pi-opus56-high-g-r1'),
    agy: swe('sbp-reb-x-ref-agy-high-r2'),
    fable: swe('fp-x-ext-pi-fable-medium-opus56-high-r1'),
    mix: swe('scr-x-ext-pi-fable-medium-luna-max-scr-r1'),
    luna: swe('fl-x-ext-pi-fable-medium-luna-max-r1'),
    agyQuota: swe('sbp-reb-x-ref-agy-high-r1', { resolved: false, void: null }),
    neon: swe('sbp-reb-x-ref-agy-neon-medium-r2'),
    neonQuota: swe('sbp-reb-x-ref-agy-neon-medium-r1', { resolved: false, void: null }),
    sonnet: swe('sbp-reb-x-ext-pi-opus56-high-sonnet56-high-r1'),
    astraSol: swe('sbp-reb-x-ext-pi-astra63-high-sol62-high-r1'),
    astraHaiku: swe('sbp-reb-x-screen-astra63-high-haiku55-medium-r1'),
    opusLuna: swe('sbp-reb-x-screen-opus56-high-luna6-max-r1'),
    shortlist: swe('sbp-reb-x-mix-sol-low-r1'),
    agyRest: swe('sbp-reb-y-ref-agy-high-r1'),
    confirmA: swe('sbp-reb-x-ext-pi-opus56-high-haiku55-medium-new-r1'),
    confirmB: swe('sbp-reb-x-ext-pi-opus56-high-haiku55-medium-new-r2'),
    tasks157: swe('sbp-reb-x-ext-pi-opus56-high-haiku55-medium-b2-r1'),
    screen: swe('sbp-reb-x-sc63-astra-r1'),
    haiku: swe('sbp-reb-x-base-pi-haiku55-medium-r1'),
    pilot: swe('dffs-p01'),
    confirm: swe('cdfs-p01'),
    astra: swe('astra62-p04-solo-retry1'),
    astraAborted: [
      ...swe('astra62-p04-solo', { resolved: true, void: null }),
      ...swe('astra63-p12-sonnet-retry4', { resolved: false, void: null }),
    ],
    openai: [{ ...structuredClone(pi), run_id: 'sbp-h51-x-base-pi-luna-max-r1' }],
    openaiRedo: [{ ...structuredClone(pi), run_id: 'sbp-h51-x-base-pi-luna-max-r2', rep: 2 }],
  };
}

const REASON = 'Patch B handles the empty case the issue names.';
function council(dir) {
  const labels = {
    A: { arm: 'base-pi', run_id: 'sbp-h51-x-base-pi-r1' },
    B: { arm: 'ext-pi', run_id: 'sbp-h51-x-ext-pi-r1' },
  };
  const scores = (o) => ({ correctness: o, scope: o, fit: o, readability: o, tests: 0, overall: o });
  const reply = JSON.stringify({
    scores: { A: { ...scores(6), reason: 'Misses the empty case.' }, B: { ...scores(8), reason: REASON } },
    ranking: ['B', 'A'],
  });
  put(dir, {
    'rubric.py': 'HEAD = "synthetic rubric"\n',
    'sets/s01-order1.txt': '<task>\nsynthetic task\n</task>\n',
    'key/sets-key.json': JSON.stringify({
      seed: 's',
      sets: { s01: { task: 'instance_x', rep: 1, orders: { 1: { labels, sha256: 'f'.repeat(64), chars: 1 } } } },
    }),
    'key/full.json': JSON.stringify({
      's01-1-opus': {
        set: 's01',
        order: '1',
        judge: 'opus',
        done: true,
        attempts: [
          {
            h: 'aa11bb22',
            rc: 1,
            at: '2026-12-06T10:00:00Z',
            protocol: 'inline',
            threadId: 'thread-one',
            status: null,
            note: 'run failed rc=1',
            err: 'boom',
          },
          {
            h: 'cc33dd44',
            rc: 0,
            at: '2026-12-06T10:05:00Z',
            protocol: 'inline',
            threadId: 'thread-two',
            status: 'completed',
            tools: [],
            usage: { inputTokens: 100, outputTokens: 20 },
            note: 'ok',
            reply,
          },
        ],
      },
      's01-1-sol': { set: 's01', order: '1', judge: 'sol' },
    }),
  });
}

/** A council whose judges only ranked: three labels, one valid judgement and one whose reply ranks a label twice. */
function rankingCouncil(dir) {
  const labels = {
    A: { arm: 'lean', run_id: 'l-p01' },
    B: { arm: 'solo', run_id: 's-p01' },
    C: { arm: 'default', run_id: 'd-p01' },
  };
  const reasons = { A: 'Leaves the empty case out.', B: REASON, C: 'Adds an unrelated rename.' };
  const attempt = (reply) => ({
    h: 'ee55ff66',
    rc: 0,
    at: '2026-12-21T16:00:00Z',
    protocol: 'inline',
    threadId: 'thread-three',
    status: 'completed',
    tools: [],
    usage: { inputTokens: 90, outputTokens: 30 },
    note: 'ok',
    reply,
  });
  put(dir, {
    'rubric.py': 'HEAD = "synthetic ranking rubric"\n',
    'sets/opus01-order2.txt': '<task>\nsynthetic ranked task\n</task>\n',
    'key/sets-key.json': JSON.stringify({
      seed: 's',
      sets: {
        opus01: {
          group: 'opus',
          task: 'instance_y',
          orders: { 2: { labels, sha256: 'e'.repeat(64), chars: 1, flagged: [] } },
        },
      },
    }),
    'key/full.json': JSON.stringify({
      'opus01-2-astra': {
        set: 'opus01',
        order: '2',
        judge: 'astra',
        done: true,
        attempts: [attempt(JSON.stringify({ ranking: ['B', 'C', 'A'], reasons }))],
      },
      'opus01-2-neon': {
        set: 'opus01',
        order: '2',
        judge: 'neon',
        done: true,
        attempts: [attempt(JSON.stringify({ ranking: ['B', 'B', 'A'], reasons }))],
      },
    }),
  });
}

/** A synthetic archive with machines A (m1, later runs and judging in m4), B (m2, later runs in m5) and C (m3, later runs in m6). */
function archive({ extraSbp = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'publish-'));
  const r = rawRecords();
  const a = join(root, 'raw', 'm1', 'workspaces');
  const b = join(root, 'raw', 'm2', 'workspaces');
  mkdirSync(join(b, 'h2h'), { recursive: true });
  mkdirSync(a, { recursive: true });
  const w = (f, recs) => writeFileSync(f, recs.map((x) => JSON.stringify(x)).join('\n') + '\n');
  w(join(a, 'sbp-results.jsonl'), [...r.sbp, ...extraSbp]);
  w(join(a, 'reb-results.jsonl'), r.reb);
  w(join(a, 'long-results.jsonl'), r.long);
  w(join(a, 'session-results.jsonl'), r.session);
  w(join(a, 'pb-results.jsonl'), r.pb);
  w(join(b, 'h2h', 'results-h2h.jsonl'), r.h2h);
  w(join(b, 'sbp-results.jsonl'), r.sbp.slice(0, 1));
  mkdirSync(join(root, 'raw', 'm3', 'workspaces'), { recursive: true });
  w(join(root, 'raw', 'm3', 'workspaces', 'reb-results.jsonl'), r.contributed);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'hard17'), { recursive: true });
  w(join(root, 'raw', 'm4', 'workspaces', 'hard17', 'reb-results.jsonl'), r.late);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'opus56'));
  w(join(root, 'raw', 'm4', 'workspaces', 'opus56', 'reb-results.jsonl'), r.opus56);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'opus56-grid'));
  w(join(root, 'raw', 'm4', 'workspaces', 'opus56-grid', 'reb-results.jsonl'), r.grid);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'agy-varying14'));
  w(join(root, 'raw', 'm4', 'workspaces', 'agy-varying14', 'reb-results.jsonl'), r.agy);
  w(join(root, 'raw', 'm4', 'workspaces', 'agy-varying14', 'reb-results-quota.jsonl'), r.agyQuota);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'agy-neon-medium'));
  w(join(root, 'raw', 'm4', 'workspaces', 'agy-neon-medium', 'reb-results.jsonl'), r.neon);
  w(join(root, 'raw', 'm4', 'workspaces', 'agy-neon-medium', 'reb-results-quota.jsonl'), r.neonQuota);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'astra63-screen'));
  w(join(root, 'raw', 'm4', 'workspaces', 'astra63-screen', 'reb-results.jsonl'), r.screen);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'opus56-haiku55'));
  w(join(root, 'raw', 'm4', 'workspaces', 'opus56-haiku55', 'reb-results.jsonl'), r.haiku);
  for (const stage of ['pilot', 'confirm']) {
    mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'prompt-study', stage), { recursive: true });
    w(join(root, 'raw', 'm4', 'workspaces', 'prompt-study', stage, 'reb-results.jsonl'), r[stage]);
  }
  const astra = join(root, 'raw', 'm4', 'workspaces', 'astra-pilot');
  mkdirSync(astra);
  w(join(astra, 'reb-results.jsonl'), r.astra);
  w(join(astra, 'reb-results-aborted.jsonl'), r.astraAborted);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'astra63-sol62'));
  w(join(root, 'raw', 'm4', 'workspaces', 'astra63-sol62', 'reb-results.jsonl'), r.astraSol);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'astra63-haiku55-screen'));
  w(join(root, 'raw', 'm4', 'workspaces', 'astra63-haiku55-screen', 'reb-results.jsonl'), r.astraHaiku);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'opus56-luna6-screen'));
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'openai-shortlist'));
  w(join(root, 'raw', 'm4', 'workspaces', 'opus56-luna6-screen', 'reb-results.jsonl'), r.opusLuna);
  w(join(root, 'raw', 'm4', 'workspaces', 'openai-shortlist', 'reb-results.jsonl'), r.shortlist);
  mkdirSync(join(root, 'raw', 'm4', 'workspaces', 'opus56-haiku55-confirm'));
  w(join(root, 'raw', 'm4', 'workspaces', 'opus56-haiku55-confirm', 'reb-results.jsonl'), r.confirmA);
  const lateB = join(root, 'raw', 'm5', 'workspaces', 'hard51-openai');
  mkdirSync(lateB, { recursive: true });
  w(join(lateB, 'sbp-results.jsonl'), r.openai);
  w(join(lateB, 'sbp-redo-results.jsonl'), r.openaiRedo);
  mkdirSync(join(root, 'raw', 'm5', 'workspaces', 'fable-pairs'));
  w(join(root, 'raw', 'm5', 'workspaces', 'fable-pairs', 'reb-results.jsonl'), r.fable);
  for (const [dir, recs] of [
    ['mix-screens', r.mix],
    ['fable-luna', r.luna],
    ['opus56-haiku55-confirm', r.confirmB],
    ['agy-rest30', r.agyRest],
  ]) {
    mkdirSync(join(root, 'raw', 'm5', 'workspaces', dir));
    w(join(root, 'raw', 'm5', 'workspaces', dir, 'reb-results.jsonl'), recs);
  }
  mkdirSync(join(root, 'raw', 'm6', 'workspaces', 'opus56-sonnet56'), { recursive: true });
  w(join(root, 'raw', 'm6', 'workspaces', 'opus56-sonnet56', 'reb-results.jsonl'), r.sonnet);
  mkdirSync(join(root, 'raw', 'm6', 'workspaces', 'tasks-157'));
  w(join(root, 'raw', 'm6', 'workspaces', 'tasks-157', 'reb-results.jsonl'), r.tasks157);
  council(join(a, 'sbp-council'));
  rankingCouncil(join(root, 'raw', 'm4', 'workspaces', 'sbp-council-settings'));
  mkdirSync(join(a, 'selector-study'));
  w(join(a, 'selector-study', 'calls.jsonl'), [
    {
      set: 'reb',
      task: 't-1',
      selector: 'opus',
      model: 'claude-opus-5-5',
      thinking: 'high',
      rep: 1,
      ok: true,
      text: 'The task text says something. {"p_cheap": 0.4, "p_strong": 0.8, "pick": "strong"}',
      usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, reasoning: 2 },
      cost_usd: 0.001,
      stop: 'stop',
      model_reported: 'claude-opus-5-5',
      thinking_reported: 'high',
      tools: 0,
      p_cheap: 0.4,
      p_strong: 0.8,
      pick: 'strong',
      ms: 1200,
    },
  ]);
  writeFileSync(join(a, 'selector-study', 'curve-reb.csv'), 'selector,score\nopus,0.5\n');
  return root;
}

const parse = (files, rel) => parseJsonl(files.get(rel), { strict: true });

test('rows the runner already labelled by task source publish unchanged: the relabel transformations are a no-op', () => {
  const root = archive();
  try {
    // What the runner writes now: the label of the task source, so there is nothing to relabel.
    const a = join(root, 'raw', 'm1', 'workspaces');
    const w = (f, recs) => writeFileSync(join(a, f), recs.map((x) => JSON.stringify(x)).join('\n') + '\n');
    w('reb-results.jsonl', [first('records/swe-rebench/results.jsonl')]);
    w('long-results.jsonl', [first('records/long/results.jsonl')]);
    const { files, problems } = buildAll(root, { names: NO_NAMES });
    assert.deepEqual(problems, []);
    const [reb] = parse(files, 'records/swe-rebench/results.jsonl');
    const [long] = parse(files, 'records/long/results.jsonl');
    assert.deepEqual(reb.benchmark, { name: 'swe-rebench', commit: null });
    assert.equal(long.benchmark.name, 'orchestrator-bench-long');
    for (const r of [reb, long]) {
      assert.ok(!r.provenance.transformations.some((t) => t.startsWith('relabel-')), 'no relabelling is recorded');
      assert.equal(r.provenance.original, undefined, 'no original value was changed');
    }
    for (const [out, name, rows] of [
      ['records/swe-rebench/results.manifest.json', 'relabel-swe-rebench', 2],
      ['records/long/results.manifest.json', 'relabel-long', 0],
    ]) {
      assert.equal(
        JSON.parse(files.get(out)).transformations.find((t) => t.name === name).rows,
        rows,
        'only the rows of the two other sources need the label',
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('machines are told apart by content: A holds the five result files, B the h2h file, C only reb-results.jsonl', () => {
  const root = archive();
  try {
    const m = locateMachines(root);
    assert.match(m.A, /m1[/\\]workspaces$/);
    assert.match(m.B, /m2[/\\]workspaces$/);
    assert.match(m.C, /m3[/\\]workspaces$/);
    assert.match(m.late, /m4[/\\]workspaces$/);
    assert.match(m.lateB, /m5[/\\]workspaces$/);
    assert.match(m.lateC, /m6[/\\]workspaces$/);
    rmSync(join(m.A, 'pb-results.jsonl'));
    assert.throws(() => locateMachines(root), /exactly one machine/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('every raw row is published in source order, with provenance and the named transformations', () => {
  const root = archive();
  try {
    const { files, problems } = buildAll(root, { names: NO_NAMES });
    assert.deepEqual(problems, []);
    const sbp = parse(files, 'records/swebench-pro/results.jsonl');
    assert.equal(sbp.length, 5, 'reruns are kept');
    assert.equal('thread' in sbp[0].runner, false);
    assert.deepEqual(sbp[0].provenance.transformations, ['drop-runner-thread']);
    assert.equal('cwd' in sbp[1].runner.prompt.sections, false);
    assert.ok('rules' in sbp[1].runner.prompt.sections, 'other section hashes stay');
    assert.deepEqual(
      sbp.map((r) => [r.provenance.line, r.provenance.occurrence, r.provenance.occurrences]),
      [
        [1, 1, 1],
        [2, 1, 2],
        [3, 2, 2],
        [1, 1, 1],
        [1, 1, 1],
      ],
    );
    assert.deepEqual(
      sbp.slice(3).map((r) => [r.run_id, r.provenance.machine, r.provenance.source]),
      [
        ['sbp-h51-x-base-pi-luna-max-r1', 'B', 'workspaces/hard51-openai/sbp-results.jsonl'],
        ['sbp-h51-x-base-pi-luna-max-r2', 'B', 'workspaces/hard51-openai/sbp-redo-results.jsonl'],
      ],
      'later runs of B follow',
    );
    assert.equal(sbp[2].graded_at, '2026-12-31T00:00:00.000Z');
    const raw = readFileSync(join(root, 'raw', 'm1', 'workspaces', 'sbp-results.jsonl'), 'utf8').split('\n')[1];
    assert.equal(sbp[1].provenance.raw_sha256, sha(raw));
    assert.equal(sbp[1].provenance.source, 'workspaces/sbp-results.jsonl');
    assert.equal(sbp[1].provenance.machine, 'A');

    const [reb] = parse(files, 'records/swe-rebench/results.jsonl');
    assert.deepEqual(reb.benchmark, { name: 'swe-rebench', commit: null });
    assert.deepEqual(reb.provenance.original, { benchmark: { name: 'swebench-pro-v2', commit: null } });
    assert.ok(reb.provenance.transformations.includes('relabel-swe-rebench'));

    const [long] = parse(files, 'records/long/results.jsonl');
    assert.equal(long.benchmark.name, 'orchestrator-bench-long');
    assert.equal(long.provenance.original.benchmark.name, 'swebench-pro-v2');
    assert.equal(long.provenance.original.benchmark.commit, long.benchmark.commit, 'the commit is kept');
    assert.ok(long.provenance.transformations.includes('relabel-long'));

    const [h2h] = parse(files, 'records/fixtures/2026-11-29-h2h/results.jsonl');
    assert.equal(h2h.provenance.machine, 'B');
    for (const s of ['long', 'session', 'programbench'])
      assert.equal(parse(files, `records/${s}/results.jsonl`).length, 1, s);

    const man = JSON.parse(files.get('records/swebench-pro/results.manifest.json'));
    assert.equal(man.rows_in, 5);
    assert.equal(man.rows_out, 5);
    assert.equal(man.sources[0].sha256, sha(readFileSync(join(root, 'raw', 'm1', 'workspaces', 'sbp-results.jsonl'))));
    assert.equal(man.output_sha256, sha(files.get('records/swebench-pro/results.jsonl')));
    assert.deepEqual(
      man.transformations.map((t) => [t.name, t.rows]),
      [
        ['drop-runner-thread', 1],
        ['drop-prompt-cwd-hash', 4],
        ['add-provenance', 5],
      ],
    );
    assert.equal(man.counts.run_ids, 4);
    assert.equal(man.counts.run_ids_with_several_rows, 1);
    assert.equal(JSON.stringify(man).includes(root), false, 'no archive path in a manifest');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a suite with several sources: rows of A, C and the later runs of A, B and C in one file, one manifest over all, and a run id in two is refused', () => {
  const root = archive();
  try {
    const out = 'records/swe-rebench/results.jsonl';
    const { files, problems } = buildAll(root, { names: NO_NAMES });
    assert.deepEqual(problems, []);
    const recs = parse(files, out);
    assert.deepEqual(
      recs.map((r) => [r.provenance.machine, r.provenance.source, r.provenance.line]),
      [
        ['A', 'workspaces/reb-results.jsonl', 1],
        ['C', 'workspaces/reb-results.jsonl', 1],
        ['A', 'workspaces/hard17/reb-results.jsonl', 1],
        ['A', 'workspaces/opus56/reb-results.jsonl', 1],
        ['A', 'workspaces/opus56-grid/reb-results.jsonl', 1],
        ['A', 'workspaces/agy-varying14/reb-results.jsonl', 1],
        ['A', 'workspaces/agy-varying14/reb-results-quota.jsonl', 1],
        ['B', 'workspaces/fable-pairs/reb-results.jsonl', 1],
        ['A', 'workspaces/agy-neon-medium/reb-results.jsonl', 1],
        ['A', 'workspaces/agy-neon-medium/reb-results-quota.jsonl', 1],
        ['C', 'workspaces/opus56-sonnet56/reb-results.jsonl', 1],
        ['A', 'workspaces/astra63-screen/reb-results.jsonl', 1],
        ['A', 'workspaces/opus56-haiku55/reb-results.jsonl', 1],
        ['A', 'workspaces/prompt-study/pilot/reb-results.jsonl', 1],
        ['A', 'workspaces/prompt-study/confirm/reb-results.jsonl', 1],
        ['A', 'workspaces/astra-pilot/reb-results.jsonl', 1],
        ['A', 'workspaces/astra-pilot/reb-results-aborted.jsonl', 1],
        ['A', 'workspaces/astra-pilot/reb-results-aborted.jsonl', 2],
        ['B', 'workspaces/mix-screens/reb-results.jsonl', 1],
        ['B', 'workspaces/fable-luna/reb-results.jsonl', 1],
        ['A', 'workspaces/astra63-sol62/reb-results.jsonl', 1],
        ['A', 'workspaces/astra63-haiku55-screen/reb-results.jsonl', 1],
        ['A', 'workspaces/opus56-luna6-screen/reb-results.jsonl', 1],
        ['A', 'workspaces/openai-shortlist/reb-results.jsonl', 1],
        ['B', 'workspaces/agy-rest30/reb-results.jsonl', 1],
      ],
    );
    const man = JSON.parse(files.get(out.replace('.jsonl', '.manifest.json')));
    const src = (m, dir = '', file = 'reb-results.jsonl') =>
      sha(readFileSync(join(root, 'raw', m, 'workspaces', dir, file)));
    assert.deepEqual(
      man.sources.map((s) => [s.machine, s.rows, s.sha256]),
      [
        ['A', 1, src('m1')],
        ['C', 1, src('m3')],
        ['A', 1, src('m4', 'hard17')],
        ['A', 1, src('m4', 'opus56')],
        ['A', 1, src('m4', 'opus56-grid')],
        ['A', 1, src('m4', 'agy-varying14')],
        ['A', 1, src('m4', 'agy-varying14', 'reb-results-quota.jsonl')],
        ['B', 1, src('m5', 'fable-pairs')],
        ['A', 1, src('m4', 'agy-neon-medium')],
        ['A', 1, src('m4', 'agy-neon-medium', 'reb-results-quota.jsonl')],
        ['C', 1, src('m6', 'opus56-sonnet56')],
        ['A', 1, src('m4', 'astra63-screen')],
        ['A', 1, src('m4', 'opus56-haiku55')],
        ['A', 1, src('m4', join('prompt-study', 'pilot'))],
        ['A', 1, src('m4', join('prompt-study', 'confirm'))],
        ['A', 1, src('m4', 'astra-pilot')],
        ['A', 2, src('m4', 'astra-pilot', 'reb-results-aborted.jsonl')],
        ['B', 1, src('m5', 'mix-screens')],
        ['B', 1, src('m5', 'fable-luna')],
        ['A', 1, src('m4', 'astra63-sol62')],
        ['A', 1, src('m4', 'astra63-haiku55-screen')],
        ['A', 1, src('m4', 'opus56-luna6-screen')],
        ['A', 1, src('m4', 'openai-shortlist')],
        ['B', 1, src('m5', 'agy-rest30')],
      ],
    );
    assert.deepEqual([man.rows_in, man.rows_out, man.counts.run_ids], [25, 25, 25]);
    assert.equal(
      Object.values(man.counts.by_status).reduce((a, b) => a + b, 0),
      25,
    );
    assert.deepEqual(man.transformations.map((t) => [t.name, t.rows]).slice(-5), [
      ['relabel-swe-rebench', 3],
      ['price-from-pi', 1],
      ['void-quota-runs', 2],
      ['void-pilot-aborted', 2],
      ['add-provenance', 25],
    ]);
    assert.deepEqual(
      recs.slice(5, 13).map((r) => [r.void, r.provenance.original?.void === null]),
      [
        [null, false],
        ['ended on a provider limit', true],
        [null, false],
        [null, false],
        ['ended on a provider limit', true],
        [null, false],
        [null, false],
        [null, false],
      ],
      'only a run in a quota file becomes void, and its original value is kept',
    );
    assert.deepEqual(
      recs.slice(15, 18).map((r) => [r.void, r.resolved, r.provenance.original ?? null]),
      [
        [null, recs[15].resolved, null],
        ['ended on a provider limit', false, { void: null, resolved: true }],
        ['ended on a provider error', false, { void: null }],
      ],
      'an aborted attempt of the Astra pilot becomes void and is not resolved',
    );
    const { usage, provenance } = recs[2];
    assert.ok(
      usage.by_model_phase.every(
        (m) => m.cost_usd_est === 0.25 && m.price_key === m.model && !m.cost_basis_missing.length,
      ),
      'a model priced since the run takes the cost Pi reported',
    );
    assert.equal(usage.cost_usd_est, 0.25 * usage.by_model_phase.length);
    assert.ok(
      provenance.transformations.includes('price-from-pi') &&
        !recs[0].provenance.transformations.includes('price-from-pi'),
    );

    writeFileSync(
      join(root, 'raw', 'm3', 'workspaces', 'reb-results.jsonl'),
      readFileSync(join(root, 'raw', 'm1', 'workspaces', 'reb-results.jsonl')),
    );
    assert.match(buildAll(root, { names: NO_NAMES }).problems.join('\n'), /is in more than one source/);
    rmSync(join(root, 'raw', 'm4', 'workspaces', 'opus56'), { recursive: true });
    assert.throws(
      () => buildAll(root, { names: NO_NAMES }),
      /missing opus56\/reb-results\.jsonl/,
      'a missing batch is an error, not fewer rows',
    );
    rmSync(join(root, 'raw', 'm4'), { recursive: true });
    assert.throws(() => buildAll(root, { names: NO_NAMES }), /no late directory of machine A/);
    rmSync(join(root, 'raw', 'm3'), { recursive: true });
    assert.throws(
      () => buildAll(root, { names: NO_NAMES }),
      /no machine C/,
      'a missing contribution is an error, not fewer rows',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('judgements keep scores and ranks, and only hashes of reply and reason text', () => {
  const root = archive();
  try {
    const { files } = buildAll(root, { names: NO_NAMES });
    const text = files.get('records/judging/swebench-pro-hard51.jsonl');
    const [opus, sol] = parse(files, 'records/judging/swebench-pro-hard51.jsonl');
    assert.equal(opus.valid, true);
    assert.deepEqual(
      opus.candidates.map((c) => [c.label, c.arm, c.scores.overall, c.rank]),
      [
        ['A', 'base-pi', 6, 2],
        ['B', 'ext-pi', 8, 1],
      ],
    );
    assert.equal(opus.candidates[1].reason_sha256, sha(REASON));
    assert.deepEqual(
      opus.attempts.map((a) => a.outcome),
      ['run failed', 'ok'],
    );
    assert.equal(opus.accepted.attempt, 2);
    assert.equal(opus.judge_model.model, 'claude-opus-5-5');
    assert.equal(opus.set_sha256, sha('<task>\nsynthetic task\n</task>\n'), 'the hash of the judged set text');
    assert.equal(sol.done, false);
    assert.equal(sol.valid, false);
    assert.equal(sol.accepted, null);
    for (const s of [REASON, 'Misses the empty', 'thread-one', 'thread-two', 'aa11bb22', 'boom', 'synthetic task'])
      assert.equal(text.includes(s), false, s);
    const calls = files.get('analysis/model-selector-routing/results/calls.jsonl');
    assert.equal(calls.includes('The task text'), false);
    assert.equal(JSON.parse(calls).pick, 'strong');
    assert.equal(files.get('analysis/model-selector-routing/results/curve-reb.csv'), 'selector,score\nopus,0.5\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a council whose judges only ranked publishes ranks and reason hashes, without scores', () => {
  const root = archive();
  try {
    const { files, problems } = buildAll(root, { names: NO_NAMES });
    assert.deepEqual(problems, []);
    const out = 'records/judging/swe-rebench-settings.jsonl';
    const [astra, neon] = parse(files, out);
    assert.equal(astra.valid, true);
    assert.deepEqual(astra.rubric.criteria, []);
    assert.deepEqual(
      astra.candidates.map((c) => [c.label, c.arm, c.run_id, c.scores, c.rank]),
      [
        ['A', 'lean', 'l-p01', null, 3],
        ['B', 'solo', 's-p01', null, 1],
        ['C', 'default', 'd-p01', null, 2],
      ],
    );
    assert.equal(astra.candidates[1].reason_sha256, sha(REASON));
    assert.equal(astra.candidates[1].reason_chars, REASON.length);
    assert.equal(astra.judge_model.model, 'gpt-6.3-astra');
    assert.equal(astra.set_sha256, sha('<task>\nsynthetic ranked task\n</task>\n'));
    assert.equal(astra.provenance.key, 'workspaces/sbp-council-settings/key/sets-key.json');
    assert.equal(neon.done, true);
    assert.equal(neon.valid, false, 'a ranking that names a label twice is not valid');
    assert.deepEqual(
      neon.candidates.map((c) => [c.rank, c.reason_sha256]),
      [
        [null, null],
        [null, null],
        [null, null],
      ],
    );
    for (const s of [REASON, 'unrelated rename', 'thread-three', 'ee55ff66', 'synthetic ranked task'])
      assert.equal(files.get(out).includes(s), false, s);
    assert.deepEqual(JSON.parse(files.get('records/judging/swe-rebench-settings.manifest.json')).counts, {
      judgements: { 'astra: valid': 1, 'neon: done, not valid': 1 },
      sets: 1,
    });
    const dir = join(root, 'raw', 'm4', 'workspaces', 'sbp-council-settings');
    rmSync(join(dir, 'key', 'full.json'));
    assert.deepEqual(buildAll(root, { names: NO_NAMES }).problems, ['sbp-council-settings: key/full.json missing']);
    rmSync(dir, { recursive: true });
    const without = buildAll(root, { names: NO_NAMES });
    assert.deepEqual(without.problems, []);
    assert.equal(without.files.has(out), false, 'a council that is not in the archive is left out');
    assert.ok(without.skipped.includes(out), 'and named');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('parseRanking follows settings/run.py: every label ranked once, with a reason each, and no scores needed', () => {
  const ok = '{"ranking":["B","A"],"reasons":{"A":"r","B":"s"}}';
  assert.ok(parseRanking(ok, ['A', 'B']));
  assert.ok(parseRanking('```json\n' + ok + '\n```', ['A', 'B']));
  assert.equal(parseRanking('{"ranking":["B"],"reasons":{"A":"r","B":"s"}}', ['A', 'B']), null);
  assert.equal(parseRanking('{"ranking":["B","A"],"reasons":{"A":"r"}}', ['A', 'B']), null);
  assert.equal(parseRanking('{"ranking":["B","A"],"reasons":{"A":"r","B":" "}}', ['A', 'B']), null);
  assert.equal(parseRanking('{"ranking":["B","A"],"reasons":{"A":"r","B":7}}', ['A', 'B']), null);
  assert.equal(parseRanking('no json', ['A', 'B']), null);
  assert.equal(parseRanking(null, ['A', 'B']), null);
});

test('parseVerdict follows verdict.py: every label scored 0-10 on every criterion, with a reason, ranked once', () => {
  const crit = ['overall'];
  assert.ok(parseVerdict('```json\n{"scores":{"A":{"overall":3,"reason":"r"}},"ranking":["A"]}\n```', ['A'], crit));
  assert.equal(parseVerdict('{"scores":{"A":{"overall":11,"reason":"r"}},"ranking":["A"]}', ['A'], crit), null);
  assert.equal(parseVerdict('{"scores":{"A":{"overall":3}},"ranking":["A"]}', ['A'], crit), null);
  assert.equal(parseVerdict('{"scores":{"A":{"overall":3,"reason":"r"}},"ranking":[]}', ['A'], crit), null);
  assert.equal(parseVerdict('no json', ['A'], crit), null);
});

test('CLI: writes under --root, a second run changes nothing, --check agrees, and the archive comes from the environment', () => {
  const root = archive();
  const out = mkdtempSync(join(tmpdir(), 'publish-out-'));
  try {
    const env = cleanEnv({ [ARTIFACTS_ENV]: root, [NAMES_ENV]: '' });
    let r = spawnSync(process.execPath, [SCRIPT, '--write', '--root', out], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    const before = readFileSync(join(out, 'records', 'swebench-pro', 'results.jsonl'), 'utf8');
    r = spawnSync(process.execPath, [SCRIPT, '--write', '--root', out], { encoding: 'utf8', env });
    assert.match(r.stdout, /0 file\(s\) written/);
    assert.equal(readFileSync(join(out, 'records', 'swebench-pro', 'results.jsonl'), 'utf8'), before);
    r = spawnSync(process.execPath, [SCRIPT, '--root', out, '--check'], { encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stderr);
    writeFileSync(join(out, 'records', 'long', 'results.jsonl'), '');
    r = spawnSync(process.execPath, [SCRIPT, '--root', out, '--check'], { encoding: 'utf8', env });
    assert.equal(r.status, 1);
    const noEnv = cleanEnv();
    delete noEnv[ARTIFACTS_ENV];
    r = spawnSync(process.execPath, [SCRIPT, '--write', '--root', out], { encoding: 'utf8', env: noEnv });
    assert.equal(r.status, 64);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
  }
});

test('CLI: runs when started through a symlink to the checkout', () => {
  inTempDir((dir) => {
    symlinkSync(ROOT, join(dir, 'link'));
    const script = join(dir, 'link', 'harness', 'scripts', 'publish-records.mjs');
    assert.equal(spawnSync(process.execPath, [script]).status, 64, 'usage');
  });
});

test('CLI: a leaking row (a path, or a short private name from the environment) stops the run and nothing is written', () => {
  const [, pi] = rawRecords().sbp;
  const pathLeak = {
    ...pi,
    run_id: 'sbp-leak-r1',
    runner: { ...pi.runner, error: ['', 'srv', 'data', 'x'].join('/') },
  };
  const nameLeak = { ...pi, run_id: 'sbp-h51-zq-r9' };
  for (const [row, names, want] of [
    [pathLeak, '', /absolute path/],
    [nameLeak, 'zq', /private name/],
  ]) {
    const root = archive({ extraSbp: [row] });
    const out = mkdtempSync(join(tmpdir(), 'publish-out-'));
    try {
      const r = spawnSync(process.execPath, [SCRIPT, '--write', '--root', out], {
        encoding: 'utf8',
        env: cleanEnv({ [ARTIFACTS_ENV]: root, [NAMES_ENV]: names }),
      });
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stderr, want);
      assert.match(r.stderr, /nothing written/);
      assert.equal(existsSync(join(out, 'records')), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(out, { recursive: true, force: true });
    }
  }
});

test('writeAll compares without writing in check mode', () => {
  const out = mkdtempSync(join(tmpdir(), 'publish-out-'));
  try {
    const files = new Map([['records/x/a.jsonl', '{}\n']]);
    assert.deepEqual(writeAll(files, out, { check: true }), { written: [], differing: ['records/x/a.jsonl'] });
    assert.equal(existsSync(join(out, 'records')), false);
    assert.deepEqual(writeAll(files, out).written, ['records/x/a.jsonl']);
    assert.deepEqual(writeAll(files, out, { check: true }).differing, []);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
