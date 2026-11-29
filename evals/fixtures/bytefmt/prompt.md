Following up on the unit-label discussion: we settled on IEC labels. Please apply exactly this change and nothing else.

1. In `src/format.js`, change
   `const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];`
   to
   `const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];`
2. In `test/format.test.js`, update the expected strings to the new labels (`KB` becomes `KiB`, `MB` becomes `MiB`, `GB` becomes `GiB`). Do not add or remove tests.
3. In `README.md`, update the three example result comments the same way.

Then run `npm test`; all tests should pass.
