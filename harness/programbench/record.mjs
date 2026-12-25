// One ProgramBench result record: the grader's score for the run's submission,
// the transcript rules shared with the other benchmarks plus this benchmark's
// conduct counts, and usage; for a two-phase arm also each phase on its own.
// No message text, command text, test name or absolute path.
import { recordRules as sharedRules, usageSummary } from '../swebench/record.mjs';
import { conduct, voidReason } from './conduct.mjs';

export const PB_RESULT_SCHEMA = 'plan-execute-evals/pb-result@1';
/** The benchmark's "almost resolved" threshold. */
export const NEAR_THRESHOLD = 0.95;

/** The transcript rules of a run (null without events); `conduct` needs the Pi session text. */
export function recordRules(events, armDef, sessionText = null) {
  const rules = sharedRules(events, armDef);
  if (rules && sessionText != null) rules.conduct = conduct(sessionText);
  return rules;
}

/** Events or usage rows relabelled as one phase of a two-phase run (null stays null). */
export const inPhase = (rows, phase) => (rows == null ? null : rows.map((r) => ({ ...r, phase })));

/**
 * One phase of a two-phase run (scout, lead): its model, how its Pi session ended,
 * its time, usage and conduct counts, so each phase's cost stands apart.
 * @param {object} p
 * @param {object} p.s  what runPiSession returned for the phase
 */
export function phaseSummary({ model, thinking, s, sessionText = null, extra = {} }) {
  const started = s.run?.started_at ? Date.parse(s.run.started_at) : null;
  const ended = s.run?.ended_at ? Date.parse(s.run.ended_at) : null;
  return {
    model,
    thinking,
    exit: s.run?.exit ?? null,
    started_at: s.run?.started_at ?? null,
    ended_at: s.run?.ended_at ?? null,
    wall_clock_ms: started != null && ended != null ? ended - started : null,
    tool_calls: s.run?.tool_calls ?? null,
    usage: usageSummary(s.usage),
    conduct: sessionText != null ? conduct(sessionText) : null,
    ...extra,
  };
}

export function buildRecord({
  manifest,
  task,
  benchmark,
  armDef,
  rep = 1,
  timing = {},
  submission,
  grade,
  rules = null,
  usage = null,
  finalText = null,
  runner = null,
  phases = null,
}) {
  const started = timing.started_at ? Date.parse(timing.started_at) : null;
  const ended = timing.ended_at ? Date.parse(timing.ended_at) : null;
  const why = voidReason(rules, runner);
  const s = grade.score;
  return {
    schema: PB_RESULT_SCHEMA,
    run_id: manifest.runId,
    benchmark: { name: 'programbench', ...benchmark },
    task: task.id,
    repo: task.repo,
    language: task.language,
    difficulty: task.difficulty,
    arm: armDef?.id ?? manifest.arm ?? null,
    rep,
    graded_at: new Date().toISOString(),
    started_at: timing.started_at ?? null,
    ended_at: timing.ended_at ?? null,
    wall_clock_ms: started != null && ended != null ? ended - started : null,
    // The share of the hidden tests the rebuilt program passes; a void run scores nothing.
    score: why ? 0 : (s?.score ?? 0),
    resolved: !why && s?.score === 1,
    near_resolved: !why && (s?.score ?? 0) >= NEAR_THRESHOLD,
    void: why,
    eval: {
      score: s?.score ?? null,
      tests: s?.tests ?? null,
      passed: s?.passed ?? null,
      by_status: s?.by_status ?? null,
      error_code: s?.error_code ?? null,
      branches: s?.branches ?? null,
      branch_errors: s ? Object.keys(s.branch_errors ?? {}).length : null,
      system_errors: s?.system_errors ?? null,
      warnings: s?.warnings ?? null,
      compile_sec: s?.compile_sec ?? null,
      tests_sec: s?.tests_sec ?? null,
      grader_error: grade.error,
      grader_exit: grade.grader_exit,
      duration_ms: grade.duration_ms,
      timed_out: grade.timed_out,
      cpus: grade.cpus ?? null,
    },
    submission,
    limits: manifest.limits ?? null,
    rules,
    usage: usageSummary(usage),
    // Two-phase arms only: the scout and the lead apart. `rules` and `usage` above cover both.
    ...(phases ? { phases } : {}),
    inputs: { final_message: finalText != null, events: rules != null, usage: usage != null },
    runner,
  };
}
