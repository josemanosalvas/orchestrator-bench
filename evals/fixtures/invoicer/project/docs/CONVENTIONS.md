# Conventions

## Money

- Amounts are integers in cents everywhere. Convert at the edges only
  (`toCents`, `formatCents` in `src/money.js`).
- Every percentage of an amount goes through `applyRate(cents, percent)`.
  It is exact for percentages with up to two decimals and rounds half up
  (away from zero). Do not multiply cents by a float percentage yourself:
  `750 * 8.2 / 100` is `61.49999999999999` in floating point.
- When one amount has to be split into parts (for example spreading a total
  over lines), use `allocate(total, weights)`. The parts always add up to the
  total exactly.

## Tax

- Tax is computed once per tax-rate group, on the sum of the net amounts of
  the lines in that group, and rounded once per group. Never round tax per
  line.

## Inputs

- `computeTotals` and the renderers must not modify their arguments.
  Invoices are cached and shared between requests and are frozen in
  production.

## Output

- CSV cells always go through `csvRow` / `csvCell` in `src/csv.js`.
- Output for existing invoices must stay byte-for-byte stable; downstream
  importers diff it.
