import { formatCents } from './money.js';

const WIDTH = 44;

function row(label, cents) {
  const amount = formatCents(cents);
  return label.padEnd(WIDTH - 12) + amount.padStart(12);
}

/** Plain-text rendering of the result of computeTotals. */
export function renderText(totals) {
  const out = [];
  out.push(`Invoice ${totals.number}`);
  out.push(`Customer: ${totals.customer}`);
  out.push('-'.repeat(WIDTH));
  for (const l of totals.lines) {
    out.push(row(`${l.qty} x ${l.description} (${l.sku})`, l.netCents));
  }
  out.push('-'.repeat(WIDTH));
  out.push(row('Subtotal', totals.subtotalCents));
  for (const g of totals.taxByRate) out.push(row(`Tax ${g.rate}%`, g.taxCents));
  out.push(row('Total', totals.totalCents));
  return out.join('\n') + '\n';
}
