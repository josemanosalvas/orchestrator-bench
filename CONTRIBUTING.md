# Contributing

Contributions are welcome: bug reports, corrections to the documentation, new configurations, new task sources, and fixes to the harness or the analysis. Open an issue first for anything larger than a fix, using the template that fits: bug, question or new configuration.

## What goes where

| You want to | Start here |
|---|---|
| Report a wrong number, a broken command or a broken link | A bug issue. Name the file and the command you ran. |
| Ask how something is defined or measured | A question issue, after reading [docs/guides/evaluation.md](docs/guides/evaluation.md) and [analysis/README.md](analysis/README.md#statistics). |
| Add a configuration to the leaderboard | A new-configuration issue, then [docs/guides/configurations.md](docs/guides/configurations.md). |
| Add a task source | [docs/guides/tasks.md](docs/guides/tasks.md). New tasks arrive as Harbor task directories. |
| Change the harness or the analysis | A pull request with a test. |

## Set up

You need Node 22.13.0 or later. This repository has no dependencies to install.

```sh
git clone https://github.com/josemanosalvas/orchestrator-bench.git
cd orchestrator-bench
npm test
```

Four tests need the extension under test and are skipped without it. To run them, clone the extension, install its dependencies, and point `PI_ORCHESTRATOR_MODE_DIR` at it:

```sh
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout e246eb328fb49e5b6a845633e5ff669b568549e6
npm ci --prefix ../pi-orchestrator-mode
PI_ORCHESTRATOR_MODE_DIR=../pi-orchestrator-mode npm test
```

The commit in the second command is the one CI uses. A pull request is expected to pass `npm test` in both modes.

## Generated files

Do not edit these by hand. Each is written by a script, and a test fails when the committed file differs from what the script produces.

| Files | Script | After a change, run |
|---|---|---|
| `experiments/**`, `docs/leaderboard.md`, and the block between the two `leaderboard` comments in `README.md` | `analysis/scripts/build-leaderboard.mjs` | `npm run build:leaderboard` |
| `records/**`, `studies/model-selector-routing/results/**` | `harness/scripts/publish-records.mjs`, from a private archive | Not run by contributors. See [docs/guides/records.md](docs/guides/records.md). |

`npm run check:leaderboard` shows what would change without writing anything.

## What must not be committed

- Upstream task text, gold patches or tests. The public SWE-bench Pro tasks come from GPL and AGPL repositories, so this repository holds task ids and counts only.
- Model patches, test output, transcripts, judge replies, or anything quoting them. Records keep sizes and hashes instead.
- Absolute paths, e-mail addresses, UUIDs, host or user names, and credentials. `node harness/scripts/check-leaks.mjs --all` looks for them and `npm test` runs the same check. It also reads private names from the environment variable `ORCHESTRATOR_BENCH_PRIVATE_NAMES`, a comma-separated list. Never write those names into a file.

## Updating the pinned extension commit

CI has two jobs ([.github/workflows/check.yml](.github/workflows/check.yml)). The first runs without the extension. The second checks out `josemanosalvas/pi-orchestrator-mode` at the commit named by `EXTENSION_COMMIT`, the one variable at the top of the workflow, installs its dependencies, and runs `npm test` with `PI_ORCHESTRATOR_MODE_DIR` set.

To move the pin:

1. Check out the new commit of the extension and run `npm ci` in it.
2. Run `PI_ORCHESTRATOR_MODE_DIR=<checkout> npm test` here. If the extension's guard tests changed, `node harness/scripts/pin-commands.mjs --update-guard` refreshes `harness/test/golden/guard-commands.json`, and `--check` then lists any change in the heuristic's verdicts. Do not use `--update` unless the heuristic was changed on purpose.
3. Change `EXTENSION_COMMIT` and say in the pull request why the pin moved.

The pin affects the tests only. Each run record names the extension commit that run used.

## Pull requests

- Keep a change to one subject. Plain commit messages, in the imperative.
- Add or update a test for a change in behaviour. Do not weaken the leak check or the link check to make a change pass.
- Every command written in a document must be one that was run. Every relative link must resolve: `npm test` checks them.
- Record the change in [CHANGELOG.md](CHANGELOG.md) under "Unreleased".

By contributing you agree that your contribution is licensed under the MIT licence of this repository ([LICENSE](LICENSE)).
