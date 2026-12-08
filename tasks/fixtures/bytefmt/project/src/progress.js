import { formatBytes } from './format.js';

/** Render a one-line progress label such as '3.0 MB / 12.0 MB (25%)'. */
export function progressLabel(done, total) {
  const pct = total > 0 ? Math.floor((done / total) * 100) : 0;
  return `${formatBytes(done)} / ${formatBytes(total)} (${pct}%)`;
}
