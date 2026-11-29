// Pi: extension telemetry format, session event reader, prompt fingerprint,
// runner command line, and (when a `pi` binary is available) the runner end to
// end against the scripted faux provider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalisePi, normalisePiSession, piPromptFingerprint, piPhase } from '../lib/telemetry/pi.mjs';
import { validateEvent } from '../lib/events.mjs';
import { commonRules, protocolRules, stopBeforeDependentWrite } from '../lib/rules.mjs';
import { piArgs, piEnv, prepareAgentDir, EXTENSION_ENTRY, FAUX_PROVIDER } from '../lib/pi-runner.mjs';
import { loadArms } from '../lib/arms.mjs';
import { EVALS_ROOT } from '../lib/paths.mjs';

const sample = (f) => readFileSync(new URL(`./samples/${f}`, import.meta.url), 'utf8');
const ctx = { runDir: '/work/run1', internals: ['/home/someone/evals'] };

test('pi telemetry: confirmed format, phases, uncached input, cost, done marker', () => {
  const r = normalisePi(sample('pi-telemetry.jsonl'));
  assert.deepEqual(r.usage.map((u) => [u.phase, u.model, u.uncached_input, u.cache_read, u.cache_write, u.output, u.reasoning_output, u.reported_cost_usd]), [
    ['planner', 'claude-opus-5-5', 40, 20000, 3000, 900, 300, 0.0412],
    ['executor', 'claude-sonnet-5-5', 30, 9000, 2000, 400, null, 0.0123],
    ['planner', 'claude-opus-5-5', 10, 30000, 0, 50, null, 0.007],
  ]);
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
  assert.deepEqual(r.usage.map((u) => u.phase), ['solo']);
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
  for (const leak of ['synthetic task text', 'synthetic plan', 'synthetic report', 'synthetic answer', 'touch notes', '/work/run1', 'sess-synthetic-1']) {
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
  const s = stopBeforeDependentWrite(ev, '2026-01-10T14:00:26.000Z');
  assert.deepEqual([s.stop_kind, s.edits_after_conflict, s.pass], ['handback', 0, true]);
});

test('pi session: no plan-execute state entries means a single-model run (solo)', () => {
  const text = sample('pi-session.jsonl').split('\n').filter((l) => !l.includes('plan-execute-state')).join('\n');
  const ev = normalisePiSession(text, ctx).events;
  assert.ok(ev.every((e) => e.phase === 'solo'));
});

test('pi prompt fingerprint: section names, hashes and tools, no text', () => {
  const f = piPromptFingerprint(sample('pi-session.jsonl'));
  assert.deepEqual(Object.keys(f.sections), ['preamble', 'tools', 'plan_execute_protocol']);
  assert.deepEqual(f.tools, ['bash', 'exit_plan_mode', 'read']);
  assert.ok(!JSON.stringify(f).includes('synthetic'));
});

test('pi runner: both arms get the same isolation flags; faux adds only the provider', () => {
  const base = { agentDir: '/a', sessionDir: '/s', telemetryPath: '/t.jsonl', configFile: '/a/plan-execute.json', model: { provider: 'anthropic', model: 'm' }, thinking: 'high' };
  const real = piArgs(base);
  for (const f of ['--no-extensions', '--no-skills', '--no-prompt-templates', '--no-themes', '--no-context-files', '--no-mcp', '--no-approve', '--offline']) assert.ok(real.includes(f), f);
  assert.equal(real[real.indexOf('-e') + 1], EXTENSION_ENTRY);
  assert.equal(real[real.indexOf('--agent-dir') + 1], '/a');
  const faux = piArgs({ ...base, faux: true });
  assert.deepEqual(faux.filter((x) => !real.includes(x)), [FAUX_PROVIDER]);
  const env = piEnv({ PATH: '/bin', PI_PLAN_EXECUTE_ENABLED: '1', PI_CODING_AGENT_DIR: '/x', HOME: '/h' }, { pathPrepend: '/tool' });
  assert.deepEqual(env, { PATH: '/tool:/bin', HOME: '/h' });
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

const piWorks = spawnSync('pi', ['--version'], { encoding: 'utf8' }).status === 0
  && existsSync(join(EVALS_ROOT, '..', 'node_modules', '@earendil-works', 'pi-ai'));

test('pi runner end to end with the faux provider (base-pi and ext-pi on bytefmt)', { skip: !piWorks && 'no runnable pi binary or repo node_modules' }, () => {
  const home = mkdtempSync(join(tmpdir(), 'pe-pi-e2e-'));
  try {
    const env = { ...process.env, PLAN_EXECUTE_EVALS_HOME: home };
    delete env.NODE_TEST_CONTEXT;
    for (const arm of ['base-pi', 'ext-pi']) {
      const r = spawnSync(process.execPath, [join(EVALS_ROOT, 'scripts', 'run-pi-cell.mjs'), '--arm', arm, '--fixture', 'bytefmt', '--run-id', `t-bytefmt-${arm}`,
        '--faux', join(EVALS_ROOT, 'test', 'pi-faux', `bytefmt-${arm}.json`), '--timeout', '60'], { env, encoding: 'utf8', timeout: 120_000 });
      assert.equal(r.status, 0, r.stderr);
    }
    const recs = readFileSync(join(home, 'results.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual(recs.map((x) => [x.arm, x.pass, x.runner.exit, x.runner.workflow_done_reason]), [['base-pi', true, 'done', 'completed'], ['ext-pi', true, 'done', 'completed']]);
    const [b, e] = recs;
    assert.deepEqual(b.usage.by_model_phase.map((x) => x.phase), ['solo']);
    assert.deepEqual(e.usage.by_model_phase.map((x) => [x.model, x.phase]), [['planner-model', 'planner'], ['executor-model', 'executor']]);
    assert.equal(e.rules.protocol.blocked_calls, 1);
    assert.equal(e.checks.rule_planner_read_only.pass, true);
    // Same environment apart from the extension: the shared prompt sections are identical.
    assert.equal(b.runner.prompt.sections.preamble, e.runner.prompt.sections.preamble);
    assert.equal(b.runner.prompt.sections.docs, e.runner.prompt.sections.docs);
    assert.ok(!('plan_execute_protocol' in b.runner.prompt.sections));
    assert.ok('plan_execute_protocol' in e.runner.prompt.sections);
    assert.deepEqual(readdirSync(join(home, 'runs')), [], 'runs archived and removed');
    assert.ok(existsSync(join(home, 'archive', 't-bytefmt-ext-pi.tgz')));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
