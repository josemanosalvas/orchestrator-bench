A code repository is available in the `/app` directory. Your task is to make the following change.

# Convert the oldest upgrade scripts to async/await

The upgrade scripts under `src/upgrades/` for versions 1.0.0 to 1.4.6 (the 23 files in the folders `1.0.0`, `1.1.0`, `1.1.1`, `1.2.0`, `1.3.0`, `1.4.0`, `1.4.4` and `1.4.6`) are still written with callbacks and the `async` library. The newer scripts, for example `src/upgrades/1.15.0/add_target_uid_to_flags.js`, use async/await.

Convert every one of the 23 scripts to the style of the newer ones:

- `method` becomes `async function ()` and takes no callback;
- database, batch and other internal calls are awaited instead of being given a callback;
- the `async` library is no longer loaded in these files, and no callback parameter (`callback`, `next`, `cb`) remains, in helper functions of these files as well.

Each script must do exactly what it does now: the same reads and writes, on the same keys, under the same conditions, with the same progress reporting and log lines, and an error must still abort the upgrade. Keep each script's `name` and `timestamp`. Do not change other files.
