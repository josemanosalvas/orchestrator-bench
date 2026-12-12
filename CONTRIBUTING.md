# Contributing

For changes beyond a fix, open an issue first. Follow the guides for [new configurations](docs/guides/configurations.md) and [task sources](docs/guides/tasks.md#adding-a-task-source). Check [what you can commit](docs/guides/tasks.md#what-the-repository-holds-and-what-it-must-not) before sharing data.

## Run the checks

Run the tests with and without the pinned extension. The core tests need Node.js 22.13.0 or later. Pi needs 22.19.0 or later.

```sh
npm test
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout e246eb328fb49e5b6a845633e5ff669b568549e6
npm ci --prefix ../pi-orchestrator-mode
PI_ORCHESTRATOR_MODE_DIR=../pi-orchestrator-mode npm test
npm run check:leaderboard
node harness/scripts/check-leaks.mjs --all
```

Three tests skip when `PI_ORCHESTRATOR_MODE_DIR` is unset. If set, the checkout must contain a working Pi installation.

## Generated files

Run `npm run build:leaderboard` to update `experiments/`, `docs/leaderboard.md` and the results block in `README.md`. Tests compare the committed files with freshly generated output.

Only the maintainer can regenerate [records](docs/guides/records.md) and `analysis/model-selector-routing/results/` from the private archive.

## Updating the pinned extension commit

The [CI workflow](.github/workflows/check.yml) pins the extension for tests. Each benchmark run records the commit it actually used.

1. Check out the new commit of the extension and run `npm ci` in it.
2. Run `PI_ORCHESTRATOR_MODE_DIR=<checkout> npm test` here and fix what fails.
3. Update `EXTENSION_COMMIT` in the workflow and the checkout commands here and in the [quickstart](docs/guides/quickstart.md). Tests check that the pins match.
4. Explain the update in the pull request.

## Maintainer checks before pushing

The leak check scans records and tracked files. Inspect untracked files before adding them. Check commit messages with `git log --branches --tags --format=%B` and annotated tags with `git cat-file -p <tag>`. Review history separately.

Look for home paths, email addresses, UUIDs, host and user names, and worktree, thread or session IDs. Supply private names through the environment only.

```sh
ORCHESTRATOR_BENCH_PRIVATE_NAMES=name1,name2 node harness/scripts/check-leaks.mjs --all
```

## Pull requests

- Keep each pull request focused. Write commit messages in the imperative.
- Add or update a test for a change in behaviour. Do not weaken the leak check or the link check to make a change pass.
- Run every command you document. `npm test` checks relative links.
- Record the change in [CHANGELOG.md](CHANGELOG.md) under "Unreleased".

By contributing you agree that your contribution is licensed under the MIT licence of this repository ([LICENSE](LICENSE)).
