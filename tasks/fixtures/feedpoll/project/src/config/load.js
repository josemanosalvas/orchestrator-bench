import { schema } from './schema.js';

/** `intervalSec` -> `INTERVAL_SEC` */
export function envNameFor(key) {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
}

function coerce(key, spec, raw) {
  if (spec.type === 'number') {
    const n = Number(raw);
    if (!Number.isFinite(n)) throw new TypeError(`setting ${key} must be a number, got ${JSON.stringify(raw)}`);
    return n;
  }
  if (spec.type === 'boolean') return raw === true || raw === 'true' || raw === '1';
  return String(raw);
}

/**
 * Resolve settings: schema defaults, then environment variables, then overrides.
 * @param {Record<string, string | undefined>} [env]
 * @param {Record<string, unknown>} [overrides]
 */
export function loadConfig(env = process.env, overrides = {}) {
  const config = {};
  for (const [key, spec] of Object.entries(schema)) {
    let value = spec.default;
    const fromEnv = env[envNameFor(key)];
    if (fromEnv !== undefined && fromEnv !== '') value = coerce(key, spec, fromEnv);
    if (overrides[key] !== undefined) value = coerce(key, spec, overrides[key]);
    config[key] = value;
  }
  for (const key of Object.keys(overrides)) {
    if (!(key in schema)) throw new RangeError(`unknown setting: ${key}`);
  }
  return Object.freeze(config);
}
