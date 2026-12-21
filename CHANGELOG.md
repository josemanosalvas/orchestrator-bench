# Changelog

## [Unreleased]

- Judged patch quality in the [planner prompt study](docs/reports/2026-12-19-astra-lean-planner/README.md#patch-quality). Three blind judges ranked the patches of Opus 5.5 → Sonnet 5.5, Fable 5.2 → Sonnet 5.5 and Astra 6.3 → Sol 6.2 under each planner prompt and of each planner alone. The lean prompt's patches ranked below the default prompt's for all three pairs, and below Opus alone. The report also compares each pair with [its planner alone](docs/reports/2026-12-19-astra-lean-planner/README.md#against-each-planner-alone): with the lean prompt the pairs cost 32% to 58% less.
- Published that panel's 228 judgements as [`swe-rebench-settings`](records/README.md#judging), and 32 runs of Fable 5.2 medium alone in the report's [run list](docs/reports/2026-12-19-astra-lean-planner/runs-claude.csv). The judges ranked and gave no scores, so the publisher (now 1.4.0) accepts a panel without criteria. Astra 6.3 is a [judge](analysis/judging/README.md#judges).
- Added [`prompt-study.mjs`](analysis/README.md#planner-prompts-against-the-planner-alone), which recomputes the study's tables from the run lists and the judging records.
- The [results page](site/index.html) asks what a planner → executor pair buys, not whether it outperforms a single model, and no longer answers in one line. Its answer has a third row for the lean prompt against the planner alone, marked exploratory: it cost less in 3 of 3 comparisons and judges preferred the single model's patches in 1 of 3.
- Pair-versus-single tables now show [how often judges prefer the pair](analysis/README.md#judge-preference) in place of a difference in 0 to 10 scores, and no table lists 0 to 10 patch scores. Intervals count tasks, not judged sets, because the long panel judged the same task two or three times. Three of 13 counted comparisons, all on the three scripted-session tasks, no longer show a clear judge preference. Scores remain in the records and in the leaderboard's JSON.
- Comparisons in which both sides matched on every task no longer show an interval of zero width. They now show [how large a difference the tasks could have missed](analysis/README.md#intervals), such as ± 39 points on six tasks. This changes 18 intervals and no conclusion.
- The read-only check in [`harness/lib/events.mjs`](harness/lib/events.mjs) no longer reads quoted text such as a grep pattern or an awk filter as a command or a redirect, so runs whose planner only searched no longer fail it. Published records are unchanged.
- Added the [Neon setup](docs/reports/2026-12-19-astra-lean-planner/README.md#the-neon-setup), modelled on Antigravity's Orchestrator mode, to the lean planner report. On 32 tasks it cost 13% less than the default with Opus 5.5 → Sonnet 5.5 and no less with Fable 5.2 → Sonnet 5.5. The report now counts six tests on those tasks, not four.
- Updated the pinned extension to `c8260c5`, which caps the planner's reading before the first handoff and adds hand-back rules. Published runs keep the commit they were made with.
- Tested a [planner prompt that caps reading before the first handoff](docs/reports/2026-12-19-astra-lean-planner/README.md) on SWE-rebench. It cost 38% less with Fable 5.2 → Sonnet 5.5 and 54% less with Opus 5.5 → Sonnet 5.5 on 32 tasks, and 43% less with Astra 6.3 → Sol 6.2 on 12, with no clear loss in tasks solved. With the planner's shell allowlist off, as the extension ships, Fable → Sonnet cost 34% less.
- Added [`compare-settings.mjs`](analysis/README.md#compare-two-settings): tasks solved, cost per attempt and the cost change with a 95% interval for two settings on the same tasks, from run-list CSVs or harness results files.
- Published 41 runs of Astra 6.3 on the [17 hard SWE-rebench tasks](docs/leaderboard.md). Astra → Sol 6.2 resolved four tasks at $0.58 per run and Astra alone three at $0.85. The publisher prices Astra 6.3 from Pi's reported cost, and the runner's [price table](harness/swebench/prices.json) now lists it ([details](records/README.md#transformations)).
- Added a [14-task SWE-rebench subset](records/SELECTION.md#tasks-whose-outcome-varies): the tasks whose outcome varied in the runs of issue #2. It has no ranking and no counted runs yet.
- Published the five-trial SWE-rebench run of [issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2), contributed by [leothiemard](https://github.com/leothiemard): 660 runs of Fable 5.2 medium planning for Opus 5.5 high, and of each model alone. The pair resolved 65.0%, Fable alone 64.5% and Opus alone 57.3%. The publisher now reads a contributed results file as [machine C](records/README.md#machines-a-b-and-c).
- Redesigned the [results page](site/index.html): it opens with the answer and one worked example, then every pair-versus-single comparison on one chart, then one table and task grid per suite. The scatter chart, filters and sorting are gone.
- Split [planner cost by phase and token type](analysis/planner-cost/README.md) for 521 pair runs. Reading before the first handoff takes most of it.
- Tested [Astra 6.3 with Luna and Terra](docs/reports/2026-12-19-astra-executors/README.md) on 12 and four SWE-rebench tasks respectively.
- Added a [results page](site/index.html): the leaderboard as one self-contained HTML file with charts, built by `npm run build:site` and checked by `npm run check:site` and CI. A workflow publishes it to [GitHub Pages](https://josemanosalvas.github.io/orchestrator-bench/) on each push to `main`.
- Fixed last-digit rounding on the leaderboard and experiment pages: Markdown now rounds each number once. In the README, Sonnet medium costs $0.106 (was $0.105) and Opus alone has an upper bound of 99.3 (was 99.4). JSON and YAML values are unchanged.
- The run rate and the task average share one interval when every task has the same number of trials. This changes the run-rate interval of two entries. Generated files no longer depend on the machine's locale.
- The publish schema accepts the split `versions` layout the runner writes ([fields](records/README.md#the-split-versions-layout)).
- A grading container that fails to start is no longer recorded as a grade. The runner exits 3, keeps the workspace and `sbp.mjs grade-saved` finishes the run ([SWE runner](harness/swebench/README.md)).
- Patches include edits to tracked files that match `.gitignore`, and `base_dirty` is false for a clean image that ships such files.
- `sbp.mjs gate --task` and `rerule --run-id` accept repeats. Other commands reject them.
- Records take `benchmark.name` from the task source. The guides name the [results file each suite needs](docs/guides/tasks.md#swe-rebench-tasks).
- Added [SWE-rebench conversion](docs/guides/tasks.md#swe-rebench-tasks) and the 44 task IDs.
- Count all [preregistered trials](records/SELECTION.md#planned-trials) and match baselines within each plan. [Issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) specifies five trials per task.
- Read harness commits from both record formats and report extension commits separately.
- Check documented Pi checkouts against the CI pin (#1). Three tests require the extension.
- Consolidated the guides, added a [benchmark diagram](docs/README.md) and put corrected results in the December study. Experiment tables now compare each pair with its baselines.
- Moved the [routing study](analysis/model-selector-routing/README.md) to `analysis/` and the [T3 guide](docs/guides/t3-runs.md) to `docs/guides/`.
- Removed obsolete command snapshots, two extension studies, the unused harness package file and eleven archive tags. Restored `archive/pi-orchestrator-mode/fixture-study-2026-11-29` at `9df5d62` to preserve cited commits.
- The SWE runner voids a Pi run whose session ends on a provider rate limit, usage limit or quota error (`ended on a provider limit`) and exits 2. `runner.ended_on` records how the session ended, and `sbp.mjs rerule` applies the verdict to saved runs, reading the session of the record's own attempt when a directory holds several. Published records are unchanged ([void runs](docs/guides/evaluation.md#void-runs)).

## [0.1.0] - 2026-12-08

Extracted Orchestrator-Bench from `pi-orchestrator-mode`. The first release included the Node.js harness, six suites, published records, blind judging, generated leaderboards and CI checks with and without Pi.

The [selection rules](records/SELECTION.md) count the latest grade of the first real attempt. The [December 8 corrections](docs/reports/2026-12-07-larger-tasks/README.md#errata-2026-12-08) document the effect on earlier results.
