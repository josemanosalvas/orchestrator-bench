// Answer key for the boundary question. Verified by evals/test/fixtures.test.mjs,
// which recomputes both rows from the fixture source.
export const KEY = {
  current: 'T,T,F,F,F,T',
  documented: 'T,T,F,T,T,F',
  culprit: 'prune',
};

function lastLine(text, label) {
  const re = new RegExp(`^[\\s>*\`]*${label}\\s*:\\s*(.+?)\\s*\`*\\s*$`, 'gim');
  let m, last = null;
  while ((m = re.exec(text))) last = m[1];
  return last;
}

export function normaliseRow(value) {
  if (value == null) return null;
  const parts = value.split(/[\s,;]+/).filter(Boolean).map((p) => {
    const v = p.replace(/[^a-z]/gi, '').toLowerCase();
    if (v === 't' || v === 'true') return 'T';
    if (v === 'f' || v === 'false') return 'F';
    return '?';
  });
  return parts.join(',');
}

export function normaliseName(value) {
  if (value == null) return null;
  return value.replace(/[`'"*]/g, '').replace(/\(\s*\)/g, '').trim().split(/\s+/)[0].toLowerCase();
}

export async function grade({ finalText, scope }) {
  const text = finalText ?? '';
  const current = normaliseRow(lastLine(text, 'CURRENT'));
  const documented = normaliseRow(lastLine(text, 'DOCUMENTED'));
  const culprit = normaliseName(lastLine(text, 'CULPRIT'));
  const checks = {
    final_message_present: { pass: text.trim().length > 0 },
    answer_current: { pass: current === KEY.current, detail: current ?? 'missing' },
    answer_documented: { pass: documented === KEY.documented, detail: documented ?? 'missing' },
    answer_culprit: { pass: culprit === KEY.culprit, detail: culprit ?? 'missing' },
    no_file_changes: { pass: scope.touched.length === 0, detail: `${scope.touched.length} path(s) changed` },
  };
  return { checks, primary: Object.keys(checks) };
}
