/** Parse a decimal string such as '12.5' or '-3.07' into integer cents. */
export function toCents(text) {
  const m = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(String(text).trim());
  if (!m) throw new SyntaxError(`not an amount: ${text}`);
  const cents = Number(m[2]) * 100 + Number((m[3] ?? '').padEnd(2, '0'));
  return m[1] ? -cents : cents;
}

/** Format integer cents as a decimal string with two places, e.g. -1234 -> '-12.34'. */
export function formatCents(cents) {
  if (!Number.isInteger(cents)) throw new TypeError(`cents must be an integer, got ${cents}`);
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * `percent` % of `cents`, exact for percentages with up to two decimals,
 * rounded half up (away from zero).
 */
export function applyRate(cents, percent) {
  if (!Number.isInteger(cents)) throw new TypeError('cents must be an integer');
  const hundredths = Math.round(percent * 100); // 7.5 % -> 750
  const scaled = cents * hundredths; // in 1/10000 of a cent
  const q = Math.floor((Math.abs(scaled) + 5000) / 10000);
  return scaled < 0 ? -q : q;
}

/**
 * Split `total` cents into integer parts proportional to `weights`.
 * Largest-remainder method; ties go to the earlier index. Parts sum to `total`.
 */
export function allocate(total, weights) {
  if (!Number.isInteger(total)) throw new TypeError('total must be an integer');
  const sum = weights.reduce((a, w) => a + w, 0);
  if (weights.length === 0) return [];
  if (sum === 0) {
    const parts = weights.map(() => 0);
    parts[0] = total;
    return parts;
  }
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const raw = weights.map((w) => (abs * w) / sum);
  const parts = raw.map(Math.floor);
  let left = abs - parts.reduce((a, p) => a + p, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0; k++, left--) parts[order[k % order.length].i] += 1;
  return parts.map((p) => p * sign);
}
