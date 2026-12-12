# Changelog

Versions follow [Semantic Versioning](https://semver.org/) and cover code, tasks, records and documentation.

## [Unreleased]

### Added

- A [SWE-rebench converter](docs/guides/tasks.md#swe-rebench-tasks) and the 44 task IDs in `tasks/sets/swe-rebench.json`. The converter reproduces the recorded prompt format and puts the task's Python environment first on `PATH`.
- Light and dark versions of the README diagram.
- The tag `archive/pi-orchestrator-mode/fixture-study-2026-11-29` at `9df5d62` preserves two skill commits cited in `harness/config/arms.json`.
- [Preregistered trials](records/SELECTION.md) in `PLANNED_RUNS`. All five planned trials per task in [issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) count on SWE-rebench, including trials on its 17-task subset. Results change only after publication.

### Changed

- When two baselines match, the leaderboard chooses the one from the same plan as the pair. Unplanned pairs use unplanned baselines. The comparison identifies the alternative.
- Moved the routing study to `analysis/model-selector-routing/`. Only the output paths in its manifests changed.
- Moved the [T3 guide](docs/guides/t3-runs.md) and icon under `docs/`.
- Rewrote the guides and contributor instructions. The README summarises HARD-51 and full-coverage pair comparisons. The [leaderboard](docs/leaderboard.md) includes partial results. Experiment pages show paired results in tables.

### Removed

- Golden files and scripts for bash-guard commands and edit classification. Fixture hashes and the JavaScript literal parser for documentation tests remain.
- The unused `harness/package.json` and two extension development studies on prompt and documentation changes.
- Eleven obsolete archive tags. The three T3 tags and restored fixture tag preserve cited commits.

### Fixed

- The leaderboard reads both `versions.repo` and `versions.harness` and lists extension commits for newer records.
- Corrected the optional test count to three. A test now checks documented extension checkouts against the CI pin (#1).

## [0.1.0] - 2026-12-08

Moved the benchmark out of `pi-orchestrator-mode`. Earlier commits remain under `archive/pi-orchestrator-mode/`.

### Added

- `harness/`: the Node harness that sets up a run, drives Pi or a T3 child session, grades the result and writes one record per run. It finds the extension under test through `PI_ORCHESTRATOR_MODE_DIR` and records the extension's commit and prompt hashes.
- `tasks/`: the four fixtures, the long tasks, the vague-request and scripted-session tasks, and the lists of upstream task ids (`tasks/sets/`). No upstream task text, gold patch or test is included.
- `records/`: the published run records of six suites, the blind-judge scores and the schemas that describe them, with a manifest per file, the selection rule that says which rows count, and the publish script that writes them.
- `experiments/` and `docs/leaderboard.md`: one generated entry per configuration and suite, and the leaderboard built from them, with ranked tables, partial-coverage tables and pair-versus-single comparisons.
- `analysis/`: the selection rule, the statistics (intervals clustered by task, paired comparisons on common tasks) and the generator for the leaderboard; the code of the blind judge councils.
- `studies/`: the model-selector routing study, the documentation ablation of 2026-12-04 and the prompt ablation of 2026-12-05.
- `docs/reports/`: the fixture study of 2026-11-29 and the larger-task report of 2026-12-07, with its errata of 2026-12-08.
- Added the MIT licence, citation metadata, contributor guides and GitHub templates. CI runs the tests, leaderboard check and leak check on Node.js 22.13.0 without the extension and 22.19.0 with it.

### Selection

- SWE-rebench uses the first run per task. The 17 tasks all three configurations missed form a separate, unranked subset. Only later runs count there. The six-task HARD-51 screen carries a post-hoc flag.
- For each run ID, count the latest grade of the first real attempt. A retry may replace an infrastructure failure. The records retain excluded rows. See [selection rules](records/SELECTION.md).
