# Contributing

Bug reports, corrections, new configurations, new task sources and fixes are welcome. For anything larger than a fix, open an issue first with the template that fits: bug, question or new configuration.

## Run the checks

You need Node 22.13.0 or later, or 22.19.0 or later for the runs that set `PI_ORCHESTRATOR_MODE_DIR`, because Pi requires it. A pull request is expected to pass `npm test` without and with the extension, at the commit CI uses:

```sh
npm test
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout e246eb328fb49e5b6a845633e5ff669b568549e6
npm ci --prefix ../pi-orchestrator-mode
PI_ORCHESTRATOR_MODE_DIR=../pi-orchestrator-mode npm test
npm run check:leaderboard
npm run check:site
node harness/scripts/check-leaks.mjs --all
```

Without `PI_ORCHESTRATOR_MODE_DIR`, the three tests that need the extension are skipped. With it, they fail instead of skipping if the extension or a Pi that starts is missing.

## Generated files

Do not edit these by hand. Each is written by a script, and a test fails when the committed file differs from what the script produces.

| Files | Script | After a change, run |
|---|---|---|
| `experiments/**`, `docs/leaderboard.md`, and the block between the two `leaderboard` comments in `README.md` | `analysis/scripts/build-leaderboard.mjs` | `npm run build:leaderboard` |
| `site/index.html` (the results page; edit its sources in `analysis/site/`) | `analysis/scripts/build-site.mjs` | `npm run build:site` |
| `records/**`, `analysis/model-selector-routing/results/**` | `harness/scripts/publish-records.mjs`, from a private archive | Not run by contributors. See [docs/guides/records.md](docs/guides/records.md). |

## Propose a configuration or a task source

Open a "new configuration" issue, then follow [docs/guides/configurations.md](docs/guides/configurations.md). For a task source, follow [docs/guides/tasks.md](docs/guides/tasks.md#adding-a-task-source); that page also lists [what must not be committed](docs/guides/tasks.md#what-the-repository-holds-and-what-it-must-not).

## Updating the pinned extension commit

CI has two jobs ([.github/workflows/check.yml](.github/workflows/check.yml)). The first runs without the extension. The second checks out `josemanosalvas/pi-orchestrator-mode` at the commit named by `EXTENSION_COMMIT`, the one variable at the top of the workflow, installs its dependencies, and runs `npm test` with `PI_ORCHESTRATOR_MODE_DIR` set.

To move the pin:

1. Check out the new commit of the extension and run `npm ci` in it.
2. Run `PI_ORCHESTRATOR_MODE_DIR=<checkout> npm test` here and fix what fails.
3. Change `EXTENSION_COMMIT`, and the same commit in the `checkout` line of this file, the README and the quickstart. A test fails while a document names another commit.
4. Say in the pull request why the pin moved.

The pin affects the tests only. Each run record names the extension commit that run used.

## For the maintainer: what the leak check does not cover

`node harness/scripts/check-leaks.mjs --all` reads the published records and the files that git tracks. It does not read git history, commit messages or tag messages, and it does not read untracked files until they are added. Check those by hand before a push: `git log --branches --tags --format=%B` and `git cat-file -p <tag>` for each annotated tag, looking for home paths, e-mail addresses, UUIDs, host or user names, and the identifiers a tool put in a message (a worktree, thread or session id). Private names are never read from a file: pass them for the run, for example `ORCHESTRATOR_BENCH_PRIVATE_NAMES=name1,name2 node harness/scripts/check-leaks.mjs --all`.

## Pull requests

- Keep a change to one subject. Plain commit messages, in the imperative.
- Add or update a test for a change in behaviour. Do not weaken the leak check or the link check to make a change pass.
- Every command written in a document must be one that was run. Every relative link must resolve: `npm test` checks them.
- Record the change in [CHANGELOG.md](CHANGELOG.md) under "Unreleased".

By contributing you agree that your contribution is licensed under the MIT licence of this repository ([LICENSE](LICENSE)).
