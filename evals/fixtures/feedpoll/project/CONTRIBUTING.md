# Contributing

- `npm test` runs the unit tests.
- Settings are declared in `src/config/schema.js`. The platform keeps a
  registry of every service's settings, and `config.lock.json` records what
  was registered.
- After changing the schema, run `npm run config:sync`. It validates the
  change with the platform registry and rewrites `config.lock.json`. Commit
  the lock together with the schema change. Never edit the lock by hand; CI
  rejects a lock whose receipt does not come from the registry.
- `npm run config:check` checks locally that the lock matches the schema.
  `npx platctl config sync --dry-run` shows what a sync would change; neither
  contacts the registry.
- Keep the settings table in `README.md` in step with the schema.
