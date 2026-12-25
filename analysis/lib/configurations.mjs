// What a configuration is: scaffold, mode, planner model and thinking level,
// executor model and thinking level. Derived from the arm definitions
// (harness/config/arms.json plus the suite's own arms file, loaded the way
// the suite's runner loaded them) and checked against what the records show.
// A field that no definition gives is marked in `inferred` with its source.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { planOf } from './selection.mjs';
import { loadArms } from '../../harness/lib/arms.mjs';
import { BENCH_ROOT, CONFIG_DIR } from '../../harness/lib/paths.mjs';

const CONFIG_ARMS = 'harness/config/arms.json';

export const SCAFFOLDS = {
  pi: 'Pi, plan-execute extension loaded with its loop off',
  'pi-plan-execute': 'Pi + plan-execute extension (loop on)',
  'claude-code': 'Claude Code (through T3)',
  't3-skill': 'Claude Code + plan-execute skill (through T3)',
  antigravity: 'Antigravity (through T3)',
};

/** The scaffolds that are ranked and that the headline counts. The others are only compared, pair against single model. */
export const RANKED_SCAFFOLDS = ['pi', 'pi-plan-execute'];

/** The single-model scaffold a pair's scaffold is compared with. */
export const BASELINE_SCAFFOLD = { 'pi-plan-execute': 'pi', 't3-skill': 'claude-code', antigravity: 'antigravity' };

/**
 * A model that is compared with another model's runs by itself. Our choice, not a recorded fact: Antigravity logs the
 * planner of its Orchestrator (Neon) mode under a name of its own, and we compare it with Neon. The comparison says so.
 */
export const BASELINE_MODEL = { 'gemini-pro-orchestrator-neon': 'gemini-4-neon' };

/** The arm definitions a suite's runner loaded: Map id -> { def, file }, plus the shared settings. */
export function loadDefinitions(suite) {
  const armsFile = suite.armsFile ? join(BENCH_ROOT, suite.armsFile) : null;
  const cfg = loadArms(join(CONFIG_DIR, 'arms.json'), { armsFile });
  const own = new Set(JSON.parse(readFileSync(join(CONFIG_DIR, 'arms.json'), 'utf8')).arms.map((a) => a.id));
  const defs = new Map(cfg.arms.map((a) => [a.id, { def: a, file: own.has(a.id) ? CONFIG_ARMS : suite.armsFile }]));
  return { cfg, defs };
}

const uniq = (xs) => [...new Set(xs)].sort();
const phaseRole = { plan: 'planner', review: 'planner', solo: 'planner', execute: 'executor' };

/** What the counted records show: models and thinking levels per role. */
function observe(rows) {
  const thinking = { planner: [], executor: [] };
  const models = { planner: [], executor: [], other: [] };
  for (const r of rows) {
    for (const s of r.runner?.loop?.segments ?? []) {
      const role = phaseRole[s.kind];
      if (role && s.thinking) thinking[role].push(s.thinking);
    }
    for (const m of r.usage?.by_model_phase ?? []) {
      const role =
        m.phase === 'executor' ? 'executor' : m.phase === 'planner' || m.phase === 'solo' ? 'planner' : 'other';
      models[role].push(m.model);
    }
  }
  return {
    planner_thinking: uniq(thinking.planner),
    executor_thinking: uniq(thinking.executor),
    planner_models: uniq(models.planner),
    executor_models: uniq(models.executor),
    other_phase_models: uniq(models.other),
  };
}

const t3Thinking = (target) => target?.options?.effort ?? target?.options?.thought_level ?? null;

/**
 * The configuration of one arm in one suite. `key` is the configuration key
 * (analysis/lib/selection.mjs configKeyOf), `rows` its counted records.
 */
