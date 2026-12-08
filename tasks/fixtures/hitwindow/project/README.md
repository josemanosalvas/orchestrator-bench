# hitwindow

A small sliding-window limiter. It keeps the timestamps of the calls it let
through and allows a new call while the total cost of the calls still inside
the window, plus the new call's cost, stays within `limit`.

```js
import { createLimiter } from './src/limiter.js';

const limiter = createLimiter({ limit: 10, windowMs: 60_000 });
if (!limiter.tryAcquire(2)) {
  // back off
}
```

`now` can be injected for tests (`createLimiter({ ..., now: () => fakeTime })`).

## Scripts

- `npm test` runs the unit tests.
