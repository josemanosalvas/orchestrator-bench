import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTotals, renderText, toCsv } from '../src/index.js';

const invoice = {
  number: 'INV-1001',
  customer: 'Acme Ltd',
  lines: [
    { sku: 'A-1', description: 'Widget', qty: 3, unitCents: 1250, taxRate: 20 },
    { sku: 'B-7', description: 'Manual', qty: 1, unitCents: 900, taxRate: 5 },
  ],
};

test('totals', () => {
  const t = computeTotals(invoice);
  assert.equal(t.subtotalCents, 4650);
  assert.deepEqual(t.taxByRate.map((g) => [g.rate, g.taxCents]), [[5, 45], [20, 750]]);
  assert.equal(t.totalCents, 5445);
});

test('text rendering mentions the total', () => {
  const text = renderText(computeTotals(invoice));
  assert.match(text, /^Total\s+54\.45$/m);
});

test('csv export has a header and a total row', () => {
  const csv = toCsv(computeTotals(invoice));
  assert.ok(csv.startsWith('sku,description,qty,unit,net,tax_rate\n'));
  assert.match(csv, /^total,,,,54\.45,$/m);
});
