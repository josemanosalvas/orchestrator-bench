const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];
const STEP = 1024;

/**
 * Format a byte count, e.g. 1536 -> '1.5 KB'.
 * @param {number} bytes non-negative
 * @param {number} [decimals=1]
 */
export function formatBytes(bytes, decimals = 1) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    throw new RangeError(`bytes must be a non-negative number, got ${bytes}`);
  }
  let value = bytes;
  let unit = 0;
  while (value >= STEP && unit < UNITS.length - 1) {
    value /= STEP;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : decimals;
  return `${value.toFixed(digits)} ${UNITS[unit]}`;
}

/**
 * Format a transfer rate from a byte count and elapsed milliseconds.
 * @param {number} bytes
 * @param {number} elapsedMs positive
 */
export function formatRate(bytes, elapsedMs, decimals = 1) {
  if (!(elapsedMs > 0)) throw new RangeError('elapsedMs must be positive');
  return `${formatBytes((bytes * 1000) / elapsedMs, decimals)}/s`;
}
