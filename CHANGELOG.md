# Changelog

## [Unreleased]

- Added [SWE-rebench conversion](docs/guides/tasks.md#swe-rebench-tasks) and the 44 task IDs.
- Count all [preregistered trials](records/SELECTION.md#planned-trials) and match baselines within each plan. [Issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) specifies five trials per task.
- Read harness commits from both record formats and report extension commits separately.
- Check documented Pi checkouts against the CI pin (#1). Three tests require the extension.
- Consolidated the guides, added a [benchmark diagram](docs/README.md) and put corrected results in the December study. Experiment tables now compare each pair with its baselines.
- Moved the [routing study](analysis/model-selector-routing/README.md) to `analysis/` and the [T3 guide](docs/guides/t3-runs.md) to `docs/guides/`.
- Removed obsolete command snapshots, two extension studies, the unused harness package file and eleven archive tags. Restored `archive/pi-orchestrator-mode/fixture-study-2026-11-29` at `9df5d62` to preserve cited commits.

## [0.1.0] - 2026-12-08

Extracted Orchestrator-Bench from `pi-orchestrator-mode`. The first release included the Node.js harness, six suites, published records, blind judging, generated leaderboards and CI checks with and without Pi.

The [selection rules](records/SELECTION.md) count the latest grade of the first real attempt. The [December 8 corrections](docs/reports/2026-12-07-larger-tasks/README.md#errata-2026-12-08) document the effect on earlier results.
