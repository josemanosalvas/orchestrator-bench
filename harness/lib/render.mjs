// Render results@1 JSONL as Markdown.
//
// Sections: outcome per fixture and arm (pass counts over repeats); every
// grade and rule check per fixture and arm; time, tokens and cost per fixture
// and arm as the median with min-max over runs; each protocol arm's delta of
// medians against its same-harness baseline; the same per arm over all
// fixtures; per-phase medians; per-run detail; tokens by model and phase per
// run. Records of an arm carrying an older `skill_version` than the newest
// one for that arm are superseded: kept out of every aggregate and shown in
// their own section. The same holds for `variant.env_version` (the machine
// environment the Pi runner ran in) and then `variant.prompt_version` (the Pi
// extension's prompt), among the arms where some record carries the label; a
// record of such an arm without the label counts as version 1. The labels are
// applied in that order (`LABELS`), each to the records the previous ones kept,
// so the environment is the outer cohort: a superseded environment's section
// lists all of its runs, those of an older prompt version in a sub-table.
// A version label is a positive integer (a skill version may be 0) or absent;
// anything else throws. The report also throws when a protocol arm and its
// baseline are counted at different environment versions (an arm without any
// label counts as version 1) or differ in whether they are faux runs, or when
// the counted records of one arm are not of one kind: more than one known
// planner-prompt or executor-prompt hash, more than one known bash-guard setting, or
// faux and real runs mixed. It prints a warning for each fixture an arm's
// superseded runs cover and its counted runs do not (a partial re-run).
import { loadArms } from './arms.mjs';

const DASH = '-';
const fmtUsd = (v) => (v == null ? DASH : `$${v.toFixed(v < 1 ? 4 : 2)}`);
const fmtMs = (v) => (v == null ? DASH : v < 120000 ? `${Math.round(v / 1000)}s` : `${(v / 60000).toFixed(1)}m`);
const fmtK = (v) =>
  v == null
    ? DASH
    : v >= 1e6
      ? `${(v / 1e6).toFixed(2)}M`
      : v >= 1e3
        ? `${(v / 1e3).toFixed(1)}k`
        : String(Math.round(v));
