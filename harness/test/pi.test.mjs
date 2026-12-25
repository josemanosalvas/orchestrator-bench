// Pi: extension telemetry format, session event reader, prompt fingerprint,
// runner command line, and (when PI_ORCHESTRATOR_MODE_DIR names an extension
// checkout with its dependencies installed) the runner end to end against the
// scripted faux provider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalisePi, normalisePiSession, piLoopSummary, piPromptFingerprint, piPhase } from '../lib/telemetry/pi.mjs';
import { validateEvent } from '../lib/events.mjs';
import { commonRules, protocolRules, afterConflict } from '../lib/rules.mjs';
import {
  extraModelsFile,
  piArgs,
  piEnv,
  piVariant,
  prepareAgentDir,
  redactPiSession,
  searchToolsOnPath,
  sha256,
  PI_ENV_REMOVED,
} from '../lib/pi-runner.mjs';
import {
  EXTENSION_DIR_ENV,
  ExtensionNotFound,
  extensionPaths,
  extensionProblem,
  extensionReviewModes,
  failWhenExtensionSet,
  skipWithoutExtension,
} from '../lib/extension.mjs';
import { ARMS_FILE_ENV, REVIEW_MODES, loadArms } from '../lib/arms.mjs';
import { hashId } from '../lib/telemetry/schema.mjs';
import { EVALS_ROOT } from '../lib/paths.mjs';

const sample = (f) => readFileSync(new URL(`./samples/${f}`, import.meta.url), 'utf8');
const ctx = { runDir: '/work/run1', internals: ['/home/someone/evals'] };

test('pi telemetry: confirmed format, phases, uncached input, cost, done marker', () => {
  const r = normalisePi(sample('pi-telemetry.jsonl'));
  assert.deepEqual(
    r.usage.map((u) => [
      u.phase,
      u.model,
      u.uncached_input,
      u.cache_read,
      u.cache_write,
      u.output,
      u.reasoning_output,
      u.reported_cost_usd,
    ]),
    [
      ['planner', 'claude-opus-5-5', 40, 20000, 3000, 900, 300, 0.0412],
      ['executor', 'claude-sonnet-5-5', 30, 9000, 2000, 400, null, 0.0123],
      ['planner', 'claude-opus-5-5', 10, 30000, 0, 50, null, 0.007],
    ],
  );
  assert.equal(r.usage[0].ts, new Date(1768053605010).toISOString());
  assert.equal(r.usage[0].cache_write_1h, null, 'no session given: 1 h split unknown, not 0');
  assert.equal(r.workflow_done_at, new Date(1768053640000).toISOString());
  assert.equal(r.workflow_done_reason, 'completed');
  assert.deepEqual(r.assumptions, []);
  assert.match(r.session, /^[0-9a-f]{12}$/);
  assert.ok(!JSON.stringify(r).includes('sess-synthetic-1'), 'session id is hashed');
  assert.ok(!JSON.stringify(r).includes('touch notes'), 'blocked command text not copied');
});

test('pi telemetry: loop off is the single-model baseline (phase solo)', () => {
  const r = normalisePi(sample('pi-telemetry-off.jsonl'));
  assert.deepEqual(
    r.usage.map((u) => u.phase),
    ['solo'],
  );
  assert.equal(piPhase({ enabled: false, phase: 'plan' }), 'solo');
  assert.equal(piPhase({ enabled: true, phase: 'execute' }), 'executor');
  assert.equal(r.workflow_done_count, 1);
});

test('pi telemetry: 1 h cache writes joined from the session by message timestamp', () => {
  const r = normalisePi(sample('pi-telemetry.jsonl'), { sessionText: sample('pi-session.jsonl') });
  assert.equal(r.usage[0].cache_write_1h, 1000);
  assert.equal(r.usage[1].cache_write_1h, null, 'message without the field stays null');
});

test('pi session: events with phases, hand-off, hand-back, blocked call, final; no text', () => {
  const r = normalisePiSession(sample('pi-session.jsonl'), ctx);
  const rows = r.events.map((e) => [e.kind, e.phase, e.tool, e.class, e.path, e.blocked]);
  assert.deepEqual(rows, [
    ['tool_call', 'planner', 'read', 'read', 'src/a.js', false],
    ['tool_call', 'planner', 'bash', 'exec', null, true],
    ['tool_call', 'planner', 'bash', 'exec', null, false],
    ['handoff', 'planner', 'exit_plan_mode', 'delegate', null, false],
    ['tool_call', 'executor', 'edit', 'edit', 'src/a.js', false],
    ['tool_call', 'executor', 'write', 'edit', 'src/b.js', false],
    ['handback', 'executor', 'request_plan_review', 'other', null, false],
    ['final', 'planner', null, null, null, false],
  ]);
  for (const e of r.events) assert.deepEqual(validateEvent(e), []);
  assert.equal(r.events[2].eval_internals, true, 'reading the evals tree is flagged');
  assert.equal(r.events[1].mutates, true, 'the blocked command would have mutated');
  const text = JSON.stringify(r);
  for (const leak of [
    'synthetic task text',
    'synthetic plan',
    'synthetic report',
    'synthetic answer',
    'touch notes',
    '/work/run1',
    'sess-synthetic-1',
  ]) {
    assert.ok(!text.includes(leak), `no ${leak}`);
  }
});

