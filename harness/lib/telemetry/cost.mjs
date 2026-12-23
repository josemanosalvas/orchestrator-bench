// Cost estimate = tokens x one pinned price table (config/prices.json by default). Always
// labelled as an estimate; models without a price get a null cost.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG_DIR } from '../paths.mjs';
import { aggregate } from './schema.mjs';

export function loadPrices(file = join(CONFIG_DIR, 'prices.json')) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function priceFor(table, model) {
  if (!model) return null;
  if (table.models[model]) return { price: table.models[model], key: model, assumed: false };
  const alias = table.aliases?.[model];
  if (alias && table.models[alias.to])
    return { price: table.models[alias.to], key: alias.to, assumed: !!alias.assumed };
  return null;
}

/**
 * @param {object} row usage@1 record or aggregate row
 * @returns {{ usd: number|null, price_key: string|null, assumed: boolean, missing: string[] }}
 */
export function estimateCost(row, table) {
  const p = priceFor(table, row.model);
  if (!p) return { usd: null, price_key: null, assumed: false, missing: ['price'] };
  const missing = [];
  const n = (k) => {
    if (row[k] == null) {
      missing.push(k);
      return 0;
    }
    return row[k];
  };
  // A tier applies to one request by its input size; on an aggregate row it would be wrong.
  if (p.price.tiers?.length) {
    const input = (row.uncached_input ?? 0) + (row.cache_read ?? 0) + (row.cache_write ?? 0);
    const tier = [...p.price.tiers]
      .sort((a, b) => b.input_tokens_above - a.input_tokens_above)
      .find((t) => input > t.input_tokens_above);
    if (tier) p.price = { ...p.price, ...tier };
  }
  const perTok = (usdPerMillion) => (usdPerMillion ?? 0) / 1e6;
  const cw = n('cache_write');
  const cw1h = row.cache_write_1h ?? 0;
  const cw1hRate = p.price.cache_write_1h ?? p.price.cache_write_5m;
  const usd =
    n('uncached_input') * perTok(p.price.input) +
    n('cache_read') * perTok(p.price.cache_read ?? p.price.input) +
    Math.max(0, cw - cw1h) * perTok(p.price.cache_write_5m ?? p.price.input) +
    cw1h * perTok(cw1hRate ?? p.price.input) +
    n('output') * perTok(p.price.output);
  return { usd: Math.round(usd * 1e6) / 1e6, price_key: p.key, assumed: p.assumed, missing };
}

/**
 * Aggregate rows (by provider, model and phase) priced request by request, so
 * tiered prices apply per request. A row's cost is null when any request in it
 * has no price.
 */
export function aggregateWithCosts(records, table) {
  const per = records.map((r) => ({ r, c: estimateCost(r, table) }));
  return aggregate(records).map((row) => {
    const mine = per.filter(({ r }) => r.provider === row.provider && r.model === row.model && r.phase === row.phase);
    const usd = mine.some(({ c }) => c.usd == null)
      ? null
      : Math.round(mine.reduce((s, { c }) => s + c.usd, 0) * 1e6) / 1e6;
    const c = mine[0]?.c ?? { price_key: null, assumed: false };
    return {
      ...row,
      cost_usd_est: usd,
      price_key: c.price_key,
      price_assumed: c.assumed,
      cost_basis_missing: [...new Set(mine.flatMap(({ c: x }) => x.missing))],
    };
  });
}

export function withCosts(rows, table) {
  return rows.map((r) => {
    const c = estimateCost(r, table);
    return {
      ...r,
      cost_usd_est: c.usd,
      price_key: c.price_key,
      price_assumed: c.assumed,
      cost_basis_missing: c.missing,
    };
  });
}
