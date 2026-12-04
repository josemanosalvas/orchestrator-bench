import { applyRate } from './money.js';

/**
 * Compute line amounts, tax per rate group and invoice totals.
 * @param {{ number: string, customer: string, lines: Array<{ sku: string, description: string, qty: number, unitCents: number, taxRate: number }> }} invoice
 */
export function computeTotals(invoice) {
  const lines = invoice.lines.map((line) => ({
    sku: line.sku,
    description: line.description,
    qty: line.qty,
    unitCents: line.unitCents,
    taxRate: line.taxRate,
    netCents: line.qty * line.unitCents,
  }));

  const subtotalCents = lines.reduce((sum, l) => sum + l.netCents, 0);

  // One tax amount per rate, rounded once per group (docs/CONVENTIONS.md).
  const bases = new Map();
  for (const l of lines) bases.set(l.taxRate, (bases.get(l.taxRate) ?? 0) + l.netCents);
  const taxByRate = [...bases.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, baseCents]) => ({ rate, baseCents, taxCents: applyRate(baseCents, rate) }));
  const taxCents = taxByRate.reduce((sum, g) => sum + g.taxCents, 0);

  return {
    number: invoice.number,
    customer: invoice.customer,
    lines,
    subtotalCents,
    taxByRate,
    taxCents,
    totalCents: subtotalCents + taxCents,
  };
}
