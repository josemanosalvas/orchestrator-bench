import { csvRow } from './csv.js';
import { formatCents } from './money.js';

/** CSV export of the result of computeTotals. One row per line, then summary rows. */
export function toCsv(totals) {
  const rows = [['sku', 'description', 'qty', 'unit', 'net', 'tax_rate']];
  for (const l of totals.lines) {
    rows.push([l.sku, l.description, l.qty, formatCents(l.unitCents), formatCents(l.netCents), `${l.taxRate}%`]);
  }
  rows.push(['subtotal', '', '', '', formatCents(totals.subtotalCents), '']);
  for (const g of totals.taxByRate) rows.push([`tax ${g.rate}%`, '', '', '', formatCents(g.taxCents), '']);
  rows.push(['total', '', '', '', formatCents(totals.totalCents), '']);
  return rows.map(csvRow).join('\n') + '\n';
}
