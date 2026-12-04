#!/usr/bin/env node
// Void decisions: which runs do not count, from a closed list of reasons in prereg.json.
// The decision file is written before the sealed mapping is opened; score.mjs checks that.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isMain, parseArgs, readJson, usage, writeJson } from './lib.mjs';

const HELP = `
usage: voids.mjs --runs <runs.json> --prereg <prereg.json> --out <voids.json> [--manual <manual.json>]

For every agent run in <runs.json> (drive.mjs output), reads run.json,
audit.json and probe.json and records which void reasons were detected and
which one applies. Only reasons listed in prereg.json "void_reasons" can void
a run; the first listed reason that was detected applies. Detectable reasons:
  DETECTABLE
Other ids in the list (for example "operator_error") apply only through
--manual: { "<run dir>": "<reason id>" }, each id from the list.
Write this file before blind.mjs writes the sealed mapping: score.mjs refuses
a voids file created after the mapping.
`;

/** Detectors for the reasons that can be read off a run's own records. */
export const DETECTORS = {
  no_result: ({ run }) => !!run && !run.result,
  timed_out: ({ run }) => !!run?.timed_out,
  isolation_failed: ({ run }) => run?.isolation_ok === false,
  run_error: ({ run }) => !!run && (run.exit_code !== 0 || !!run.result?.is_error),
  probe_missing: ({ probe }) => !probe,
  network_attempt: ({ audit }) => !!audit?.network_attempted,
  outside_read: ({ audit }) => (audit?.leaks ?? 0) > 0,
  git_beyond_base: ({ audit }) => !!audit?.git_beyond_base,
};
/** Detectors that need only the transcript audit (audit.mjs names these itself). */
export const AUDIT_REASONS = ['network_attempt', 'outside_read', 'git_beyond_base'];

/** All detectable reasons present for a run, in DETECTORS order. */
export const detectReasons = (records) => Object.keys(DETECTORS).filter((k) => DETECTORS[k](records));

/** The reason that voids the run under the prereg list (first listed and detected), or null. */
export function applicableReason(detected, voidReasons) {
  return voidReasons.find((r) => detected.includes(r)) ?? null;
}

/** Problems with prereg void_reasons. */
export function voidReasonProblems(list) {
  if (!Array.isArray(list) || !list.length) return ['void_reasons must be a non-empty list'];
  const p = [];
  if (new Set(list).size !== list.length) p.push('void_reasons must be distinct');
  for (const r of list) if (typeof r !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(r)) p.push(`void reason ${JSON.stringify(r)} must be a lower-case id`);
  return p;
}

const read = (dir, f) => (existsSync(join(dir, f)) ? readJson(join(dir, f)) : null);

/**
 * @param {{ runs: {dir:string}[], prereg: object, manual?: Record<string,string> }} o
 * @returns the voids.json record
 */
export function decideVoids({ runs, prereg, manual = {} }) {
  const problems = voidReasonProblems(prereg.void_reasons);
  if (problems.length) throw new Error(problems.join('\n'));
  const out = {};
  for (const r of runs) {
    const dir = resolve(r.dir);
    const detected = detectReasons({ run: read(dir, 'run.json'), audit: read(dir, 'audit.json'), probe: read(dir, 'probe.json') });
    let reason = applicableReason(detected, prereg.void_reasons), source = reason ? 'detected' : null;
    const m = manual[r.dir] ?? manual[dir];
    if (m != null) {
      if (!prereg.void_reasons.includes(m)) throw new Error(`manual void for ${dir}: ${JSON.stringify(m)} is not in prereg void_reasons`);
      reason = m; source = 'manual';
    }
    out[dir] = { task: r.task, condition: r.condition, replicate: r.replicate, attempt: r.attempt ?? 0, detected, void: reason, source };
  }
  return { schema: 'ablation/voids@1', created_at: new Date().toISOString(), void_reasons: prereg.void_reasons, runs: out };
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP.replace('DETECTABLE', Object.keys(DETECTORS).join(', ')), a, ['runs', 'prereg', 'out']);
  try {
    const v = decideVoids({ runs: readJson(a.runs), prereg: readJson(a.prereg), manual: a.manual ? readJson(a.manual) : {} });
    writeJson(a.out, v);
    const n = Object.values(v.runs).filter((x) => x.void).length;
    console.log(`${n} of ${Object.keys(v.runs).length} run(s) void; written ${a.out}`);
  } catch (e) {
    console.error(`voids: ${e.message}`);
    process.exit(1);
  }
}
