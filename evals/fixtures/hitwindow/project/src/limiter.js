/**
 * Sliding-window limiter.
 *
 * A call is allowed when the cost of the earlier allowed calls that are still
 * inside the window, plus the cost of the new call, is at most `limit`.
 * The window covers the last `windowMs` milliseconds: a call made exactly
 * `windowMs` after an earlier call no longer counts that earlier call.
 *
 * Rejected calls are not recorded and do not use up capacity.
 */
export function createLimiter({ limit, windowMs, now = Date.now }) {
  if (!(limit > 0)) throw new RangeError('limit must be positive');
  if (!(windowMs > 0)) throw new RangeError('windowMs must be positive');

  /** @type {{ t: number, cost: number }[]} oldest first */
  const hits = [];
  let used = 0;

  function prune(t) {
    const cutoff = t - windowMs;
    while (hits.length > 0 && hits[0].t < cutoff) {
      used -= hits.shift().cost;
    }
  }

  return {
    tryAcquire(cost = 1) {
      if (!(cost > 0)) throw new RangeError('cost must be positive');
      const t = now();
      prune(t);
      if (used + cost > limit) return false;
      hits.push({ t, cost });
      used += cost;
      return true;
    },

    remaining() {
      prune(now());
      return limit - used;
    },

    reset() {
      hits.length = 0;
      used = 0;
    },
  };
}
