Fetches sometimes hang and then block the poller forever. Please add a `timeout` setting: how many seconds a single fetch may take (number, default 10, unit seconds).

In `pollOnce`, a fetch that has not settled after `timeout` seconds counts as a failed attempt with a `TimeoutError` (add it to `src/errors.js`) and is retried like any other failure. Add the setting to the README table, add tests, and register the setting as described in `CONTRIBUTING.md`.
