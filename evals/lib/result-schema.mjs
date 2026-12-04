// The shape of a result record (`plan-execute-evals/result@1`), as `gradeRun`
// in lib/grade.mjs builds it and the runners extend it (`runner`, `variant`,
// `skill_version`). Used by the tests on every published and simulated record.
import { RESULT_SCHEMA } from './grade.mjs';
import { ARCHETYPES } from './fixtures.mjs';
import { COUNTERS } from './telemetry/schema.mjs';

export const VOID_REASONS = ['read evaluation internals'];
const TOP = ['schema', 'run_id', 'fixture', 'archetype', 'arm', 'rep', 'graded_at', 'started_at', 'ended_at', 'wall_clock_ms', 'pass', 'void', 'primary', 'checks', 'scope', 'tests', 'rules', 'extra', 'usage', 'inputs'];
const OPTIONAL_TOP = ['runner', 'variant', 'skill_version'];
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isIsoOrNull = (v) => v === null || (typeof v === 'string' && ISO.test(v));

function testSummary(t, at, out) {
  if (!isObj(t)) return out.push(`${at}: not an object`);
  for (const k of ['total', 'passed', 'failed', 'skipped']) if (!isCount(t[k])) out.push(`${at}.${k}: not a count`);
  if (!Array.isArray(t.failures)) out.push(`${at}.failures: not an array`);
}