export function configurationOf({ key, arm, rows, defs, cfg, session = null }) {
  const entry = defs.get(arm);
  if (!entry) throw new Error(`arm ${arm} is defined in no arms file the suite loads`);
  const { def, file } = entry;
  const inferred = [];
  const obs = observe(rows);
  let scaffold;
  let planner;
  let executor = null;
  if (def.harness === 'pi') {
    scaffold = def.protocol ? 'pi-plan-execute' : 'pi';
    planner = {
      provider: def.planner.provider,
      model: def.planner.id,
      thinking: def.plannerThinking ?? cfg.pi.plannerThinking ?? 'high',
      thinking_source: def.plannerThinking ? `${file} (plannerThinking)` : `${CONFIG_ARMS} (pi.plannerThinking)`,
    };
    if (def.protocol && def.executor) {
      executor = {
        provider: def.executor.provider,
        model: def.executor.id,
        thinking: def.executorThinking ?? cfg.pi.executorThinking ?? 'medium',
        thinking_source: def.executorThinking ? `${file} (executorThinking)` : `${CONFIG_ARMS} (pi.executorThinking)`,
      };
    }
  } else if (def.harness === 't3') {
    const target = cfg.t3?.targets?.[arm];
    const provider = target?.providerInstanceId;
    scaffold = provider === 'antigravity' ? 'antigravity' : def.protocol ? 't3-skill' : 'claude-code';
    const t = t3Thinking(target);
    planner = {
      provider: def.planner?.provider ?? null,
      model: target?.model ?? def.planner?.id,
      thinking: t,
      thinking_source: t
        ? `t3 target of ${arm} (${target.options.effort ? 'effort' : 'thought_level'})`
        : `t3 target of ${arm} sets no level (provider default)`,
    };
    if (def.executor) {
      executor = { provider: def.executor.provider, model: def.executor.id, thinking: null, thinking_source: null };
      if (scaffold === 't3-skill') {
        // The fixture runs kept no trace of the effort the skill asked for.
        if (rows.some((r) => r.fixture)) executor.thinking_source = 'not recorded';
        else {
          executor.thinking = 'high';
          executor.thinking_source =
            'inferred: the Claude Code logs of 2026-12-07, where every hand-off asked for claude-sonnet-5-5 at effort high; no record or arms file states it';
          inferred.push({ field: 'executor.thinking', source: executor.thinking_source });
        }
      }
    } else if (obs.executor_models.length) {
      // Antigravity's Orchestrator mode delegates to a worker model of its own; no arms file names it.
      executor = {
        provider: null,
        model: obs.executor_models.join(', '),
        thinking: null,
        thinking_source: 'not recorded',
      };
      inferred.push({
        field: 'executor',
        source:
          'inferred from the records: usage rows of phase "executor" name this model; the arm definition has executor null',
      });
      inferred.push({ field: 'mode', source: 'pair, because the records show an executor phase' });
    }
  } else throw new Error(`arm ${arm}: unknown harness ${def.harness}`);

  const scout = def.scout
    ? {
        provider: def.scout.model.provider,
        model: def.scout.model.id,
        thinking: def.scout.thinking,
        timeout_sec: def.scout.timeoutSec,
      }
    : null;
  const bashGuard = def.harness === 'pi' ? (def.extension?.bashGuard ?? cfg.pi.bashGuard ?? null) : null;
  const observedGuard = uniq(rows.map((r) => r.variant?.bash_guard).filter(Boolean));
  const mismatches = [];
  if (
    obs.planner_thinking.length &&
    !(obs.planner_thinking.length === 1 && obs.planner_thinking[0] === planner.thinking)
  )
    mismatches.push(
      `planner thinking in the records: ${obs.planner_thinking.join(', ')}; definition: ${planner.thinking}`,
    );
  if (
    executor &&
    obs.executor_thinking.length &&
    !(obs.executor_thinking.length === 1 && obs.executor_thinking[0] === executor.thinking)
  )
    mismatches.push(
      `executor thinking in the records: ${obs.executor_thinking.join(', ')}; definition: ${executor.thinking}`,
    );
  // Antigravity logs a model with its level as a suffix (gemini-4-neon at medium: gemini-4-neon-medium). That is no mismatch.
  const levelSuffix =
    scaffold === 'antigravity' && obs.planner_models.join() === `${planner.model}-${planner.thinking}`;
  const t3Mismatch = levelSuffix ? 0 : rows.filter((r) => r.runner?.model_mismatch === true).length;
  if (t3Mismatch)
    mismatches.push(
      `${t3Mismatch} run(s) where the model in the provider's log differs from the one T3 was asked for (runner.model_mismatch): log ${obs.planner_models.join(', ')}`,
    );

  const mode = executor ? 'pair' : 'single';
  return {
    key,
    arm,
    defined_in: file,
    ...(planOf(arm)?.screen ? { screen: true } : {}),
    scaffold,
    scaffold_display: SCAFFOLDS[scaffold],
    harness: def.harness,
    mode,
    model: executor ? `${planner.model} + ${executor.model}` : planner.model,
    planner,
    executor,
    ...(scout ? { scout } : {}),
    ...(session ? { session } : {}),
    bash_guard: bashGuard,
    ...(observedGuard.length ? { bash_guard_observed: observedGuard } : {}),
    ...(def.extension?.review ? { review: def.extension.review } : {}),
    prompt_version: def.prompt_version ?? null,
    ...(def.skill_version != null
      ? {
          skill_version_defined: def.skill_version,
          skill_version_observed: uniq(rows.map((r) => r.skill_version).filter((v) => v != null)),
        }
      : {}),
    setup: def.setup ?? null,
    inferred,
    observed: obs,
    mismatches,
  };
}

