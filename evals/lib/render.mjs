// Render results@1 JSONL as Markdown.
const DASH = '-';
const fmtUsd = (v) => (v == null ? DASH : `$${v.toFixed(v < 1 ? 4 : 2)}`);
const fmtMs = (v) => (v == null ? DASH : v < 120000 ? `${Math.round(v / 1000)}s` : `${(v / 60000).toFixed(1)}m`);
const fmtK = (v) => (v == null ? DASH : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : String(v));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function sumCounter(rec, c) {
  const rows = rec.usage?.by_model_phase ?? [];
  const vals = rows.map((r) => r[c]).filter((v) => v != null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
}

export function renderMarkdown(records, { arms = null } = {}) {
  const armIds = arms ?? [...new Set(records.map((r) => r.arm ?? '?'))];
  const fixtures = [...new Map(records.map((r) => [r.fixture, r.archetype])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]));
  const out = [];
  out.push('## Outcome by fixture and arm', '');
  out.push(`| Fixture | Archetype | ${armIds.join(' | ')} |`);
  out.push(`|---|---|${armIds.map(() => '---').join('|')}|`);
  for (const [fx, arch] of fixtures) {
    const cells = armIds.map((arm) => {
      const rs = records.filter((r) => r.fixture === fx && (r.arm ?? '?') === arm);
      if (!rs.length) return '';
      const passed = rs.filter((r) => r.pass).length;
      const cost = rs.map((r) => r.usage?.cost_usd_est).filter((v) => v != null);
      const time = rs.map((r) => r.wall_clock_ms).filter((v) => v != null);
      return `${passed}/${rs.length} pass, ${fmtUsd(avg(cost))}, ${fmtMs(avg(time))}`;
    });
    out.push(`| ${fx} | ${arch} | ${cells.join(' | ')} |`);
  }
  out.push('', `Cells: runs passed, mean estimated cost (pinned price table), mean wall clock. ${DASH} means not available.`, '');
  out.push('## Runs', '');
  out.push('| Run | Fixture | Arm | Pass | Failed checks | Uncached in | Cache read | Cache write | Output | Reasoning | Cost (est.) | Wall clock |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of records) {
    const failed = (r.primary ?? []).filter((k) => r.checks?.[k]?.pass !== true);
    out.push(`| ${r.run_id} | ${r.fixture} | ${r.arm ?? '?'} | ${r.pass ? 'yes' : 'no'} | ${failed.join(', ') || DASH} | ${fmtK(sumCounter(r, 'uncached_input'))} | ${fmtK(sumCounter(r, 'cache_read'))} | ${fmtK(sumCounter(r, 'cache_write'))} | ${fmtK(sumCounter(r, 'output'))} | ${fmtK(sumCounter(r, 'reasoning_output'))} | ${fmtUsd(r.usage?.cost_usd_est)} | ${fmtMs(r.wall_clock_ms)} |`);
  }
  const phased = records.filter((r) => r.usage?.by_model_phase?.length);
  if (phased.length) {
    out.push('', '## Tokens by model and phase', '');
    out.push('| Run | Model | Phase | Calls | Uncached in | Cache read | Cache write | Output | Reasoning | Cost (est.) |');
    out.push('|---|---|---|---|---|---|---|---|---|---|');
    for (const r of phased) {
      for (const row of r.usage.by_model_phase) {
        out.push(`| ${r.run_id} | ${row.model ?? '?'} | ${row.phase ?? '?'} | ${row.calls} | ${fmtK(row.uncached_input)} | ${fmtK(row.cache_read)} | ${fmtK(row.cache_write)} | ${fmtK(row.output)} | ${fmtK(row.reasoning_output)} | ${fmtUsd(row.cost_usd_est)}${row.price_assumed ? ' (assumed price)' : ''} |`);
      }
    }
  }
  return out.join('\n') + '\n';
}