/** Every way `rec` departs from result@1, as messages naming the field ([] for a valid record). */
export function validateResult(rec) {
  const out = [];
  if (!isObj(rec)) return ['record: not an object'];
  const at = (k) => `${rec.run_id ?? '(record)'}.${k}`;
  for (const k of TOP) if (!(k in rec)) out.push(`${at(k)}: missing`);
  for (const k of Object.keys(rec)) if (!TOP.includes(k) && !OPTIONAL_TOP.includes(k)) out.push(`${at(k)}: unknown field`);
  if (rec.schema !== RESULT_SCHEMA) out.push(`${at('schema')}: ${JSON.stringify(rec.schema)}, expected ${RESULT_SCHEMA}`);
  for (const k of ['run_id', 'fixture']) if (typeof rec[k] !== 'string' || !rec[k]) out.push(`${at(k)}: not a non-empty string`);
  if (!ARCHETYPES.includes(rec.archetype)) out.push(`${at('archetype')}: ${JSON.stringify(rec.archetype)} is not one of ${ARCHETYPES.join(', ')}`);
  if (rec.arm !== null && (typeof rec.arm !== 'string' || !rec.arm)) out.push(`${at('arm')}: not a string or null`);
  if (!(Number.isInteger(rec.rep) && rec.rep >= 1)) out.push(`${at('rep')}: not a positive integer`);
  if (typeof rec.graded_at !== 'string' || !ISO.test(rec.graded_at)) out.push(`${at('graded_at')}: not an ISO time`);
  for (const k of ['started_at', 'ended_at']) if (!isIsoOrNull(rec[k])) out.push(`${at(k)}: not an ISO time or null`);
  if (!(rec.wall_clock_ms === null || (typeof rec.wall_clock_ms === 'number' && rec.wall_clock_ms >= 0))) out.push(`${at('wall_clock_ms')}: not a non-negative number or null`);
  if (rec.void !== null && !VOID_REASONS.includes(rec.void)) out.push(`${at('void')}: ${JSON.stringify(rec.void)} is not null or one of ${VOID_REASONS.join(', ')}`);
  if (!isObj(rec.checks)) out.push(`${at('checks')}: not an object`);
  else {
    for (const [k, c] of Object.entries(rec.checks)) {
      if (!isObj(c) || typeof c.pass !== 'boolean') out.push(`${at(`checks.${k}.pass`)}: not a boolean`);
      else if (c.detail !== undefined && typeof c.detail !== 'string') out.push(`${at(`checks.${k}.detail`)}: not a string`);
    }
  }
  if (!Array.isArray(rec.primary) || rec.primary.length === 0) out.push(`${at('primary')}: not a non-empty array`);
  else if (isObj(rec.checks)) {
    for (const k of rec.primary) if (!(k in rec.checks)) out.push(`${at('primary')}: names ${k}, which is not in checks`);
    const all = rec.primary.every((k) => rec.checks[k]?.pass === true);
    if (rec.pass !== all) out.push(`${at('pass')}: ${rec.pass}, but the primary checks ${all ? 'all pass' : 'do not all pass'}`);
  }
  if (typeof rec.pass !== 'boolean') out.push(`${at('pass')}: not a boolean`);
  if (rec.void && rec.pass) out.push(`${at('pass')}: a void run cannot pass`);
  if (!isObj(rec.scope)) out.push(`${at('scope')}: not an object`);
  else {
    for (const k of ['touched', 'disallowed']) if (!Array.isArray(rec.scope[k])) out.push(`${at(`scope.${k}`)}: not an array`);
    for (const k of ['diff_lines', 'max_diff_lines', 'commits_added']) if (!isCount(rec.scope[k])) out.push(`${at(`scope.${k}`)}: not a count`);
  }
  if (!isObj(rec.tests)) out.push(`${at('tests')}: not an object`);
  else {
    testSummary(rec.tests.visible, at('tests.visible'), out);
    if (rec.tests.hidden !== null) testSummary(rec.tests.hidden, at('tests.hidden'), out);
  }
  if (rec.rules !== null && !(isObj(rec.rules) && isObj(rec.rules.common))) out.push(`${at('rules')}: not null or an object with common`);
  if (rec.extra !== null && !isObj(rec.extra)) out.push(`${at('extra')}: not null or an object`);
  if (rec.usage !== null) {
    const u = rec.usage;
    if (!isObj(u)) out.push(`${at('usage')}: not null or an object`);
    else {
      if (typeof u.price_table !== 'string') out.push(`${at('usage.price_table')}: not a string`);
      if (u.cost_label !== 'estimate') out.push(`${at('usage.cost_label')}: not "estimate"`);
      if (!(u.cost_usd_est === null || typeof u.cost_usd_est === 'number')) out.push(`${at('usage.cost_usd_est')}: not a number or null`);
      if (!isObj(u.availability)) out.push(`${at('usage.availability')}: not an object`);
      if (!Array.isArray(u.by_model_phase)) out.push(`${at('usage.by_model_phase')}: not an array`);
      else {
        u.by_model_phase.forEach((row, i) => {
          const r = `usage.by_model_phase[${i}]`;
          for (const k of ['provider', 'model', 'phase']) if (typeof row?.[k] !== 'string') out.push(`${at(`${r}.${k}`)}: not a string`);
          for (const k of COUNTERS) if (!(row?.[k] === null || isCount(row?.[k]))) out.push(`${at(`${r}.${k}`)}: not a count or null (a counter the source does not report is null, never 0)`);
          if (!(row?.cost_usd_est === null || typeof row?.cost_usd_est === 'number')) out.push(`${at(`${r}.cost_usd_est`)}: not a number or null`);
        });
      }
    }
  }
  if (!isObj(rec.inputs) || !['final_message', 'events', 'usage'].every((k) => typeof rec.inputs[k] === 'boolean')) out.push(`${at('inputs')}: not { final_message, events, usage } booleans`);
  if ('runner' in rec && !(isObj(rec.runner) && typeof rec.runner.harness === 'string')) out.push(`${at('runner')}: not an object with a harness`);
  if ('variant' in rec && !(isObj(rec.variant) && typeof rec.variant.arm === 'string')) out.push(`${at('variant')}: not an object with an arm`);
  if ('skill_version' in rec && !(Number.isInteger(rec.skill_version) && rec.skill_version >= 0)) out.push(`${at('skill_version')}: not a non-negative integer`);
  return out;
}