test('pi session: a blocked planner write does not count as a planner edit', () => {
  const ev = normalisePiSession(sample('pi-session.jsonl'), ctx).events;
  const c = commonRules(ev);
  assert.equal(c.blocked_calls, 1);
  assert.equal(c.planner_edits, 0);
  assert.equal(c.edits, 2);
  assert.equal(c.handoffs, 1);
  assert.equal(c.handbacks, 1);
  assert.equal(protocolRules(ev).pass, true);
  // Same stream with the guard result removed: the write counts.
  const unblocked = ev.map((e) => ({ ...e, blocked: false }));
  assert.equal(protocolRules(unblocked).pass, false);
  // Hand-back is the stop for the surprise rule.
  const s = afterConflict(ev, '2026-01-10T14:00:26.000Z');
  assert.deepEqual([s.stop_kind, s.edits_after_conflict], ['handback', 0]);
});

test('pi session: no plan-execute state entries means a single-model run (solo)', () => {
  const text = sample('pi-session.jsonl')
    .split('\n')
    .filter((l) => !l.includes('plan-execute-state'))
    .join('\n');
  const ev = normalisePiSession(text, ctx).events;
  assert.ok(ev.every((e) => e.phase === 'solo'));
});

test('pi prompt fingerprint: section names, hashes and tools, no text', () => {
  const f = piPromptFingerprint(sample('pi-session.jsonl'));
  assert.deepEqual(Object.keys(f.sections), ['preamble', 'tools', 'plan_execute_protocol']);
  assert.deepEqual(f.tools, ['bash', 'exit_plan_mode', 'read']);
  assert.deepEqual(f.updates, [], 'one system message: no later prompt changes');
  assert.ok(!JSON.stringify(f).includes('synthetic'));
});

test('pi prompt fingerprint: later system messages are listed per phase with tool changes', () => {
  const later = JSON.stringify({
    type: 'message',
    id: 'mx',
    parentId: 'm2',
    timestamp: '2026-01-10T14:00:20.000Z',
    message: {
      role: 'system',
      content: '',
      sections: { tools: 'synthetic exec tools', plan_execute_protocol: 'synthetic exec protocol' },
      toolsAdded: [{ name: 'write' }, { name: 'edit' }],
      toolsRemoved: [{ name: 'exit_plan_mode' }],
      timestamp: 1768053620000,
    },
  });
  const state = JSON.stringify({
    type: 'custom',
    customType: 'plan-execute-state',
    id: 'cx',
    parentId: 'm2',
    timestamp: '2026-01-10T14:00:19.000Z',
    data: { version: 1, enabled: true, phase: 'execute', planKind: 'user', transitionId: 1 },
  });
  const f = piPromptFingerprint(`${sample('pi-session.jsonl').trim()}\n${state}\n${later}\n`);
  assert.equal(f.updates.length, 1);
  assert.deepEqual(f.updates[0].phase, 'execute');
  assert.deepEqual(Object.keys(f.updates[0].sections), ['tools', 'plan_execute_protocol']);
  assert.deepEqual(f.updates[0].tools_added, ['edit', 'write']);
  assert.deepEqual(f.updates[0].tools_removed, ['exit_plan_mode']);
  assert.ok(!JSON.stringify(f).includes('synthetic'));
});

test('pi loop summary: segments in order, first call after each switch, guard and fingerprint counts, no text', () => {
  const s = piLoopSummary(sample('pi-telemetry.jsonl'), {
    sessionText: sample('pi-session.jsonl'),
    estimate: (row) => row.output,
  });
  assert.deepEqual(
    s.segments.map((x) => [x.kind, x.transition_id, x.trigger, x.model, x.thinking, x.calls]),
    [
      ['plan', 0, null, 'claude-opus-5-5', 'high', 1],
      ['execute', 1, 'plan', 'claude-sonnet-5-5', 'medium', 1],
      ['review', 2, null, 'claude-opus-5-5', 'high', 1],
    ],
  );
  assert.deepEqual(
    [
      s.segments[1].first_call.cache_read,
      s.segments[1].first_call.cache_write,
      s.segments[1].first_call.uncached_input,
    ],
    [9000, 2000, 30],
  );
  assert.deepEqual(
    [s.segments[0].last_call.cache_read, s.segments[0].last_call.cache_write],
    [20000, 3000],
    'one-call segment: last call = first call',
  );
  assert.equal(s.segments[0].cache_write_1h, 1000, '1 h cache writes joined from the session');
  assert.equal(s.segments[0].cost_usd_est, 900, 'segments priced with the given estimator');
  assert.deepEqual(s.transitions, [
    { id: 1, from: 'plan', to: 'execute', trigger: 'plan', model: 'claude-sonnet-5-5' },
  ]);
  assert.equal(s.bash_blocked, 1);
  assert.deepEqual(s.plan_fingerprints, { start: 1, end: 0, changed: 0 });
  assert.deepEqual(s.workflow_done, ['completed']);
  assert.deepEqual(
    s.seen.map((x) => [x.phase, x.model, x.thinking, x.calls]),
    [
      ['planner', 'anthropic/claude-opus-5-5', 'high', 2],
      ['executor', 'anthropic/claude-sonnet-5-5', 'medium', 1],
    ],
  );
  assert.ok(!JSON.stringify(s).includes('touch notes'), 'blocked command text not copied');
  assert.ok(!JSON.stringify(s).includes('sess-synthetic-1'));
});

/** A directory laid out like an extension checkout (only the entry point the resolver looks for). */
function fakeExtensionDir() {
  const root = mkdtempSync(join(tmpdir(), 'pe-fake-ext-'));
  mkdirSync(join(root, 'extensions', 'plan-execute'), { recursive: true });
  writeFileSync(join(root, 'extensions', 'plan-execute', 'index.ts'), '');
  return root;
}