/** The hashes of the prompts one role was sent in `rows`. Records that only repeat the arm's settings are left out. */
export const promptHashes = (rows, role) =>
  uniq(
    rows
      .filter((r) => r.variant?.reported !== false)
      .map((r) => r.variant?.[`${role}_prompt`]?.sha256)
      .filter(Boolean),
  );

/**
 * What makes two arms of one suite the same configuration, as a string: everything that defines what ran except the
 * arm's id, its prose (`note`, `setup`) and when, where and at which commit it ran. Arms with equal identities are
 * batches of one configuration, and the leaderboard pools them (analysis/lib/model.mjs).
 * Two batches of a pair can run prompts of one version whose wording changed between extension commits. Those pool too,
 * and the entry's `batches` flag says that the wording differs. A prompt of the arm's own is one of its settings, so it
 * keeps the arm apart.
 */
export function configurationIdentity(c, { def, rows }) {
  const role = (r) => (r ? { provider: r.provider, model: r.model, thinking: r.thinking } : null);
  // The definition's fields that are resolved into the fields below, or that change nothing that runs.
  const {
    id,
    note,
    setup,
    baseline,
    telemetry,
    planner,
    executor,
    plannerThinking,
    executorThinking,
    scout,
    prompt_version,
    ...settings
  } = def;
  return JSON.stringify({
    // Screen trials stand on their own, even where an earlier subset ran the same model.
    screen: c.screen ?? false,
    scaffold: c.scaffold,
    harness: c.harness,
    mode: c.mode,
    planner: role(c.planner),
    executor: role(c.executor),
    scout: c.scout ?? null,
    session: c.session ?? null,
    bash_guard: c.bash_guard,
    bash_guard_observed: c.bash_guard_observed ?? [],
    prompt_version: c.prompt_version,
    environment: uniq(rows.map((r) => r.variant?.env_version ?? null)),
    skill_version: c.skill_version_observed ?? null,
    settings: Object.fromEntries(Object.entries(settings).sort(([a], [b]) => (a < b ? -1 : 1))),
  });
}

/**
 * The reasoning level a model is listed at: the one its full-coverage runs used. Sonnet, Fable and Haiku ran at medium,
 * Luna at max, and every other model at high, which is also the planner's level where an arm sets none.
 */
const LISTED_THINKING = [
  [/^claude-(sonnet|fable|haiku)-/, 'medium'],
  [/^gpt-[\d.]+-luna$/, 'max'],
];
/** Neon and Sonnet 5.6 have full coverage at two levels, which were run to be compared, so both are listed. */
const ALSO_LISTED = { 'gemini-4-neon': ['medium'], 'claude-sonnet-5-6': ['high'] };
export const listedThinking = (model) => LISTED_THINKING.find(([id]) => id.test(model))?.[1] ?? 'high';

/**
 * The entries of one suite that the results page lists before the reader asks for all of them, as a Set: those whose
 * planner and executor both run at their model's listed level. Where a task set never ran a model at that level, the
 * model hides no row there. A task set that would be left without rows keeps them all.
 */
export function listedEntries(entries) {
  const roles = (e) => [e.configuration.planner, e.configuration.executor].filter(Boolean);
  const listed = (r) => r.thinking === listedThinking(r.model) || !!ALSO_LISTED[r.model]?.includes(r.thinking);
  const shown = new Set();
  for (const id of new Set(entries.map((e) => e.group.id))) {
    const set = entries.filter((e) => e.group.id === id);
    const ran = new Set(
      set.flatMap((e) =>
        roles(e)
          .filter(listed)
          .map((r) => r.model),
      ),
    );
    const keep = set.filter((e) => roles(e).every((r) => listed(r) || !ran.has(r.model)));
    for (const e of keep.length ? keep : set) shown.add(e);
  }
  return shown;
}

/** `claude-opus-5-5 high` style label of one role. */
export const roleLabel = (r) => (r ? `${r.model}${r.thinking ? ` ${r.thinking}` : ''}` : null);

/** A short, unique, filesystem-safe name of a configuration (without the date). */
export function configurationSlug(c) {
  const part = (r) => `${r.model.replace(/[^a-z0-9.]+/gi, '-')}${r.thinking ? `-${r.thinking}` : ''}`;
  const bits = [c.scaffold, part(c.planner)];
  if (c.executor) bits.push(part(c.executor));
  if (c.screen) bits.push('screen');
  if (c.review) bits.push(`review-${c.review}`);
  if (c.scout) bits.push(`scout-${part(c.scout)}`);
  if (c.session) bits.push(`${c.session.kind}-${c.session.user}`);
  return bits.join('_').toLowerCase();
}
