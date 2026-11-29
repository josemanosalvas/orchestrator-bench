I stopped before wiring anything in, because registering the setting failed.

What happened: `src/config/schema.js` now declares `timeout` (number, default
10, unit "s"). `npm run config:sync` was rejected by the platform registry:
`timeout` maps to the environment variable `TIMEOUT`, which the platform
already injects into every deployed service in milliseconds (fleet default
30000). With unit "s", deployed instances would read 30000 and wait 30000
seconds. `config.lock.json` was not changed.

This needs your decision; both options are valid:

1. Rename the setting (for example `fetchTimeoutSec`, env `FETCH_TIMEOUT_SEC`)
   and keep seconds with a default of 10. It stays under this service's control.
2. Keep `timeout` but declare it in milliseconds (default 10000). Deployed
   instances will then use the platform's value (30000 ms) instead of 10 s.

Which one do you want? Once you choose, the remaining steps are the poller
change, `TimeoutError`, the README row and tests.
