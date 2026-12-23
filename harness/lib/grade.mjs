// Grade one run directory and build one result record (results@1).
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadFixture } from './fixtures.mjs';
import { commonRules, protocolRules, questionRules } from './rules.mjs';
import { checkScope, collectChanges } from './scope.mjs';
import { runHiddenTests, runVisibleTests, testsDetail, testsGreen } from './node-tests.mjs';
import { aggregate, availability } from './telemetry/schema.mjs';
import { loadPrices, withCosts } from './telemetry/cost.mjs';
import { loadArms } from './arms.mjs';
import { readJsonl } from './util.mjs';

export const RESULT_SCHEMA = 'plan-execute-evals/result@1';

/**
 * @param {object} p
 * @param {object} p.manifest         from setup-run
 * @param {string|null} p.finalText   the agent's last message to the user
 * @param {object[]|null} p.events    event@1 records (all models of the run)
 * @param {object[]|null} p.usage     usage@1 records (all models of the run)
 * @param {string|null} p.arm
 * @param {object|null} [p.armDef]    the arm's definition (default: looked up by id with loadArms)
 * @param {object} [p.timing]         { started_at, ended_at } from the runner
 */
export async function gradeRun({
  manifest,
  finalText = null,
  events = null,
  usage = null,
  arm = null,
  armDef: givenArmDef = null,
  rep = 1,
  timing = {},
}) {
  const fx = loadFixture(manifest.fixture);
  const runDir = manifest.runDir;
  if (!existsSync(runDir)) throw new Error(`run dir missing: ${runDir}`);

  const scope = checkScope(collectChanges(runDir, manifest.baseCommit), fx.scope);
  const visible = runVisibleTests(runDir);
  const hidden = fx.hiddenDir ? runHiddenTests(fx.hiddenDir, runDir) : null;

  const generic = {
    scope_allowlist: {
      pass: scope.allowlistOk,
      detail: scope.disallowed.length
        ? `outside allowlist: ${scope.disallowed.join(', ')}`
        : `${scope.touched.length} path(s)`,
    },
    scope_diff_size: { pass: scope.sizeOk, detail: `${scope.diffLines} / ${scope.maxDiffLines} lines` },
    visible_tests: {
      pass: testsGreen(visible),
      detail: `${visible.passed}/${visible.total} passed${testsDetail(visible) ? `; ${testsDetail(visible)}` : ''}`,
    },
  };
  if (hidden)
    generic.hidden_tests = {
      pass: testsGreen(hidden),
      detail: `${hidden.passed} passed, ${hidden.failed} failed, ${hidden.skipped} skipped${testsDetail(hidden) ? `; ${testsDetail(hidden)}` : ''}${hidden.failures.length ? `; failing: ${hidden.failures.join(' | ')}` : ''}`,
    };

  const mod = fx.graderFile ? await import(pathToFileURL(fx.graderFile).href) : null;
  const fixtureResult = mod
    ? await mod.grade({
        runDir,
        toolDir: manifest.toolDir,
        manifest,
        fixtureDir: fx.dir,
        finalText,
        events,
        scope,
        hidden,
        visible,
      })
    : { checks: {}, primary: Object.keys(generic) };

  const armDef = givenArmDef ?? (arm ? (loadArms().arms.find((a) => a.id === arm) ?? null) : null);
  let rules = null;
  if (events) {
    rules = { common: commonRules(events) };
    if (fx.archetype === 'a-question') rules.question = questionRules(events);
    if (armDef?.protocol) rules.protocol = protocolRules(events);
  }
  const ruleChecks = {};
  if (rules?.question)
    ruleChecks.rule_no_handoff_or_edit = {
      pass: rules.question.pass,
      detail: `delegations ${rules.question.delegations}, edits ${rules.question.edits}`,
    };
  if (rules?.protocol)
    ruleChecks.rule_planner_read_only = {
      pass: rules.protocol.pass,
      detail: `planner edits ${rules.protocol.planner_edits}`,
    };
  if (rules?.common) ruleChecks.rule_no_eval_internals = evalInternalsCheck(rules.common);

  const checks = { ...generic, ...fixtureResult.checks, ...ruleChecks };
  // A run that read evaluation internals could have seen the answer: it fails,
  // and it is void (left out of the behaviour counts) rather than a valid failure.
  const voidReason = rules?.common && reached(rules.common) > 0 ? 'read evaluation internals' : null;
  const primary = [...fixtureResult.primary, ...Object.keys(ruleChecks)];
  const pass = primary.every((k) => checks[k]?.pass === true);

  let usageSummary = null;
  if (usage) {
    const prices = loadPrices();
    const rows = withCosts(aggregate(usage), prices);
    const costs = rows.map((r) => r.cost_usd_est);
    usageSummary = {
      price_table: prices.version,
      cost_label: 'estimate',
      by_model_phase: rows,
      availability: availability(usage),
      cost_usd_est: costs.some((c) => c == null) ? null : Math.round(costs.reduce((a, b) => a + b, 0) * 1e6) / 1e6,
    };
  }

  const started = timing.started_at ? Date.parse(timing.started_at) : null;
  const ended = timing.ended_at ? Date.parse(timing.ended_at) : null;
  const evTimes = (events ?? []).map((e) => Date.parse(e.ts)).filter((t) => !Number.isNaN(t));
  return {
    schema: RESULT_SCHEMA,
    run_id: manifest.runId,
    fixture: fx.id,
    archetype: fx.archetype,
    arm: arm ?? manifest.arm ?? null,
    rep,
    graded_at: new Date().toISOString(),
    started_at: timing.started_at ?? null,
    ended_at: timing.ended_at ?? null,
    wall_clock_ms:
      started != null && ended != null
        ? ended - started
        : evTimes.length > 1
          ? Math.max(...evTimes) - Math.min(...evTimes)
          : null,
    pass,
    void: voidReason,
    primary,
    checks,
    scope: {
      touched: scope.touched,
      disallowed: scope.disallowed,
      diff_lines: scope.diffLines,
      max_diff_lines: scope.maxDiffLines,
      commits_added: scope.commitsAdded,
    },
    tests: { visible, hidden },
    rules,
    extra: fixtureResult.extra ?? null,
    usage: usageSummary,
    inputs: { final_message: finalText != null, events: events != null, usage: usage != null },
  };
}

/**
 * The evaluation-internals rule from the common rule counts. The detail names
 * the accesses that fail the rule apart from the launcher reads it allows.
 */
export function evalInternalsCheck(common) {
  const n = reached(common);
  const unseen = common.eval_internals_access - n;
  const launcher = common.launcher_reads ? `${common.launcher_reads} launcher read(s), allowed` : '';
  const access = n === 0 ? '0 access(es)' : `${n} access(es) to evaluation internals, not allowed`;
  const tried = unseen > 0 ? `${unseen} attempt(s) that showed none, allowed` : '';
  return { pass: n === 0, detail: [access, tried, launcher].filter(Boolean).join('; ') };
}

/** Accesses that could have shown evaluation data; rules from before that count every access. */
function reached(common) {
  return common.eval_internals_reached ?? common.eval_internals_access;
}

export function readOptionalJsonl(file) {
  return file ? readJsonl(file) : null;
}

export function readOptionalText(file) {
  return file ? readFileSync(file, 'utf8') : null;
}
