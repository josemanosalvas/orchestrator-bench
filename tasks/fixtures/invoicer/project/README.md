# invoicer

Computes invoice totals and renders them as plain text or CSV.

```js
import { computeTotals, renderText, toCsv } from './src/index.js';

const totals = computeTotals({
  number: 'INV-1001',
  customer: 'Acme Ltd',
  lines: [
    { sku: 'A-1', description: 'Widget', qty: 3, unitCents: 1250, taxRate: 20 },
    { sku: 'B-7', description: 'Manual', qty: 1, unitCents: 900, taxRate: 5 },
  ],
});
console.log(renderText(totals));
console.log(toCsv(totals));
```

Read `docs/CONVENTIONS.md` before changing money or tax code.

## Scripts

- `npm test` runs the unit tests.