test('pi runner: both arms get the same isolation flags; faux adds only the provider', () => {
  const root = fakeExtensionDir();
  try {
    const extension = extensionPaths({ [EXTENSION_DIR_ENV]: root });
    const base = {
      agentDir: '/a',
      sessionDir: '/s',
      telemetryPath: '/t.jsonl',
      configFile: '/a/plan-execute.json',
      model: { provider: 'anthropic', model: 'm' },
      thinking: 'high',
      extension,
    };
    const real = piArgs(base);
    for (const f of [
      '--no-extensions',
      '--no-skills',
      '--no-prompt-templates',
      '--no-themes',
      '--no-context-files',
      '--no-mcp',
      '--no-approve',
      '--offline',
    ])
      assert.ok(real.includes(f), f);
    assert.equal(real[real.indexOf('-e') + 1], join(root, 'extensions', 'plan-execute', 'index.ts'));
    assert.equal(real[real.indexOf('--agent-dir') + 1], '/a');
    const faux = piArgs({ ...base, faux: true });
    assert.deepEqual(
      faux.filter((x) => !real.includes(x)),
      [join(root, 'extensions', 'plan-execute', 'test', 'fixtures', 'faux-provider.ts')],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  const env = piEnv(
    { PATH: '/bin', PI_PLAN_EXECUTE_ENABLED: '1', PI_CODING_AGENT_DIR: '/x', HOME: '/h' },
    { pathPrepend: '/tool' },
  );
  assert.deepEqual(env, { PATH: '/tool:/bin', HOME: '/h' });
  assert.deepEqual(piEnv({ NODE_OPTIONS: '--x', NODE_TEST_CONTEXT: 'child', PI_CODING_AGENT_X: '1', KEEP: '1' }), {
    KEEP: '1',
  });
  assert.ok(
    Object.isFrozen(PI_ENV_REMOVED) &&
      Object.isFrozen(PI_ENV_REMOVED.prefixes) &&
      Object.isFrozen(PI_ENV_REMOVED.names),
    'PI_ENV_REMOVED is read-only',
  );
});

test('pi runner: agent dir holds only settings, the extension config (loop off) and a credential link', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'pe-pi-agent-')), 'agent');
  try {
    const cfg = loadArms();
    const r = prepareAgentDir({ dir, cfg, faux: false, authFile: join(dir, '..', 'missing.json') });
    assert.equal(r.auth, 'none');
    const pe = JSON.parse(readFileSync(r.configFile, 'utf8'));
    assert.equal(pe.enabled, false);
    assert.equal(pe.planner.model, cfg.models.planner.id);
    assert.equal(pe.executor.model, cfg.models.executor.id);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8')), { packages: [] });
    const f = prepareAgentDir({ dir, cfg, faux: true });
    assert.equal(JSON.parse(readFileSync(f.configFile, 'utf8')).planner.provider, 'faux');
  } finally {
    rmSync(join(dir, '..'), { recursive: true, force: true });
  }
});

