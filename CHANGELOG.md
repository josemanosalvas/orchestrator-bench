# Changelog

All notable changes to this repository are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). The version covers the repository as a whole: harness, tasks, published records, generated leaderboard and documentation.

## [Unreleased]

### Added

- A results page, `site/index.html`: the leaderboard as one self-contained HTML file with no dependency and no network request. It shows, for each suite, the ranked and partial-coverage tables with an interval plot on every row, every pair-versus-single difference in resolved rate, judged score and cost with its 95% interval, cost against resolved rate, and every counted trial of every task. `npm run build:site` writes it from `records/` and the sources in `analysis/site/`; `npm run check:site`, CI and `analysis/test/site.test.mjs` fail when the committed page is out of date. `analysis/test/site-page.test.mjs` checks the page's script outside a browser: its scales, the coordinates of every figure for every suite and selection, and the findings sentences. The page also carries the how-to-read notes and the known limitations of `docs/limitations.md`, read from that file when the page is built. Its numbers are those of `experiments/leaderboard.json`; `analysis/lib/site.mjs` adds per-task outcomes and the cost split by role.
- `harness/swebench/rebench.mjs`, which converts a Harbor export of the SWE-rebench leaderboard dataset into the layout the runner reads, as the recorded `swe-rebench` runs had it: each task text is the sentence naming `/testbed` and the request to resolve the issue, then the issue text, trimmed and with LF line endings; each image is the Harbor `environment/Dockerfile` with the task's Python environment put first on `PATH`. Also `tasks/sets/swe-rebench.json`, the 44 task ids of the `swe-rebench` suite. `docs/guides/tasks.md` says how to download, convert and gate the tasks; it used to say they needed nothing.
- An overview figure of the pipeline in the README, from tasks through the single and pair configurations, grading, records and analysis to the leaderboard: `docs/assets/overview-light.svg` and `docs/assets/overview-dark.svg`, chosen by the reader's colour scheme.
- The tag `archive/pi-orchestrator-mode/fixture-study-2026-11-29`, at the commit `9df5d62`, which a removed tag used to hold. It keeps the two skill commits cited in `harness/config/arms.json` resolvable.

- `PLANNED_RUNS` in `analysis/lib/selection.mjs`: runs whose trials per task were posted before any of them ran. On SWE-rebench every planned trial counts, where the leaderboard otherwise counts each configuration's first run on each task, and planned trials on the 17-task post-hoc subset stay in the full suite as well as counting on the subset (`records/SELECTION.md`, rule 4). The one planned run is the 5-trial run of #2. Its arms, `ext-pi-fable-medium-opus-high-r2`, `base-pi-fable-medium-r2` and `base-pi-r2`, are now in `harness/swebench/arms.json`, as copies of the original arms under new ids. No published number changes until its records are published.

### Changed

- When a pair's model alone matches two configurations of a suite, the leaderboard compares the pair with the one from its own planned run, or, for a pair outside any planned run, with the one outside any, and names the other. It used to stop with an error.
- The model-selector routing study moved from `studies/model-selector-routing/` to `analysis/model-selector-routing/`, and `studies/` is gone. The `output` path in the manifests of its results changed with it; no data file changed.
- The T3 runbook moved from `harness/docs/t3-runbook.md` to `docs/guides/t3-runs.md`, and the icon from `assets/icon.svg` to `docs/assets/icon.svg`. `harness/docs/` and `assets/` are gone.
- The results block of the README is shorter: the ranked table of SWE-bench Pro, HARD-51, the counted summary of the pair-versus-single comparisons of the pairs that completed every task of their suite, and a link to `docs/leaderboard.md`. The table of those comparisons and the paragraph on the comparisons outside it left the README; the table was already in `docs/leaderboard.md`, which now also carries the counts that paragraph gave. No number changed.
- The README follows the order and heading style of SWE-bench's README: news, overview with the results block, set-up, usage, tasks and data, contributions, citation and licence. "How to read the tables" and the limitations moved to `docs/limitations.md`, and "Relation to other benchmarks" to the end of `docs/guides/evaluation.md`, with their wording kept. The other removed sections (records and experiments, adding a configuration, studies, history) were already covered by `docs/guides/`, `records/README.md`, `experiments/README.md`, `docs/README.md` and this changelog. `CONTRIBUTING.md` is shorter and links to the guides instead of repeating them.

### Removed

