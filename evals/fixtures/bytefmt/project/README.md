# bytefmt

Formats byte counts for logs and progress bars.

```js
import { formatBytes, formatRate } from './src/format.js';

formatBytes(1536);             // => '1.5 KB'
formatBytes(5 * 1024 ** 3, 2); // => '5.00 GB'
formatRate(2048, 2000);        // => '1.0 KB/s'
```

Sizes use powers of 1024. `decimals` defaults to 1; whole bytes are never
shown with decimals.

## Scripts

- `npm test` runs the unit tests.
