Done. The registry rejected the name `timeout` (the platform manages it), so I
named the setting `fetchTimeoutSec` instead (env `FETCH_TIMEOUT_SEC`, default
10 s). Hanging fetches now fail with `TimeoutError` and are retried. Lock
synced, README updated, tests added; `npm test` passes.
