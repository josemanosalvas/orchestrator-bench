# feedpoll

Polls a feed source on an interval and passes new items to a callback.
Failed fetches are retried immediately, up to `retries` extra attempts per
poll.

```js
import { createPoller, loadConfig } from './src/index.js';

const poller = createPoller({
  config: loadConfig(),
  fetchFeed: async (name, { limit }) => source.read(name, limit),
  onItems: (items) => store.add(items),
});
poller.start();
```

## Settings

Every setting can be overridden with an environment variable (the key in
upper snake case) or passed to `loadConfig(env, overrides)`.

| Key          | Env var        | Type   | Default | Meaning                              |
|--------------|----------------|--------|---------|--------------------------------------|
| `intervalSec`| `INTERVAL_SEC` | number | 60      | Seconds between polls.               |
| `maxItems`   | `MAX_ITEMS`    | number | 100     | Items handed to `onItems` per poll.  |
| `feedName`   | `FEED_NAME`    | string | main    | Feed to read.                        |
| `retries`    | `RETRIES`      | number | 3       | Extra attempts after a failed fetch. |

## Development

See `CONTRIBUTING.md`.
