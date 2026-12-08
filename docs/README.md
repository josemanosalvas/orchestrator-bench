# Documentation

The [root README](../README.md) says what the benchmark asks and shows the results. These pages say how to use it.

## Guides

| Page | Read it to |
|---|---|
| [Quickstart](guides/quickstart.md) | Run the tests, rebuild the leaderboard, and run a configuration offline, then see what a real run needs. |
| [Evaluation](guides/evaluation.md) | Know how a run is graded: patch replay against the task's tests, what "resolved" means, which runs are void, and what the blind judged score is. |
| [Tasks](guides/tasks.md) | See the suites, their sources and versions, the task format, how to add a task source, and what may not be committed. |
| [Configurations](guides/configurations.md) | Define a configuration, add it to the leaderboard, and check a submission against the checklist. |
| [Records](guides/records.md) | Find your way in the published run records and verify them. |
| [Judging](guides/judging.md) | Understand the blind judged score. |
| [T3 runs](guides/t3-runs.md) | Run a Claude Code or Antigravity cell through T3 Code, driven by a caller agent. |

## Results and reports

| Page | What it holds |
|---|---|
| [leaderboard.md](leaderboard.md) | The generated leaderboard: ranked and partial-coverage tables for every suite, pair-versus-single comparisons, flags. |
| [reports/2026-11-29-fixture-study/](reports/2026-11-29-fixture-study/README.md) | The first study, on four small fixtures. |
| [reports/2026-12-07-larger-tasks/](reports/2026-12-07-larger-tasks/README.md) | The study on SWE-bench Pro, SWE-rebench and ProgramBench tasks, with errata of 2026-12-08. |

## Reference pages elsewhere in the repository

| Page | What it holds |
|---|---|
| [analysis/README.md](../analysis/README.md) | The statistics, coverage and ranking rule, and the flags. |
| [records/README.md](../records/README.md) | Every record schema, field and transformation. |
| [records/SELECTION.md](../records/SELECTION.md) | Which records the numbers count. |
| [experiments/README.md](../experiments/README.md) | The layout of an experiment entry. |
| [analysis/judging/README.md](../analysis/judging/README.md) | How the blind councils worked. |
| [harness/swebench/README.md](../harness/swebench/README.md), [harness/programbench/README.md](../harness/programbench/README.md) | How to run each kind of cell. |
| [analysis/model-selector-routing/README.md](../analysis/model-selector-routing/README.md) | The model-selector study. |