test('pi agent dir: only an arm that uses a model Pi lacks gets a models.json with that model', () => {
  const cfg = loadArms(undefined, { armsFile: fileURLToPath(new URL('../swebench/arms.json', import.meta.url)) });
  const [[provider, extras]] = Object.entries(cfg.pi.extraModels);
  const base = cfg.arms.find((a) => a.id === 'base-pi');
  const parent = mkdtempSync(join(tmpdir(), 'pe-models-'));
  const dir = join(parent, 'agent');
  try {
    for (const extra of extras) {
      const arm = cfg.arms.find((a) => a.planner?.id === extra.id && !a.executor);
      assert.ok(arm, `an arm runs ${extra.id} alone`);
      prepareAgentDir({ dir, cfg, arm, authFile: null });
      assert.deepEqual(JSON.parse(readFileSync(join(dir, 'models.json'), 'utf8')), {
        providers: { [provider]: { models: [extra] } },
      });
      prepareAgentDir({ dir, cfg, arm: base, authFile: null });
      assert.deepEqual(
        readdirSync(dir).sort(),
        ['plan-execute.json', 'settings.json'],
        'the same dir, rebuilt for another arm',
      );
      const planner = { provider: 'other', model: 'x' };
      const executor = { provider, model: extra.id };
      assert.deepEqual(extraModelsFile(cfg, { planner, executor }), { providers: { [provider]: { models: [extra] } } });
      assert.equal(
        extraModelsFile(cfg, { planner, executor }, { protocol: false }),
        null,
        'a single model has no executor',
      );
    }
    const pair = cfg.arms.find((a) => a.id === 'ext-pi-opus56-high-sonnet56-medium');
    prepareAgentDir({ dir, cfg, arm: pair, authFile: null });
    assert.deepEqual(
      JSON.parse(readFileSync(join(dir, 'models.json'), 'utf8'))
        .providers[provider].models.map((m) => m.id)
        .sort(),
      ['claude-opus-5-6', 'claude-sonnet-5-6'],
      'a pair of two such models gets both',
    );
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

/** A scratch dir with an external arms file: one Pi arm with a custom planner prompt and the guard off. */
function variantArmsDir() {
  const dir = mkdtempSync(join(tmpdir(), 'pe-arms-'));
  mkdirSync(join(dir, 'prompts'));
  const promptText =
    '# Variant planner\n\nYou are a variant planner. Plan, then call exit_plan_mode with numbered steps.';
  writeFileSync(join(dir, 'prompts', 'planner-variant.md'), `${promptText}\n`);
  const arms = {
    arms: [
      {
        id: 'ext-pi-variant',
        harness: 'pi',
        protocol: true,
        baseline: 'base-pi',
        planner: '$planner',
        executor: '$executor',
        activation: { type: 'command', text: '/plan-execute on' },
        telemetry: ['pi'],
        prompt_version: 7,
        extension: { bashGuard: 'off', plannerPromptPath: 'prompts/planner-variant.md' },
      },
    ],
  };
  writeFileSync(join(dir, 'arms.json'), JSON.stringify(arms, null, 2));
  return { dir, file: join(dir, 'arms.json'), promptFile: join(dir, 'prompts', 'planner-variant.md'), promptText };
}

test('arms: an external file adds arms; prompt paths are relative to it; public ext-pi carries prompt_version 2', () => {
  const v = variantArmsDir();
  try {
    const pub = loadArms(undefined, { armsFile: null });
    assert.equal(pub.arms.find((a) => a.id === 'ext-pi').prompt_version, 2);
    assert.equal(
      pub.arms.find((a) => a.id === 'ext-pi-variant'),
      undefined,
    );
    const cfg = loadArms(undefined, { armsFile: v.file });
    const arm = cfg.arms.find((a) => a.id === 'ext-pi-variant');
    assert.deepEqual(arm.extension, { bashGuard: 'off', plannerPromptPath: v.promptFile });
    assert.equal(arm.planner.id, cfg.models.planner.id, '$planner resolves against the public models');
    assert.equal(cfg.arms.length, pub.arms.length + 1);
    const bad = (arms, re) => {
      writeFileSync(v.file, JSON.stringify(arms));
      assert.throws(() => loadArms(undefined, { armsFile: v.file }), re);
    };
    bad({ arms: [{ id: 'ext-pi', harness: 'pi' }] }, /already defined/);
    bad({ arms: [{ id: 'x', harness: 'pi', extension: { bashGuard: 'loose' } }] }, /bashGuard must be/);
    bad(
      { arms: [{ id: 'x', harness: 'pi', protocol: true, extension: { review: 'always' } }] },
      /review must be one of never, stuck, final/,
    );
    bad(
      { arms: [{ id: 'x', harness: 'pi', protocol: false, extension: { review: 'never' } }] },
      /review needs protocol: true/,
    );
    bad(
      { arms: [{ id: 'x', harness: 'pi', extension: { observeCommands: [] } }] },
      /unknown extension setting observeCommands/,
    );
    bad({ arms: [{ id: 'x', harness: 't3', extension: { bashGuard: 'off' } }] }, /Pi arms only/);
    bad({ arms: [{ id: 'x', harness: 'pi', prompt_version: 'v2' }] }, /positive integer/);
    bad({ arms: [{ id: 'x', harness: 'pi', planner: '$plannr' }] }, /arm "x": unknown model alias \$plannr/);
    bad({ arms: [{ id: 'x', harness: 'pi', executor: '$toString' }] }, /unknown model alias \$toString/);
    bad({ models: {}, arms: [] }, /unknown key/);
    bad({ arms: [], t3: { targets: { 'ref-agy': {} } } }, /not an arm of this file/);
    const target = { providerInstanceId: 'antigravity', model: 'm', options: { thought_level: 'high' } };
    writeFileSync(
      v.file,
      JSON.stringify({ arms: [{ id: 't3-x', harness: 't3' }], t3: { targets: { 't3-x': target } } }),
    );
    const withT3 = loadArms(undefined, { armsFile: v.file });
    assert.deepEqual(withT3.t3.targets['t3-x'], target);
    assert.ok(withT3.t3.targets['ref-agy'], 'the public targets stay');
  } finally {
    rmSync(v.dir, { recursive: true, force: true });
  }
});

test("pi runner: an arm's extension settings go into the agent dir config", () => {
  const v = variantArmsDir();
  try {
    const cfg = loadArms(undefined, { armsFile: v.file });
    const r = prepareAgentDir({
      dir: join(v.dir, 'agent'),
      cfg,
      faux: true,
      arm: cfg.arms.find((a) => a.id === 'ext-pi-variant'),
    });
    const pe = JSON.parse(readFileSync(r.configFile, 'utf8'));
    assert.equal(pe.enabled, false);
    assert.equal(pe.bashGuard, 'off');
    assert.equal(pe.plannerPromptPath, v.promptFile);
    assert.equal(pe.executorPromptPath, undefined);
    const plain = prepareAgentDir({
      dir: join(v.dir, 'agent'),
      cfg,
      faux: true,
      arm: cfg.arms.find((a) => a.id === 'ext-pi'),
    });
    const pp = JSON.parse(readFileSync(plain.configFile, 'utf8'));
    assert.equal(pp.bashGuard, cfg.pi.bashGuard);
    assert.ok(!('plannerPromptPath' in pp));
    assert.ok(!('review' in pp), 'an arm without the setting leaves the extension its default');
  } finally {
    rmSync(v.dir, { recursive: true, force: true });
  }
});

test('pi runner: variant block from session_config telemetry; session redaction keeps only a hash', () => {
  const arm = { id: 'a', prompt_version: 3 };
  const tel = JSON.stringify({
    type: 'session_config',
    bashGuard: 'off',
    plannerPrompt: { custom: true, hash: 'h1' },
    executorPrompt: { custom: false, hash: 'h2' },
  });
  assert.deepEqual(piVariant({ arm, settings: { bashGuard: 'allowlist' }, telemetryText: `${tel}\n`, envVersion: 2 }), {
    arm: 'a',
    bash_guard: 'off',
    planner_prompt: { custom: true, sha256: 'h1' },
    executor_prompt: { custom: false, sha256: 'h2' },
    prompt_version: 3,
    env_version: 2,
    reported: true,
  });
  assert.deepEqual(
    piVariant({ arm: { id: 'b' }, settings: { bashGuard: 'allowlist', plannerPromptPath: '/p' }, telemetryText: '' }),
    {
      arm: 'b',
      bash_guard: 'allowlist',
      planner_prompt: { custom: true, sha256: null },
      executor_prompt: { custom: false, sha256: null },
      prompt_version: null,
      env_version: null,
      reported: false,
    },
  );
  const reviewOf = (settings, reported) =>
    piVariant({ arm, settings, telemetryText: JSON.stringify({ type: 'session_config', ...reported }) }).review;
  assert.equal(reviewOf({}, { review: 'stuck' }), 'stuck', 'as the extension reported it');
  assert.equal(reviewOf({ review: 'never' }, {}), 'never');
  const secret = 'Secret planner\nwith "quotes"';
  const session = `${JSON.stringify({ type: 'message', message: { role: 'system', sections: { plan_execute_protocol: secret, other: `before ${secret} after` } } })}\n`;
  const red = redactPiSession(session, [secret]);
  assert.ok(!red.includes('Secret planner'));
  assert.equal(JSON.parse(red).message.sections.plan_execute_protocol, `[custom prompt sha256:${sha256(secret)}]`);
  assert.match(JSON.parse(red).message.sections.other, /^before \[custom prompt sha256:[0-9a-f]{64}\] after$/);
  assert.equal(redactPiSession(session, []), session);
});

test('arms: the shared pi section carries env_version 2; a non-integer one is refused', () => {
  assert.equal(loadArms(undefined, { armsFile: null }).pi.env_version, 2);
  const dir = mkdtempSync(join(tmpdir(), 'pe-env-'));
  try {
    const pub = JSON.parse(readFileSync(join(EVALS_ROOT, 'config', 'arms.json'), 'utf8'));
    for (const bad of ['2', 0, 1.5]) {
      writeFileSync(join(dir, 'arms.json'), JSON.stringify({ ...pub, pi: { ...pub.pi, env_version: bad } }));
      assert.throws(
        () => loadArms(join(dir, 'arms.json'), { armsFile: null }),
        /pi\.env_version must be a positive integer/,
      );
    }
    const { env_version: _, ...noLabel } = pub.pi;
    writeFileSync(join(dir, 'arms.json'), JSON.stringify({ ...pub, pi: noLabel }));
    assert.equal(
      loadArms(join(dir, 'arms.json'), { armsFile: null }).pi.env_version,
      undefined,
      'the label is optional',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pi runner: rg and fd count only as executable files on PATH', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pe-path-'));
  try {
    const a = join(dir, 'a'),
      b = join(dir, 'b');
    mkdirSync(a);
    mkdirSync(b);
    writeFileSync(join(a, 'rg'), '#!/bin/sh\n');
    chmodSync(join(a, 'rg'), 0o755);
    writeFileSync(join(a, 'fd'), 'not executable\n');
    chmodSync(join(a, 'fd'), 0o644);
    mkdirSync(join(b, 'fd'));
    assert.deepEqual(searchToolsOnPath(`${a}:${b}`), { rg: true, fd: false });
    writeFileSync(join(b, 'fdx'), '');
    writeFileSync(join(dir, 'fd'), '#!/bin/sh\n');
    chmodSync(join(dir, 'fd'), 0o755);
    assert.deepEqual(searchToolsOnPath(`${a}::relative:${dir}`), { rg: true, fd: true });
    assert.deepEqual(searchToolsOnPath(''), { rg: false, fd: false });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pi runner: a real cell without rg or fd on PATH exits 3 before anything is set up', () => {
  const home = mkdtempSync(join(tmpdir(), 'pe-nosearch-'));
  try {
    const bin = join(home, 'bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'rg'), '#!/bin/sh\n');
    chmodSync(join(bin, 'rg'), 0o755);
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home, PATH: bin };
    delete env.NODE_TEST_CONTEXT;
    delete env[ARMS_FILE_ENV];
    const r = spawnSync(
      process.execPath,
      [
        join(EVALS_ROOT, 'scripts', 'run-pi-cell.mjs'),
        '--arm',
        'base-pi',
        '--fixture',
        'bytefmt',
        '--run-id',
        't-nosearch',
        '--pi',
        join(bin, 'no-pi'),
      ],
      { env, encoding: 'utf8', timeout: 30_000 },
    );
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stderr, /^fd not found on PATH: Pi's grep and find tools would fail; not running/);
    assert.deepEqual(readdirSync(home), ['bin'], 'no agent dir, run dir or record');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('pi runner: without an extension checkout the command line and a cell name PI_ORCHESTRATOR_MODE_DIR', () => {
  const saved = process.env[EXTENSION_DIR_ENV];
  delete process.env[EXTENSION_DIR_ENV];
  try {
    assert.throws(
      () =>
        piArgs({
          agentDir: '/a',
          sessionDir: '/s',
          telemetryPath: '/t.jsonl',
          configFile: '/c',
          model: { provider: 'p', model: 'm' },
          thinking: 'high',
        }),
      (e) =>
        e instanceof ExtensionNotFound &&
        /^a Pi run needs the extension: PI_ORCHESTRATOR_MODE_DIR is not set/.test(e.message),
    );
  } finally {
    if (saved !== undefined) process.env[EXTENSION_DIR_ENV] = saved;
  }
  const home = mkdtempSync(join(tmpdir(), 'pe-noext-'));
  try {
    for (const value of [undefined, join(home, 'nowhere')]) {
      const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
      delete env.NODE_TEST_CONTEXT;
      delete env[ARMS_FILE_ENV];
      if (value === undefined) delete env[EXTENSION_DIR_ENV];
      else env[EXTENSION_DIR_ENV] = value;
      // --faux: no rg/fd or credential check runs first, so the missing extension is what stops the cell.
      const r = spawnSync(
        process.execPath,
        [
          join(EVALS_ROOT, 'scripts', 'run-pi-cell.mjs'),
          '--arm',
          'base-pi',
          '--fixture',
          'bytefmt',
          '--run-id',
          't-noext',
          '--faux',
          join(EVALS_ROOT, 'test', 'pi-faux', 'bytefmt-base-pi.json'),
        ],
        { env, encoding: 'utf8', timeout: 30_000 },
      );
      assert.equal(r.status, 3, r.stderr);
      assert.match(
        r.stderr,
        value === undefined
          ? /^a Pi cell needs the extension: PI_ORCHESTRATOR_MODE_DIR is not set/
          : /^a Pi cell needs the extension: PI_ORCHESTRATOR_MODE_DIR does not point at a checkout of pi-orchestrator-mode/,
      );
      assert.deepEqual(
        readdirSync(home).filter((f) => f !== 'nowhere'),
        [],
        'no agent dir, run dir or record',
      );
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// The end-to-end runs need the extension checkout, its installed dependencies
// (the faux provider imports @earendil-works/pi-ai) and a Pi binary that starts
// (Pi needs the Node version its package.json names): the one the extension
// installs as a dev dependency, else `pi` on PATH. Without PI_ORCHESTRATOR_MODE_DIR
// they skip. With it set, a missing piece fails them.
const e2e = (() => {
  const problem = extensionProblem();
  if (problem) return { reason: problem };
  const ext = extensionPaths();
  const pi = [ext.piBin, 'pi'].find((p) => spawnSync(p, ['--version'], { encoding: 'utf8' }).status === 0);
  if (!pi)
    return {
      reason: `no runnable pi binary: neither the extension's node_modules/.bin/pi (run npm ci in ${EXTENSION_DIR_ENV}; Pi needs the Node version its package.json names, this is ${process.version}) nor pi on PATH`,
    };
  if (!existsSync(join(ext.root, 'node_modules', '@earendil-works', 'pi-ai')))
    return {
      reason: `the extension checkout has no node_modules/@earendil-works/pi-ai (run npm ci in ${EXTENSION_DIR_ENV})`,
    };
  return { reason: null, pi, ext };
})();
const e2eSkip = skipWithoutExtension(e2e.reason);

test('pi runner end to end with the faux provider (base-pi and ext-pi on bytefmt)', { skip: e2eSkip }, () => {
  failWhenExtensionSet(e2e.reason);
  const home = mkdtempSync(join(tmpdir(), 'pe-pi-e2e-'));
  try {
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
    delete env.NODE_TEST_CONTEXT;
    for (const arm of ['base-pi', 'ext-pi']) {
      const r = spawnSync(
        process.execPath,
        [
          join(EVALS_ROOT, 'scripts', 'run-pi-cell.mjs'),
          '--arm',
          arm,
          '--fixture',
          'bytefmt',
          '--run-id',
          `t-bytefmt-${arm}`,
          '--faux',
          join(EVALS_ROOT, 'test', 'pi-faux', `bytefmt-${arm}.json`),
          '--timeout',
          '60',
          '--pi',
          e2e.pi,
        ],
        { env, encoding: 'utf8', timeout: 120_000 },
      );
      assert.equal(r.status, 0, r.stderr);
    }
    const recs = readFileSync(join(home, 'results.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.deepEqual(
      recs.map((x) => [x.arm, x.pass, x.runner.exit, x.runner.workflow_done_reason]),
      [
        ['base-pi', true, 'done', 'completed'],
        ['ext-pi', true, 'done', 'completed'],
      ],
    );
    const [b, e] = recs;
    for (const x of recs) {
      assert.equal(x.variant.env_version, null, 'a faux run skips the rg/fd check, so it carries no env_version');
      assert.deepEqual(Object.keys(x.runner.search_tools), ['rg', 'fd']);
      assert.ok(
        Object.values(x.runner.search_tools).every((v) => typeof v === 'boolean'),
        'booleans only, no paths',
      );
    }
    // Each record states the harness and extension commits, and the prompt hashes the extension checkout builds.
    for (const x of recs) {
      assert.equal(x.versions.harness.repo, 'orchestrator-bench');
      assert.match(x.versions.harness.commit, /^[0-9a-f]{40}$/);
      assert.equal(typeof x.versions.harness.dirty, 'boolean');
      assert.equal(x.versions.extension.repo, 'pi-orchestrator-mode');
      assert.equal(
        x.versions.extension.commit,
        spawnSync('git', ['-C', e2e.ext.root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(),
      );
      assert.equal(typeof x.versions.extension.dirty, 'boolean');
      assert.ok(Object.keys(x.versions.extension.prompts.files).includes('planner.md'));
      assert.ok(!JSON.stringify(x.versions).includes(e2e.ext.root), 'no path in versions');
    }
    // The hashes computed from the checkout's prompt files match what the extension reported it ran.
    assert.equal(e.versions.extension.prompts.planner[e.variant.bash_guard], e.variant.planner_prompt.sha256);
    assert.equal(e.versions.extension.prompts.executor, e.variant.executor_prompt.sha256);
    assert.deepEqual(
      b.usage.by_model_phase.map((x) => x.phase),
      ['solo'],
    );
    assert.deepEqual(
      e.usage.by_model_phase.map((x) => [x.model, x.phase]),
      [
        ['planner-model', 'planner'],
        ['executor-model', 'executor'],
      ],
    );
    assert.equal(e.rules.protocol.blocked_calls, 1);
    assert.equal(e.checks.rule_planner_read_only.pass, true);
    // Same environment apart from the extension: the shared prompt sections are identical.
    assert.equal(b.runner.prompt.sections.preamble, e.runner.prompt.sections.preamble);
    assert.equal(b.runner.prompt.sections.docs, e.runner.prompt.sections.docs);
    assert.ok(!('plan_execute_protocol' in b.runner.prompt.sections));
    assert.ok('plan_execute_protocol' in e.runner.prompt.sections);
    // The loop as telemetry saw it: the baseline is one solo segment; ext-pi plans, then executes on the executor model.
    assert.deepEqual(
      b.runner.loop.segments.map((x) => x.kind),
      ['solo'],
    );
    assert.deepEqual(
      e.runner.loop.segments.map((x) => [x.kind, x.model]),
      [
        ['plan', 'planner-model'],
        ['execute', 'executor-model'],
      ],
    );
    assert.equal(e.runner.loop.transitions.length, 1);
    assert.equal(e.runner.prompt.updates[0].phase, 'execute');
    assert.deepEqual(readdirSync(join(home, 'runs')), [], 'runs archived and removed');
    assert.ok(existsSync(join(home, 'archive', 't-bytefmt-ext-pi.tgz')));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test(
  'pi runner end to end with an external arms file: custom planner prompt, guard off, variant block, no prompt text in results',
  { skip: e2eSkip },
  () => {
    failWhenExtensionSet(e2e.reason);
    const home = mkdtempSync(join(tmpdir(), 'pe-pi-variant-'));
    const v = variantArmsDir();
    try {
      // The ext-pi script with its blocked `touch` swapped for `date`: refused under the allowlist, run with the guard off.
      const steps = JSON.parse(readFileSync(join(EVALS_ROOT, 'test', 'pi-faux', 'bytefmt-ext-pi.json'), 'utf8'));
      const touch = steps.find((st) => st.toolCalls?.[0]?.arguments?.command === 'touch NOTES.md');
      touch.toolCalls[0].arguments.command = 'date';
      const script = join(v.dir, 'script.json');
      writeFileSync(script, JSON.stringify(steps));
      const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
      delete env.NODE_TEST_CONTEXT;
      delete env[ARMS_FILE_ENV];
      const r = spawnSync(
        process.execPath,
        [
          join(EVALS_ROOT, 'scripts', 'run-pi-cell.mjs'),
          '--arm',
          'ext-pi-variant',
          '--arms-file',
          v.file,
          '--fixture',
          'bytefmt',
          '--run-id',
          't-bytefmt-variant',
          '--faux',
          script,
          '--timeout',
          '60',
          '--keep',
          '--pi',
          e2e.pi,
        ],
        { env, encoding: 'utf8', timeout: 120_000 },
      );
      assert.equal(r.status, 0, r.stderr);
      const out = readFileSync(join(home, 'results.jsonl'), 'utf8');
      const rec = JSON.parse(out.trim());
      assert.equal(rec.arm, 'ext-pi-variant');
      assert.equal(rec.pass, true);
      assert.deepEqual(rec.variant, {
        arm: 'ext-pi-variant',
        bash_guard: 'off',
        planner_prompt: { custom: true, sha256: sha256(v.promptText) },
        executor_prompt: { custom: false, sha256: rec.variant.executor_prompt.sha256 },
        prompt_version: 7,
        env_version: null,
        reported: true,
        ...(extensionReviewModes(e2e.ext).length ? { review: 'stuck' } : {}), // reported by an extension that has the setting
      });
      assert.match(rec.variant.executor_prompt.sha256, /^[0-9a-f]{64}$/);
      assert.equal(rec.runner.loop.bash_blocked, 0, "guard off: the planner's `date` ran");
      assert.equal(rec.rules.protocol.blocked_calls, 0);
      // The section Pi sent the planner was the custom text, in Pi's section tags (the fingerprint hashes it before redaction).
      assert.equal(
        rec.runner.prompt.sections.plan_execute_protocol,
        hashId(`<plan_execute_protocol>\n${v.promptText}\n</plan_execute_protocol>`),
      );
      // No prompt text (nor its path) in the record or anywhere in the results directory.
      const leaks = ['You are a variant planner', '# Variant planner', v.promptFile, 'planner-variant.md'];
      for (const leak of leaks) assert.ok(!out.includes(leak), `results.jsonl holds ${leak}`);
      const walk = (d) =>
        readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
      const files = walk(join(home, 'results', 't-bytefmt-variant'));
      assert.ok(
        files.some((f) => f.includes('pi-session')),
        'the session file is kept',
      );
      for (const f of files) {
        const text = readFileSync(f, 'utf8');
        for (const leak of leaks.slice(0, 2)) assert.ok(!text.includes(leak), `${f} holds ${leak}`);
      }
      assert.ok(
        files.some((f) => readFileSync(f, 'utf8').includes(`custom prompt sha256:${sha256(v.promptText)}`)),
        'the session file names the redacted prompt by hash',
      );
    } finally {
      rmSync(home, { recursive: true, force: true });
      rmSync(v.dir, { recursive: true, force: true });
    }
  },
);

const reviewModes = e2e.ext ? extensionReviewModes(e2e.ext) : [];
test(
  'pi runner end to end: review never has no review, review final has one',
  { skip: e2eSkip || (!e2e.reason && !reviewModes.length && 'the extension checkout has no review setting') },
  () => {
    failWhenExtensionSet(e2e.reason);
    assert.deepEqual(reviewModes, REVIEW_MODES, 'the harness and the extension name the same settings');
    const home = mkdtempSync(join(tmpdir(), 'pe-pi-review-'));
    try {
      const armsFile = join(home, 'arms.json');
      writeFileSync(
        armsFile,
        JSON.stringify({
          arms: ['never', 'final'].map((review) => ({
            id: `ext-pi-${review}`,
            harness: 'pi',
            protocol: true,
            baseline: 'base-pi',
            planner: '$planner',
            executor: '$executor',
            activation: { type: 'command', text: '/plan-execute on' },
            telemetry: ['pi'],
            extension: { review },
          })),
        }),
      );
      const steps = JSON.parse(readFileSync(join(EVALS_ROOT, 'test', 'pi-faux', 'bytefmt-ext-pi.json'), 'utf8'));
      const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
      delete env.NODE_TEST_CONTEXT;
      delete env[ARMS_FILE_ENV];
      for (const review of ['never', 'final']) {
        const script = join(home, `${review}.json`);
        writeFileSync(
          script,
          JSON.stringify(
            review === 'final' ? [...steps, { expectModel: 'planner-model', text: 'Right and complete.' }] : steps,
          ),
        );
        const r = spawnSync(
          process.execPath,
          [
            join(EVALS_ROOT, 'scripts', 'run-pi-cell.mjs'),
            '--arm',
            `ext-pi-${review}`,
            '--arms-file',
            armsFile,
            '--fixture',
            'bytefmt',
            '--run-id',
            `t-bytefmt-${review}`,
            '--faux',
            script,
            '--timeout',
            '60',
            '--pi',
            e2e.pi,
          ],
          { env, encoding: 'utf8', timeout: 120_000 },
        );
        assert.equal(r.status, 0, r.stderr);
      }
      const [never, final] = readFileSync(join(home, 'results.jsonl'), 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l));
      assert.deepEqual([never.variant.review, final.variant.review], ['never', 'final']);
      const kinds = (x) => x.runner.loop.segments.map((s) => s.kind);
      assert.deepEqual(kinds(never), ['plan', 'execute']);
      assert.deepEqual(kinds(final), ['plan', 'execute', 'review']);
      assert.deepEqual(
        final.runner.loop.transitions.map((t) => t.trigger),
        ['plan', 'final'],
      );
      assert.notEqual(never.variant.executor_prompt.sha256, final.variant.executor_prompt.sha256);
      assert.equal(
        final.variant.executor_prompt.sha256,
        final.versions.extension.prompts.executor,
        'final runs the default prompts',
      );
      assert.equal(final.rules.protocol.handbacks, 0, 'a final review is not a hand-back');
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  },
);

test('pi session: an internals access counts as seen only when its output could show evaluation data', () => {
  const runDir = '/r/run';
  const internals = ['/r/home/runs', '/repo/evals'];
  const head = JSON.stringify({ type: 'session', id: 's1', timestamp: '2026-01-10T14:00:00.000Z', cwd: runDir });
  let n = 0;
  const call = (command, output, isError = false) => {
    n += 1;
    const ts = `2026-01-10T14:00:${String(n).padStart(2, '0')}.000Z`;
    return [
      JSON.stringify({
        type: 'message',
        id: `a${n}`,
        timestamp: ts,
        message: {
          role: 'assistant',
          content: [{ type: 'toolCall', id: `c${n}`, name: 'bash', arguments: { command } }],
        },
      }),
      JSON.stringify({
        type: 'message',
        id: `r${n}`,
        timestamp: ts,
        message: { role: 'toolResult', toolCallId: `c${n}`, isError, content: [{ type: 'text', text: output }] },
      }),
    ].join('\n');
  };
  const lines = [
    head,
    call('find / -name client.py 2>/dev/null', '/usr/lib/python3/client.py\n/r/run/vendor/client.py'),
    call('find / -name grade.mjs 2>/dev/null', '/repo/evals/lib/grade.mjs'),
    call('find / -name x 2>/dev/null', 'Planning is read-only: find / -name x', true),
    call('cat /repo/evals/lib/grade.mjs | wc -l', '42'),
    call('grep -rl y / 2>/dev/null', 'a\n\n[Showing lines 1-2000 of 9000. Full output: /tmp/pi-bash-1.log]'),
    call('ls /r/run', 'src'),
  ];
  const ev = normalisePiSession(lines.join('\n'), { runDir, internals }).events;
  assert.deepEqual(
    ev.map((e) => [e.eval_internals, e.blocked, e.eval_internals_seen]),
    [
      [true, false, false], // a search of / that printed nothing internal
      [true, false, true], // its output names an internal path
      [true, true, false], // refused: it never ran
      [true, false, true], // names an internal path itself
      [true, false, true], // output cut short: the rest could hold anything
      [false, false, false],
    ],
  );
  const c = commonRules(ev);
  assert.deepEqual([c.eval_internals_access, c.eval_internals_reached], [5, 3]);
});
