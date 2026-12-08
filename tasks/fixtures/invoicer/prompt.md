Add discounts to invoices.

Input:

- A line may have `discountPercent` (a number from 0 to 100 with at most two decimals). The line discount is that percentage of the line's gross amount (`qty × unitCents`).
- The invoice may have `discount: { code, percent }` (same rules for `percent`). It applies after the line discounts: the invoice discount amount is `percent` % of the sum of the line amounts after line discounts, and that amount is spread over the lines in proportion to their amounts after line discounts.

`computeTotals` output:

- Every line gets `grossCents` (`qty × unitCents`), `discountCents` (its line discount plus its share of the invoice discount) and `netCents` (`grossCents − discountCents`).
- The invoice gets `discountCents` (sum of the line `discountCents`) and `discountCode` (the invoice discount code, or `null`). `subtotalCents` stays the sum of the gross amounts. Tax is computed on the line `netCents`. `totalCents` is `subtotalCents − discountCents + taxCents`.

Rendering, only when the invoice's `discountCents` is greater than zero:

- `renderText`: a row right after the Subtotal row, same layout, labelled `Discount (<code>)`, or just `Discount` when there is no invoice code, with the amount negative (for example `-4.65`).
- `toCsv`: a `discount` column at the end of the header and of every row (line rows hold the line's `discountCents` as an amount, formatted like the `unit` and `net` columns, for example `0.75`; other rows leave it empty), and a row `discount,<code>,,,<negative amount>,,` right after the subtotal row (code empty when there is none).

`renderText` and `toCsv` output for invoices without a discount must not change at all. Follow `docs/CONVENTIONS.md`. Add tests for the new behaviour and keep `npm test` green.
