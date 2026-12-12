# Records

Each JSON line describes a run, a grading result or a judgement.

- [Files and schemas](../../records/README.md#suites)
- [Which runs count](../../records/SELECTION.md)
- [Private fields and transformations](../../records/README.md#how-every-raw-field-is-treated)
- [Uncommitted changes](../../records/README.md#what-versionsrepodirty-true-means)
- [Experiment results](../../experiments/README.md) and [leaderboard](../leaderboard.md)

## Verify the records

```sh
npm test
node harness/scripts/check-leaks.mjs --records
```

The tests check schemas, manifests, leaks and source line order. Each source line must appear once, and `hard51` must match `tasks/sets/hard-51.json`.

The standalone leak check lists files and counts by category without printing matches. It detects absolute paths, email addresses, UUIDs, possible credentials and strings longer than 200 characters. Use `--all` to include tracked files and supply private names through the environment.

```sh
ORCHESTRATOR_BENCH_PRIVATE_NAMES=name1,name2 node harness/scripts/check-leaks.mjs --all
```

The check always includes the local user and host names. Never store private names in a file.

## Regenerate the records

Only the maintainer has the private run archive. Replace `<archive>` with its path before running either command.

```sh
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --check
ORCHESTRATOR_BENCH_ARTIFACTS=<archive> node harness/scripts/publish-records.mjs --write
```

`--check` exits with status 1 if the archive produces different files. `--write` replaces the records only after all rows pass schema and leak checks. For new results, follow the [submission process](configurations.md#how-records-enter).
