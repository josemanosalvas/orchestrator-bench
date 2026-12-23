# Contributing

Keep each pull request focused. Open an issue before adding a [configuration](docs/guides/configurations.md) or [task source](docs/guides/tasks.md#adding-a-task-source). Contributions use the [MIT licence](LICENSE).

## Run the checks

Use Node.js 22.13.0 or later for the core tests and 22.19.0 or later for Pi. Test both with and without the pinned extension.

```sh
npm test
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout c8260c538b9f9a17b7bf0ff2c4932c3d93254b5b
npm ci --prefix ../pi-orchestrator-mode
PI_ORCHESTRATOR_MODE_DIR=../pi-orchestrator-mode npm test
npm run check:leaderboard
npm run check:site
node harness/scripts/check-leaks.mjs --all
```

If `PI_ORCHESTRATOR_MODE_DIR` is set, a missing extension or broken Pi installation fails the tests. Leave it unset to skip the three integration tests.

## Generated files

- Run `npm run build:leaderboard` after changing the generator or records. Commit the regenerated README, leaderboard and experiment files.
- Run `npm run build:site` after changing records, the generator or anything in `analysis/site/` (page shell, parts, fonts, provider marks). Commit the regenerated `site/index.html`.
- Only the maintainer can [publish records](records/README.md#regenerate-the-records) and routing results from the private archive.

## Updating the pinned extension commit

Install dependencies at the proposed commit with `npm ci`. Test that checkout, then update `EXTENSION_COMMIT` in [CI](.github/workflows/check.yml) and both checkout commands here and in the [quickstart](docs/guides/quickstart.md). Explain the change in the pull request.

## Before pushing

Test behaviour changes and run any commands you document. Use imperative commit messages. Update [Unreleased](CHANGELOG.md#unreleased).

The leak check scans tracked files. Inspect untracked files and history separately. Review commit messages with `git log --branches --tags --format=%B` and annotated tags with `git cat-file -p <tag>`. Remove private paths, emails, host names, UUIDs and session identifiers.
