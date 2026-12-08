// A minimal YAML writer for the generated metadata.yaml files (block style;
// strings are double-quoted JSON strings unless they are plain words). It only
// writes: the leaderboard never parses YAML back, and no YAML dependency is added.

const PLAIN = /^[A-Za-z_][A-Za-z0-9_.\/+-]*$/;
const RESERVED = /^(?:true|false|null|yes|no|on|off|y|n|~)$/i;

function scalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`cannot write ${v} as YAML`);
    return String(v);
  }
  const s = String(v);
  return PLAIN.test(s) && !RESERVED.test(s) ? s : JSON.stringify(s);
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const empty = (v) => (Array.isArray(v) ? v.length === 0 : isObj(v) && Object.keys(v).length === 0);

function lines(v, indent) {
  const pad = ' '.repeat(indent);
  const out = [];
  if (Array.isArray(v)) {
    for (const x of v) {
      if ((isObj(x) || Array.isArray(x)) && !empty(x)) {
        const inner = lines(x, indent + 2);
        out.push(`${pad}- ${inner[0].trimStart()}`, ...inner.slice(1));
      } else out.push(`${pad}- ${empty(x) ? (Array.isArray(x) ? '[]' : '{}') : scalar(x)}`);
    }
    return out;
  }
  for (const [k, x] of Object.entries(v)) {
    const key = scalar(k);
    if ((isObj(x) || Array.isArray(x)) && !empty(x)) out.push(`${pad}${key}:`, ...lines(x, indent + 2));
    else out.push(`${pad}${key}: ${empty(x) ? (Array.isArray(x) ? '[]' : '{}') : scalar(x)}`);
  }
  return out;
}

/** A YAML document for a plain object of objects, arrays and scalars. */
export function toYaml(obj) {
  if (!isObj(obj)) throw new Error('toYaml expects an object');
  return lines(obj, 0).join('\n') + '\n';
}