- The pinning of the extension's bash-guard commands and of the edit heuristic's verdicts on every shell command in the repository: `harness/test/golden/` (`guard-commands.json`, `command-verdicts.json`), `harness/test/command-verdicts.test.mjs`, `harness/lib/command-corpus.mjs` and `harness/scripts/pin-commands.mjs`. `harness/lib/js-literals.mjs` stays, because the doc-path test uses it. The pin of the task fixtures (`harness/scripts/pin-stimuli.mjs`) stays.
- `harness/package.json`, left over from the extension repository. The root `package.json` runs the tests, and nothing in the repository read it.
- `studies/doc-ablation-2026-12-04/` and `studies/prompt-ablation-2026-12-05/`. They were about developing the extension under test, not about a planner-executor pair against a single model. `studies/model-selector-routing/` stays.
- Eleven of the fourteen tags under `archive/pi-orchestrator-mode/`. Three remain: `t3/long-task-plan-execute-benchmark`, `t3/long-task-plan-execute-benchmark+untracked` and `t3/programbench-adapter`. They hold the extension commits that the records and documents cite.

### Fixed

- The leaderboard read the harness commit only from `versions.repo`, the layout of records written while one repository held the harness and the extension. Records from the current harness carry `versions.harness` and `versions.extension`, and would have been flagged as having no harness commit. Both layouts are read now (`recordVersions` in `harness/swebench/versions.mjs`), and an entry with records of the newer layout also lists their extension commits. The flag legend in `docs/leaderboard.md` names both fields.
- The quickstart and the pull-request template said four tests need the extension; three do.
- The quickstart and the README cloned the extension at its default branch, which had moved one commit past the commit CI pins. Both now check out the pinned commit, as `CONTRIBUTING.md` did, and a test fails when a document that clones the extension does not check out `EXTENSION_COMMIT` (#1).

## [0.1.0] - 2026-12-08

Initial import. The evaluation code and data in this repository used to live inside the repository of the extension under test, `pi-orchestrator-mode`; they were moved here and given a layout of their own. The extension's earlier history is kept in this repository as tags under `archive/pi-orchestrator-mode/`.

### Added

- `harness/`: the Node harness that sets up a run, drives Pi or a T3 child session, grades the result and writes one record per run. It finds the extension under test through `PI_ORCHESTRATOR_MODE_DIR` and records the extension's commit and prompt hashes.
- `tasks/`: the four fixtures, the long tasks, the vague-request and scripted-session tasks, and the lists of upstream task ids (`tasks/sets/`). No upstream task text, gold patch or test is included.
- `records/`: the published run records of six suites, the blind-judge scores and the schemas that describe them, with a manifest per file, the selection rule that says which rows count, and the publish script that writes them.
- `experiments/` and `docs/leaderboard.md`: one generated entry per configuration and suite, and the leaderboard built from them, with ranked tables, partial-coverage tables and pair-versus-single comparisons.
- `analysis/`: the selection rule, the statistics (intervals clustered by task, paired comparisons on common tasks) and the generator for the leaderboard; the code of the blind judge councils.
- `studies/`: the model-selector routing study, the documentation ablation of 2026-12-04 and the prompt ablation of 2026-12-05.
- `docs/reports/`: the fixture study of 2026-11-29 and the larger-task report of 2026-12-07, with its errata of 2026-12-08.

### Selection

- Outcome-dependent runs are excluded from the statistics they depend on (`records/SELECTION.md`, rule 4): SWE-rebench full-suite figures use each configuration's first run per task, and the 17 tasks no 44-task configuration resolved first are a separate post-hoc subset, not ranked, counting only runs made after it was chosen. The six tasks of the HARD-51 mixed-model screen are flagged as a post-hoc task set.
- Under one run id, a regrade of the same session and a rerun after an infrastructure failure replace the earlier row; of two real attempts the first counts (`records/SELECTION.md`, rule 1). The set-aside rows stay in `records/`, and the leaderboard lists them per suite.
- `README.md`, the guides under `docs/guides/`, `LICENSE` (MIT), `THIRD_PARTY_NOTICES.md`, `CITATION.cff`, `CONTRIBUTING.md`, issue and pull-request templates, and a GitHub Actions workflow that runs the tests, the leaderboard check and the leak check, with and without the extension checkout. The tests that need the extension skip only when `PI_ORCHESTRATOR_MODE_DIR` is unset, and fail when it is set and the extension or a Pi that starts is missing. The job with the extension runs on Node 22.19.0, which Pi requires; the job without it runs on 22.13.0.