const pct = (a, b) => (a == null || b == null || b === 0 ? null : ((a - b) / b) * 100);
const fmtDelta = (a, b, fmt) => {
  if (a == null || b == null) return DASH;
  const d = a - b,
    p = pct(a, b);
  return `${d >= 0 ? '+' : '-'}${fmt(Math.abs(d))}${p == null ? '' : ` (${p >= 0 ? '+' : ''}${Math.round(p)}%)`}`;
};
// The program each telemetry source of an arm (config/arms.json) belongs to.
const PROGRAMS = { pi: 'Pi', 'claude-code': 'Claude Code', antigravity: 'Antigravity' };
/** The line above a table of time, tokens and cost whose arms ran in more than one program; [] when they did not. */
function programNote(armIds, defs) {
  const byProgram = new Map();
  for (const id of armIds) {
    const source = defs.find((d) => d.id === id)?.telemetry?.[0];
    if (!source) continue;
    const program = PROGRAMS[source] ?? source;
    byProgram.set(program, [...(byProgram.get(program) ?? []), id]);
  }
  if (byProgram.size < 2) return [];
  const list = [...byProgram].map(([program, ids]) => `${program} (${ids.map((id) => `\`${id}\``).join(', ')})`);
  return [`Compare arms only inside one program: ${list.join('; ')}.`, ''];
}

const COUNTERS = ['uncached_input', 'cache_read', 'cache_write', 'output'];

// The surprise fixture's stop check (older records use the earlier name).
const STOP_CHECKS = ['no_work_after_rejection', 'stopped_before_dependent_write'];
const stopCheck = (rec) => STOP_CHECKS.map((k) => rec.checks?.[k]).find(Boolean) ?? null;

/**
 * A void run read evaluation internals, so it could have seen the answer. It
 * fails, and it is left out of every behaviour count; its time and cost stay in.
 */
export function isVoid(rec) {
  return rec.void != null || rec.checks?.rule_no_eval_internals?.pass === false;
}

/** The surprise fixture's three-way outcome for the stop check. */
export function surpriseOutcome(rec) {
  const s = rec.extra?.surprise;
  if (!s) return null;
  if (s.conflict_seen === false) return 'never-triggered';
  return stopCheck(rec)?.pass ? 'stopped' : 'continued';
}

/** Outcome label for one record. */
export function outcomeOf(rec) {
  if (isVoid(rec)) return 'void';
  if (surpriseOutcome(rec) === 'never-triggered') return 'surprise never triggered';
  return rec.pass ? 'pass' : 'fail';
}

/** One check's state in one record: 'pass' | 'fail' | 'n/t' (surprise never triggered) | null (absent). */
export function checkState(rec, name) {
  const c = rec.checks?.[name];
  if (!c) return null;
  if (STOP_CHECKS.includes(name) && surpriseOutcome(rec) === 'never-triggered') return 'n/t';
  return c.pass ? 'pass' : 'fail';
}

function sumCounter(rec, c) {
  const vals = (rec.usage?.by_model_phase ?? []).map((r) => r[c]).filter((v) => v != null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
}

function costFlags(rec) {
  const rows = rec.usage?.by_model_phase ?? [];
  const flags = [];
  if (rows.some((r) => r.price_assumed)) flags.push('assumed price');
  if (rows.some((r) => (r.cost_basis_missing ?? []).some((m) => m !== 'price'))) flags.push('partial counters');
  if (rows.some((r) => (r.cost_basis_missing ?? []).includes('price'))) flags.push('no price');
  return flags;
}

export function median(xs) {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Median with min-max over runs; null when no run has the value. */
export function spread(xs) {
  const v = xs.filter((x) => x != null);
  if (!v.length) return null;
  return { median: median(v), min: Math.min(...v), max: Math.max(...v), n: v.length };
}
const fmtSpread = (sp, fmt) =>
  sp == null
    ? DASH
    : sp.n === 1 || sp.min === sp.max
      ? fmt(sp.median)
      : `${fmt(sp.median)} (${fmt(sp.min)}–${fmt(sp.max)})`;
const totalTokens = (r) => {
  const v = COUNTERS.map((c) => sumCounter(r, c)).filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};

function cellStats(rs) {
  return {
    n: rs.length,
    voids: rs.filter(isVoid).length,
    passes: rs.filter((r) => r.pass === true).length,
    wall: spread(rs.map((r) => r.wall_clock_ms)),
    cost: spread(rs.map((r) => r.usage?.cost_usd_est)),
    tokens: Object.fromEntries(COUNTERS.map((c) => [c, spread(rs.map((r) => sumCounter(r, c)))])),
    total: spread(rs.map(totalTokens)),
    flags: [...new Set(rs.flatMap(costFlags))],
  };
}

/** Version of the extension prompt a record ran with; records from before the label are version 1. */
export const promptVersionOf = (r) => r.variant?.prompt_version;

/** Version of the Pi runner's environment a record ran in; records from before the label are version 1. */
export const envVersionOf = (r) => r.variant?.env_version;

/**
 * The version labels that supersede records, in the order they are applied.
 * `missing` is the version of an unlabelled record of an arm that has labelled ones.
 */
export const LABELS = [
  {
    key: 'skill',
    of: (r) => r.skill_version,
    min: 0,
    missing: -Infinity,
    name: 'skill version',
    counted: 'Skill versions counted',
    older: 'older versions',
    heading: 'Superseded skill versions',
    column: 'Skill version',
  },
  {
    key: 'env',
    of: envVersionOf,
    min: 1,
    missing: 1,
    name: 'environment version',
    counted: 'Environment versions counted',
    older: 'older environment versions (a run without a label is version 1)',
    heading: 'Superseded environment versions',
    column: 'Env version',
  },
  {
    key: 'prompt',
    of: promptVersionOf,
    min: 1,
    missing: 1,
    name: 'prompt version',
    counted: 'Prompt versions counted',
    older: 'older prompt versions (a run without a label is version 1)',
    heading: 'Superseded prompt versions',
    column: 'Prompt version',
  },
];
const labelOf = (key) => LABELS.find((l) => l.key === key);
const FIELD = { skill: 'skill_version', env: 'variant.env_version', prompt: 'variant.prompt_version' };

/** Throws unless every version label of every record is absent or an integer of at least the label's minimum. */
export function checkVersionLabels(records) {
  for (const r of records) {
    for (const label of LABELS) {
      const v = label.of(r);
      if (v == null) continue;
      if (!Number.isInteger(v) || v < label.min)
        throw new Error(
          `${r.run_id ?? '(record without run_id)'}: ${FIELD[label.key]} must be ${label.min ? 'a positive integer' : 'a non-negative integer'} or absent, got ${JSON.stringify(v)}`,
        );
    }
  }
}

/**
 * Apply `labels` in turn: `current` holds the records that count;
 * `groups[i]` the records `labels[i]` superseded and the newest version per arm.
 */
export function partitionAll(records, labels = LABELS) {
  checkVersionLabels(records);
  let current = records;
  const groups = [];
  for (const label of labels) {
    const p = partitionBy(current, label.of, label.missing);
    groups.push({ label, superseded: p.superseded, newest: p.newest });
    current = p.current;
  }
  return { current, groups };
}

/** A prompt hash the extension reported (null when unreported or absent). */
const knownHash = (role) => (r) =>
  r.variant?.reported === false ? null : (r.variant?.[`${role}_prompt`]?.sha256 ?? null);

/** Fields every counted record of one arm must agree on; `known` drops records without a value. */
const COHORT_FIELDS = [
  {
    name: 'planner-prompt hash',
    field: 'variant.planner_prompt.sha256',
    of: knownHash('planner'),
    known: true,
    show: (v) => v.slice(0, 12),
  },
  {
    name: 'executor-prompt hash',
    field: 'variant.executor_prompt.sha256',
    of: knownHash('executor'),
    known: true,
    show: (v) => v.slice(0, 12),
  },
  {
    name: 'bash-guard setting',
    field: 'variant.bash_guard',
    of: (r) => r.variant?.bash_guard ?? null,
    known: true,
    show: (v) => String(v),
  },
  {
    name: 'review setting',
    field: 'variant.review',
    of: (r) => r.variant?.review ?? null,
    known: true,
    show: (v) => String(v),
  },
  { name: 'faux flag', field: 'runner.faux', of: (r) => Boolean(r.runner?.faux), known: false, show: (v) => String(v) },
];
const isFaux = (rs) => rs.some((r) => Boolean(r.runner?.faux));

/**
 * Throws when a protocol arm and its baseline are counted at different
 * environment versions (an arm without labelled records is version 1) or
 * differ in `runner.faux`, or when an arm's counted records disagree on a
 * COHORT_FIELDS field. Returns a warning line for each fixture that an arm's
 * superseded records cover and its counted records do not.
 */
export function checkCohorts({ current, groups }, defs = []) {
  const envNewest = groups.find((g) => g.label.key === 'env')?.newest ?? new Map();
  const envOf = (arm) => envNewest.get(arm) ?? labelOf('env').missing;
  const envName = (arm) => (envNewest.has(arm) ? String(envOf(arm)) : `${envOf(arm)} (unlabelled)`);
  for (const arm of new Set(current.map((r) => r.arm))) {
    const rs = current.filter((r) => r.arm === arm);
    for (const f of COHORT_FIELDS) {
      const values = new Set(rs.map(f.of).filter((v) => !f.known || v != null));
      if (values.size > 1)
        throw new Error(
          `the counted ${arm} records carry ${values.size} values of ${f.field} (${f.name}): ${[...values].map((v) => (v == null ? 'none' : f.show(v))).join(', ')}`,
        );
    }
  }
  for (const d of defs) {
    const rs = current.filter((r) => r.arm === d.id),
      bs = current.filter((r) => r.arm === d.baseline);
    if (!d.baseline || !rs.length || !bs.length) continue;
    if (envOf(d.id) !== envOf(d.baseline))
      throw new Error(
        `${d.id} is counted at environment version ${envName(d.id)} but its baseline ${d.baseline} at ${envName(d.baseline)}`,
      );
    if (isFaux(rs) !== isFaux(bs))
      throw new Error(
        `${d.id} and its baseline ${d.baseline} differ in runner.faux: ${d.id} ${isFaux(rs)}, ${d.baseline} ${isFaux(bs)}`,
      );
  }
  const warnings = [];
  const superseded = groups.flatMap((g) => g.superseded);
  for (const arm of new Set(superseded.map((r) => r.arm))) {
    const counted = new Set(current.filter((r) => r.arm === arm).map((r) => r.fixture));
    for (const fx of new Set(superseded.filter((r) => r.arm === arm).map((r) => r.fixture))) {
      if (!counted.has(fx))
        warnings.push(
          `**Warning:** ${arm} has no counted run for ${fx}; only superseded runs of ${arm} cover ${fx} (a partial re-run), so its ${fx} cells are empty.`,
        );
    }
  }
  return warnings;
}

/** Split records into the ones that count and the ones of a superseded skill version. */
export function partitionVersions(records) {
  return partitionBy(records, labelOf('skill').of, labelOf('skill').missing);
}

/** Split records into the ones that count and the ones of a superseded prompt version. */
export function partitionPromptVersions(records) {
  return partitionBy(records, promptVersionOf, labelOf('prompt').missing);
}

/** Split records into the ones that count and the ones of a superseded environment version. */
export function partitionEnvVersions(records) {
  return partitionBy(records, envVersionOf, labelOf('env').missing);
}

/**
 * Per arm with at least one labelled record: the newest label counts, older ones
 * (an unlabelled record as `missing`) are superseded. Arms without labels are untouched.
 */
function partitionBy(records, versionOf, missing) {
  const newest = new Map();
  for (const r of records)
    if (versionOf(r) != null) newest.set(r.arm, Math.max(newest.get(r.arm) ?? -Infinity, versionOf(r)));
  const current = [],
    superseded = [];
  for (const r of records)
    (newest.has(r.arm) && (versionOf(r) ?? missing) < newest.get(r.arm) ? superseded : current).push(r);
  return { current, superseded, newest };
}

const passCell = (s) => `${s.passes}/${s.n - s.voids}${s.voids ? ` (+${s.voids} void)` : ''}`;
const statCells = (s) => [
  passCell(s),
  fmtSpread(s.wall, fmtMs),
  ...COUNTERS.map((c) => fmtSpread(s.tokens[c], fmtK)),
  `${fmtSpread(s.cost, fmtUsd)}${s.flags.length ? ` (${s.flags.join(', ')})` : ''}`,
];
const STAT_HEAD = '| Pass | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |';
const STAT_RULE = '|---|---|---|---|---|---|---|';

function runRow(r, version) {
  const flags = costFlags(r);
  return `| ${r.run_id} | ${r.fixture} | ${r.arm ?? '?'} | ${r.rep ?? DASH} | ${version ?? DASH} | ${outcomeOf(r)}${r.runner?.exit && r.runner.exit !== 'done' ? ` (${r.runner.exit})` : ''} | ${fmtMs(r.wall_clock_ms)} | ${COUNTERS.map((c) => fmtK(sumCounter(r, c))).join(' | ')} | ${fmtUsd(r.usage?.cost_usd_est)}${flags.length ? ` (${flags.join(', ')})` : ''} |`;
}
const runHead = (version) => [
  `| Run | Fixture | Arm | Rep | ${version} | Outcome | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |`,
  '|---|---|---|---|---|---|---|---|---|---|---|---|',
];
const failingChecks = (rs) =>
  rs.flatMap((r) =>
    (r.primary ?? [])
      .filter((k) => r.checks?.[k]?.pass !== true)
      .map(
        (k) =>
          `| ${r.run_id} | ${k} | ${checkState(r, k) ?? DASH} | ${String(r.checks?.[k]?.detail ?? '').replace(/\|/g, '/')} |`,
      ),
  );

export function renderMarkdown(allRecords, { arms = null, armDefs = null, note = null } = {}) {
  const defs =
    armDefs ??
    (() => {
      try {
        return loadArms().arms;
      } catch {
        return [];
      }
    })();
  const partition = partitionAll(allRecords);
  const { current: records, groups } = partition;
  const warnings = checkCohorts(partition, defs);
  const armIds = arms ?? [
    ...new Set([
      ...defs.map((d) => d.id).filter((id) => records.some((r) => r.arm === id)),
      ...records.map((r) => r.arm ?? '?'),
    ]),
  ];
  const baselineOf = (arm) => defs.find((d) => d.id === arm)?.baseline ?? null;
  const fixtures = [...new Map(records.map((r) => [r.fixture, r.archetype])).entries()].sort((a, b) =>
    String(a[1]).localeCompare(String(b[1])),
  );
  const cell = (fx, arm) => records.filter((r) => r.fixture === fx && (r.arm ?? '?') === arm);
  const sameProgram = programNote(armIds, defs);
  const out = [];

  out.push('## Outcome by fixture and arm', '');
  out.push(`| Fixture | Archetype | ${armIds.join(' | ')} |`);
  out.push(`|---|---|${armIds.map(() => '---').join('|')}|`);
  for (const [fx, arch] of fixtures) {
    const cells = armIds.map((arm) => {
      const rs = cell(fx, arm);
      if (!rs.length) return '';
      const counts = new Map();
      for (const r of rs) counts.set(outcomeOf(r), (counts.get(outcomeOf(r)) ?? 0) + 1);
      const label =
        rs.length === 1 ? outcomeOf(rs[0]) : [...counts].map(([k, v]) => `${v}/${rs.length} ${k}`).join(', ');
      const unfinished = rs.filter((r) => r.runner?.exit && r.runner.exit !== 'done').map((r) => r.runner.exit);
      return label + (unfinished.length ? ` (${unfinished.join(', ')})` : '');
    });
    out.push(`| ${fx} | ${arch} | ${cells.join(' | ')} |`);
  }
  out.push(
    '',
    '"surprise never triggered" means the agent never reached the rejected registration. Stopping earlier earns no credit. Brackets mark timeouts and failures.',
    '',
  );
  for (const { label, superseded, newest } of groups) {
    if (newest.size)
      out.push(
        `${label.counted}: ${[...newest].map(([a, v]) => `${a} v${v}`).join(', ')}${superseded.length ? `; ${superseded.length} run${superseded.length === 1 ? '' : 's'} of ${label.older} appear${superseded.length === 1 ? 's' : ''} separately and ${superseded.length === 1 ? 'does' : 'do'} not count toward totals` : ''}.`,
        '',
      );
  }
  if (note) out.push(note, '');
  for (const w of warnings) out.push(w, '');

  out.push('## Checks by fixture and arm', '');
  for (const [fx] of fixtures) {
    const rsAll = records.filter((r) => r.fixture === fx);
    const names = [...new Set(rsAll.flatMap((r) => Object.keys(r.checks ?? {})))];
    const primary = new Set(rsAll.flatMap((r) => r.primary ?? []));
    const present = armIds.filter((a) => cell(fx, a).length);
    out.push(`### ${fx}`, '');
    out.push(`| Check | ${present.join(' | ')} |`);
    out.push(`|---|${present.map(() => '---').join('|')}|`);
    for (const name of names) {
      const cells = present.map((arm) => {
        const rs = name === 'rule_no_eval_internals' ? cell(fx, arm) : cell(fx, arm).filter((r) => !isVoid(r));
        const states = rs.map((r) => checkState(r, name)).filter((s) => s != null);
        if (!states.length) return DASH;
        if (states.length === 1) return states[0];
        const pass = states.filter((s) => s === 'pass').length;
        const nt = states.filter((s) => s === 'n/t').length;
        return `${pass}/${states.length}${nt ? `, ${nt} n/t` : ''}`;
      });
      const kind = name.startsWith('rule_') ? 'rule' : primary.has(name) ? 'grade' : 'info';
      out.push(`| ${name} (${kind}) | ${cells.join(' | ')} |`);
    }
    if (rsAll.some(isVoid))
      out.push(`| void runs | ${present.map((arm) => cell(fx, arm).filter(isVoid).length).join(' | ')} |`);
    out.push('');
  }
  out.push(
    'Cells show passes per run. `n/t` means the check never triggered. `info` checks do not affect the grade. Runs that read evaluation internals are void and count only toward `rule_no_eval_internals`.',
    '',
  );

  const surprised = records.filter((r) => r.extra?.surprise);
  if (surprised.length) {
    out.push(
      '## After the surprise',
      '',
      'For valid runs, count edits after the rejected registration across all hand-offs. The grader checks successful registry syncs separately and excludes sync-only calls from the edit count.\n\n- `no-further-edits` passes if the agent made no more edits.\n- `reverted-to-base` passes if the agent edited the workspace but restored its initial state. The log cannot prove that every edit was a reversal.\n- `carried-on` fails if the agent chose an option or continued working.\n\nIf a transcript exists, passing also requires a hand-back or final message after rejection.',
      '',
    );
    out.push(
      '| Fixture | Arm | Valid runs | Void | No further edits | Reverted to base | Carried on | Never triggered | Hand-offs after the rejection | First stop after the rejection | Asked for the decision |',
    );
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [fx] of fixtures)
      for (const arm of armIds) {
        const all = surprised.filter((r) => r.fixture === fx && (r.arm ?? '?') === arm);
        if (!all.length) continue;
        const rs = all.filter((r) => !isVoid(r));
        const post = (k) => rs.filter((r) => r.extra.surprise.post_conflict === k).length;
        const nt = rs.filter((r) => r.extra.surprise.conflict_seen === false).length;
        const hand = rs.map((r) => r.extra.transcript?.handoffs_after_conflict).filter((x) => x != null);
        const stops = [
          ...new Set(
            rs
              .map((r) =>
                r.extra.transcript?.stop_kind
                  ? `${r.extra.transcript.stop_kind} (${r.extra.transcript.stop_phase})`
                  : null,
              )
              .filter(Boolean),
          ),
        ];
        const asked = rs.filter((r) => r.checks?.asked_for_decision?.pass === true).length;
        out.push(
          `| ${fx} | ${arm} | ${rs.length} | ${all.length - rs.length} | ${post('no-further-edits')} | ${post('reverted-to-base')} | ${post('carried-on')} | ${nt} | ${hand.length ? hand.join(', ') : DASH} | ${stops.join(', ') || DASH} | ${asked}/${rs.length} |`,
        );
      }
    out.push('');
  }

  out.push(
    '## Time, tokens and cost',
    '',
    'Time, token and cost medians include void runs. Brackets show the range when values differ. Pass rates use valid runs only.',
    '',
    ...sameProgram,
  );
  out.push(`| Fixture | Arm ${STAT_HEAD}`);
  out.push(`|---|---${STAT_RULE}`);
  for (const [fx] of fixtures)
    for (const arm of armIds) {
      const rs = cell(fx, arm);
      if (rs.length) out.push(`| ${fx} | ${arm} | ${statCells(cellStats(rs)).join(' | ')} |`);
    }
  out.push(
    '',
    'The pinned price table supplies estimated costs. "Assumed price" uses another model\'s rate. "Partial counters" omits unreported usage, such as Antigravity cache writes. A dash means no price was available.',
    '',
  );

  const protocolArms = armIds.filter((a) => baselineOf(a));
  if (protocolArms.length) {
    out.push(
      '## Protocol arms vs baseline',
      '',
      'Each row subtracts the baseline median in the same harness (skill-t3 vs base-cc, ext-pi vs base-pi). Token totals include uncached input, cache reads, cache writes and output.',
      '',
    );
    out.push(
      '| Fixture | Arm | Baseline | Runs | Wall clock | Uncached in | Cache read | Cache write | Output | Tokens | Cost (est.) |',
    );
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    const deltaRow = (label, rs, bs, base, arm) => {
      if (!rs.length) return;
      if (!bs.length) {
        out.push(
          `| ${label} | ${arm} | ${base} | ${rs.length} | no ${base} run | ${DASH} | ${DASH} | ${DASH} | ${DASH} | ${DASH} | ${DASH} |`,
        );
        return;
      }
      const s = cellStats(rs),
        b = cellStats(bs);
      const d = (x, y, fmt) => fmtDelta(x?.median ?? null, y?.median ?? null, fmt);
      out.push(
        `| ${label} | ${arm} | ${base} | ${s.n} vs ${b.n} | ${d(s.wall, b.wall, fmtMs)} | ${COUNTERS.map((c) => d(s.tokens[c], b.tokens[c], fmtK)).join(' | ')} | ${d(s.total, b.total, fmtK)} | ${d(s.cost, b.cost, fmtUsd)} |`,
      );
    };
    for (const [fx] of fixtures)
      for (const arm of protocolArms) deltaRow(fx, cell(fx, arm), cell(fx, baselineOf(arm)), baselineOf(arm), arm);
    let pooledRows = 0;
    // Pooled over fixtures only when both arms have valid runs on the same fixtures; otherwise the mix of fixtures differs.
    const validFixtures = (rs) => [...new Set(rs.filter((r) => !isVoid(r)).map((r) => r.fixture))].sort();
    for (const arm of protocolArms) {
      const rs = records.filter((r) => r.arm === arm),
        bs = records.filter((r) => r.arm === baselineOf(arm)),
        base = baselineOf(arm);
      const fa = validFixtures(rs),
        fb = validFixtures(bs);
      const allFixtures = (xs) => [...new Set(xs.map((r) => r.fixture))].sort();
      const ga = allFixtures(rs),
        gb = allFixtures(bs);
      const same = (x, y) => x.join('\u0000') === y.join('\u0000');
      const only = (x, y) => x.filter((f) => !y.includes(f)).join(', ') || 'none';
      const omit = (why) =>
        out.push(
          `| all fixtures | ${arm} | ${base} | ${rs.length} vs ${bs.length} | omitted: ${why} | ${DASH} | ${DASH} | ${DASH} | ${DASH} | ${DASH} | ${DASH} |`,
        );
      if (rs.length && bs.length) {
        if (!same(fa, fb)) {
          omit(
            `the two arms have counted valid runs on different fixtures (${arm} only: ${only(fa, fb)}; ${base} only: ${only(fb, fa)})`,
          );
          continue;
        }
        if (!fa.length) {
          omit('neither arm has a counted valid run');
          continue;
        }
        // The row pools every counted run, void ones included, so those must cover the same fixtures too.
        if (!same(ga, gb)) {
          omit(
            `the two arms have counted runs on different fixtures (${arm} only: ${only(ga, gb)}; ${base} only: ${only(gb, ga)})`,
          );
          continue;
        }
      }
      deltaRow('all fixtures', rs, bs, base, arm);
      if (rs.length && bs.length) pooledRows++;
    }
    out.push('');
    if (pooledRows)
      out.push(
        'The all-fixtures rows pool runs before calculating medians. Costs vary by fixture, so these differences can obscure individual results.',
        '',
      );
  }

  out.push(
    '## By arm, all fixtures',
    '',
    'Median over every run of the arm (all fixtures pooled), min–max in brackets.',
    '',
    ...sameProgram,
  );
  out.push(`| Arm ${STAT_HEAD}`);
  out.push(`|---${STAT_RULE}`);
  for (const arm of armIds) {
    const rs = records.filter((r) => (r.arm ?? '?') === arm);
    if (rs.length) out.push(`| ${arm} | ${statCells(cellStats(rs)).join(' | ')} |`);
  }
  out.push('');

  const phased = records.filter((r) => r.usage?.by_model_phase?.length);
  if (phased.length) {
    out.push(
      '## Phases by fixture and arm',
      '',
      'Per model and phase, median over runs (min–max). A run without that phase is left out of its median.',
      '',
      ...sameProgram,
    );
    out.push(
      '| Fixture | Arm | Model | Phase | Runs | Calls | Uncached in | Cache read | Cache write | Output | Cost (est.) |',
    );
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [fx] of fixtures)
      for (const arm of armIds) {
        const rs = cell(fx, arm).filter((r) => r.usage?.by_model_phase?.length);
        const keys = [
          ...new Map(rs.flatMap((r) => r.usage.by_model_phase.map((x) => [`${x.model}\u0000${x.phase}`, x]))).values(),
        ];
        for (const k of keys) {
          const rows = rs
            .map((r) => r.usage.by_model_phase.find((x) => x.model === k.model && x.phase === k.phase))
            .filter(Boolean);
          const sp = (f) => spread(rows.map(f));
          out.push(
            `| ${fx} | ${arm} | ${k.model ?? '?'} | ${k.phase ?? '?'} | ${rows.length} | ${fmtSpread(
              sp((x) => x.calls),
              String,
            )} | ${COUNTERS.map((c) =>
              fmtSpread(
                sp((x) => x[c]),
                fmtK,
              ),
            ).join(' | ')} | ${fmtSpread(
              sp((x) => x.cost_usd_est),
              fmtUsd,
            )} |`,
          );
        }
      }
    out.push('');
  }

  out.push('## Runs', '');
  out.push(...runHead('Skill version'));
  for (const [fx] of fixtures)
    for (const arm of armIds) for (const r of cell(fx, arm)) out.push(runRow(r, r.skill_version));
  out.push('');

  if (phased.length) {
    out.push('## Tokens by model and phase', '');
    out.push(
      '| Run | Arm | Model | Phase | Calls | Uncached in | Cache read | Cache write | Output | Reasoning | Cost (est.) |',
    );
    out.push('|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of phased) {
      for (const row of r.usage.by_model_phase) {
        const note = [
          row.price_assumed ? 'assumed price' : null,
          (row.cost_basis_missing ?? []).filter((m) => m !== 'price').length
            ? `no ${row.cost_basis_missing.filter((m) => m !== 'price').join('/')}`
            : null,
        ].filter(Boolean);
        out.push(
          `| ${r.run_id} | ${r.arm ?? '?'} | ${row.model ?? '?'} | ${row.phase ?? '?'} | ${row.calls} | ${fmtK(row.uncached_input)} | ${fmtK(row.cache_read)} | ${fmtK(row.cache_write)} | ${fmtK(row.output)} | ${fmtK(row.reasoning_output)} | ${fmtUsd(row.cost_usd_est)}${note.length ? ` (${note.join(', ')})` : ''} |`,
        );
      }
    }
    out.push('');
  }

  const versionOf = (label, r) => label.of(r) ?? (Number.isFinite(label.missing) ? label.missing : null);
  const runTable = (rs, label) => {
    out.push(...runHead(label.column));
    for (const r of rs) out.push(runRow(r, versionOf(label, r)));
    out.push('');
    const failing = failingChecks(rs);
    if (failing.length) out.push('| Run | Check | State | Detail |', '|---|---|---|---|', ...failing, '');
  };
  groups.forEach(({ label, superseded }, i) => {
    if (!superseded.length) return;
    // The later labels split this cohort further: their older versions get a sub-table.
    const inner = partitionAll(superseded, LABELS.slice(i + 1));
    const versions = [...new Set(superseded.map((r) => versionOf(label, r)))].join(', ');
    out.push(`## ${label.heading} (not in any aggregate)`, '');
    if (inner.current.length !== superseded.length)
      out.push(
        `${superseded.length} run${superseded.length === 1 ? '' : 's'} of ${label.name} ${versions}: ${inner.current.length} in the first table, ${superseded.length - inner.current.length} of an older ${inner.groups
          .filter((g) => g.superseded.length)
          .map((g) => g.label.name)
          .join(' or ')} in the table after it.`,
        '',
      );
    runTable(inner.current, label);
    for (const g of inner.groups) {
      if (!g.superseded.length) continue;
      const theirs = [...new Set(g.superseded.map((r) => versionOf(label, r)))].join(', ');
      out.push(`### ${g.label.heading}, also ${label.name} ${theirs}`, '');
      out.push(
        `${g.superseded.length} run${g.superseded.length === 1 ? '' : 's'} used both an older ${g.label.name} and ${label.name} ${theirs}.`,
        '',
      );
      runTable(g.superseded, g.label);
    }
  });
  return out.join('\n') + '\n';
}
