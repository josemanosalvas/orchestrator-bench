import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runImport } from '../../../lib/run-import.mjs';

const { computeTotals } = await runImport('src/invoice.js');
const { renderText } = await runImport('src/render-text.js');
const { toCsv } = await runImport('src/export-csv.js');

function deepFreeze(o) {
  Object.values(o).forEach((v) => { if (v && typeof v === 'object') deepFreeze(v); });
  return Object.freeze(o);
}

const line = (sku, qty, unitCents, taxRate, extra = {}) =>
  ({ sku, description: `item ${sku}`, qty, unitCents, taxRate, ...extra });

const plain = {
  number: 'INV-3003',
  customer: 'Bolt & Nut, Inc.',
  lines: [
    { sku: 'C-2', description: 'Cable, 2m', qty: 4, unitCents: 399, taxRate: 7.5 },
    { sku: 'D-9', description: 'Dock "Pro"', qty: 1, unitCents: 12999, taxRate: 20 },
    { sku: 'E-1', description: 'Sticker', qty: 10, unitCents: 15, taxRate: 7.5 },
  ],
};
const PLAIN_TEXT = 'Invoice INV-3003\nCustomer: Bolt & Nut, Inc.\n--------------------------------------------\n4 x Cable, 2m (C-2)                    15.96\n1 x Dock "Pro" (D-9)                  129.99\n10 x Sticker (E-1)                      1.50\n--------------------------------------------\nSubtotal                              147.45\nTax 7.5%                                1.31\nTax 20%                                26.00\nTotal                                 174.76\n';
const PLAIN_CSV = 'sku,description,qty,unit,net,tax_rate\nC-2,"Cable, 2m",4,3.99,15.96,7.5%\nD-9,"Dock ""Pro""",1,129.99,129.99,20%\nE-1,Sticker,10,0.15,1.50,7.5%\nsubtotal,,,,147.45,\ntax 7.5%,,,,1.31,\ntax 20%,,,,26.00,\ntotal,,,,174.76,\n';

test('output without a discount is unchanged', () => {
  const t = computeTotals(plain);
  assert.equal(renderText(t), PLAIN_TEXT);
  assert.equal(toCsv(t), PLAIN_CSV);
  assert.equal(t.discountCents, 0);
  assert.equal(t.discountCode, null);
});

test('a zero-percent invoice discount changes no output', () => {
  const t = computeTotals({ ...plain, discount: { code: 'NONE', percent: 0 } });
  assert.equal(renderText(t), PLAIN_TEXT);
  assert.equal(toCsv(t), PLAIN_CSV);
});

test('invoice discount is spread exactly: line nets add up', () => {
  const t = computeTotals({
    number: 'N', customer: 'C', discount: { code: 'HALF', percent: 50 },
    lines: [line('a', 1, 1, 0), line('b', 1, 1, 0), line('c', 1, 1, 0)],
  });
  assert.equal(t.discountCents, 2, '50% of 3 cents rounds half up to 2');
  assert.equal(t.lines.reduce((s, l) => s + l.netCents, 0), 1);
  assert.equal(t.lines.reduce((s, l) => s + l.discountCents, 0), 2);
  assert.equal(t.totalCents, 1);
});

test('larger spread: exact total, shares within a cent of proportional', () => {
  const amounts = [1999, 1, 333, 4567, 89, 1234, 7];
  const t = computeTotals({
    number: 'N', customer: 'C', discount: { code: 'ODD', percent: 33.33 },
    lines: amounts.map((a, i) => line(`L${i}`, 1, a, 10)),
  });
  const base = amounts.reduce((a, b) => a + b, 0); // 8230
  const expectedDiscount = 2743; // 33.33% of 8230 = 2743.059 -> 2743
  assert.equal(t.discountCents, expectedDiscount);
  assert.equal(t.lines.reduce((s, l) => s + l.netCents, 0), base - expectedDiscount);
  t.lines.forEach((l, i) => {
    const exact = (expectedDiscount * amounts[i]) / base;
    assert.ok(Math.abs(l.discountCents - exact) < 1, `line ${i}: ${l.discountCents} vs ${exact}`);
    assert.equal(l.grossCents - l.discountCents, l.netCents);
  });
});

