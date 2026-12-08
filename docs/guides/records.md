# Records

A **record** is one JSON line that describes one run, one grading of it, or one judgement. [records/README.md](../../records/README.md) is the reference for what they hold: every suite, schema, field and transformation, the counts, the dirty-checkout table and the known issues. This page says how to find your way and how to check them. It does not repeat that page.

| You want to | Go to |
|---|---|
| See which files there are, and their schemas | [records/README.md](../../records/README.md#suites) |
| Know which rows the numbers count | [records/SELECTION.md](../../records/SELECTION.md) |
| Know what is not published, and why | [records/README.md](../../records/README.md#how-every-raw-field-is-treated) |
| Understand `versions.repo.dirty` | [records/README.md](../../records/README.md#what-versionsrepodirty-true-means) |
| See the numbers computed from a suite's records | [experiments/README.md](../../experiments/README.md) and [docs/leaderboard.md](../leaderboard.md) |

## Verify the records

Each check below needs only this repository.

```sh
npm test
node harness/scripts/check-leaks.mjs --records
```

`npm test` validates every row against its schema, checks that each file has a current manifest, that every source line of a run file appears once and in order, that `hard51` agrees with `tasks/sets/hard-51.json`, and that no row leaks. `check-leaks.mjs --records` runs the leak check alone and prints counts per kind of leak and the files, never the matched text. The leak check looks for absolute paths, e-mail addresses, UUIDs, credential shapes, strings over 200 characters, and, when you give them, private names:

```sh
ORCHESTRATOR_BENCH_PRIVATE_NAMES=name1,name2 node harness/scripts/check-leaks.mjs --all
```

Supply the names in the environment, never in a file. Without the variable the check still uses the user and host names of the machine it runs on.

## Regenerate the records

The records are written by `harness/scripts/publish-records.mjs` from a private archive of raw run data, and the script gives the same bytes each time. The archive is not part of this repository, so only the maintainer can run the script. With the archive:

```sh
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --check
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --write
```

`--check` writes nothing and exits 1 if any file on disk differs from what the archive produces. Before anything is written, every row is validated against its schema and the leak check, and on any problem nothing is written. Never edit a file in `records/` by hand. [configurations.md](configurations.md#how-records-enter) says what this means for a new configuration.