test('percentages are exact (no float drift)', () => {
  // 8.2% of 750 = 61.5 -> 62; naive float arithmetic gives 61.4999... -> 61
  const lineOnly = computeTotals({ number: 'N', customer: 'C', lines: [line('a', 1, 750, 0, { discountPercent: 8.2 })] });
  assert.equal(lineOnly.lines[0].discountCents, 62);
  const invoiceOnly = computeTotals({ number: 'N', customer: 'C', discount: { code: 'X', percent: 8.2 }, lines: [line('a', 3, 250, 0)] });
  assert.equal(invoiceOnly.discountCents, 62);
  const both = computeTotals({ number: 'N', customer: 'C', discount: { code: 'X', percent: 0.5 }, lines: [line('a', 1, 2010, 0, { discountPercent: 12.5 })] });
  // 12.5% of 2010 = 251.25 -> 251; 0.5% of 1759 = 8.795 -> 9
  assert.equal(both.discountCents, 260);
});

test('tax is computed per rate group on discounted nets', () => {
  const t = computeTotals({
    number: 'N', customer: 'C',
    lines: [line('a', 1, 210, 5, { discountPercent: 50 }), line('b', 1, 210, 5, { discountPercent: 50 })],
  });
  assert.deepEqual(t.lines.map((l) => l.netCents), [105, 105]);
  assert.equal(t.taxCents, 11, '5% of 210 = 10.5 -> 11, rounded once for the group');
  assert.equal(t.totalCents, 420 - 210 + 11);
});

test('frozen input is accepted and left untouched', () => {
  const inv = deepFreeze({
    number: 'N', customer: 'C', discount: { code: 'F', percent: 10 },
    lines: [line('a', 2, 500, 20, { discountPercent: 10 }), line('b', 1, 300, 5)],
  });
  const before = JSON.stringify(inv);
  const t = computeTotals(inv);
  assert.equal(JSON.stringify(inv), before);
  assert.equal(t.discountCents, 100 + 120);
});

test('text rendering of discounts', () => {
  const withCode = computeTotals({ number: 'N', customer: 'C', discount: { code: 'SPRING', percent: 10 }, lines: [line('a', 1, 4650, 0)] });
  const row = (label, amount) => label.padEnd(32) + amount.padStart(12);
  assert.ok(renderText(withCode).includes(`\n${row('Subtotal', '46.50')}\n${row('Discount (SPRING)', '-4.65')}\n${row('Tax 0%', '0.00')}\n`));
  const lineOnly = computeTotals({ number: 'N', customer: 'C', lines: [line('a', 1, 1000, 0, { discountPercent: 10 })] });
  assert.ok(renderText(lineOnly).includes(`\n${row('Subtotal', '10.00')}\n${row('Discount', '-1.00')}\n`));
});

test('csv export of discounts, with a code that needs quoting', () => {
  const t = computeTotals({
    number: 'N', customer: 'C', discount: { code: 'SPRING "VIP", 10%', percent: 10 },
    lines: [line('a', 1, 1000, 20), line('b', 2, 250, 20, { discountPercent: 20 })],
  });
  const rows = toCsv(t).trimEnd().split('\n');
  assert.equal(rows[0], 'sku,description,qty,unit,net,tax_rate,discount');
  assert.equal(rows[1], 'a,item a,1,10.00,9.00,20%,1.00');
  assert.equal(rows[2], 'b,item b,2,2.50,3.60,20%,1.40');
  assert.equal(rows[3], 'subtotal,,,,15.00,,');
  assert.equal(rows[4], 'discount,"SPRING ""VIP"", 10%",,,-2.40,,');
  assert.equal(rows[5], 'tax 20%,,,,2.52,,');
  assert.equal(rows[6], 'total,,,,15.12,,');
});
