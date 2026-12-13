# Documentation

The [root README](../README.md) says what the benchmark asks and shows the main results. This page lists the rest.

## Guides

| Page | Read it to |
|---|---|
| [Quickstart](guides/quickstart.md) | Run the tests, rebuild the leaderboard, and run a configuration offline, then see what a real run needs. |
| [Evaluation](guides/evaluation.md) | Know how a run is graded, which runs are void, what the judged score is, and how the benchmark relates to others. |
| [Tasks](guides/tasks.md) | See the suites, their sources and versions, the task format, how to add a task source, and what may not be committed. |
| [Configurations](guides/configurations.md) | Define a configuration, add it to the leaderboard, and check a submission against the checklist. |
| [Records](guides/records.md) | Find your way in the published run records and verify them. |
| [Judging](guides/judging.md) | Understand the blind judged score. |
| [T3 runs](guides/t3-runs.md) | Run a Claude Code or Antigravity cell through T3 Code, driven by a caller agent. |

## Results

| Page | What it holds |
|---|---|
| [Leaderboard](leaderboard.md) | The generated leaderboard: ranked and partial-coverage tables for every suite, pair-versus-single comparisons, flags. |
| [Results page](../site/index.html) | The same numbers as one self-contained HTML page with charts: the leaderboard of each suite, every pair-versus-single difference with its interval, cost against resolved rate, and each trial of each task. Open the file in a browser. |
| [Limitations](limitations.md) | How to read the tables, and the limitations that apply to every row. |
| [Report of 2026-11-29](reports/2026-11-29-fixture-study/README.md) | The first study, on four small fixtures. |
| [Report of 2026-12-07](reports/2026-12-07-larger-tasks/README.md) | The study on SWE-bench Pro, SWE-rebench and ProgramBench tasks, with errata of 2026-12-08. |
| [Model-selector routing](../analysis/model-selector-routing/README.md) | A study that asks whether a model that reads only a task's text can tell which tasks need the strong model, and scores a routed policy against the existing records. It is in this repository because it uses the records to ask which tasks need the large model at all. |

## Reference pages elsewhere in the repository

| Page | What it holds |
|---|---|
| [analysis/README.md](../analysis/README.md) | The statistics, coverage and ranking rule, and the flags. |
| [records/README.md](../records/README.md) | Every record schema, field and transformation. |
| [records/SELECTION.md](../records/SELECTION.md) | Which records the numbers count. |
| [experiments/README.md](../experiments/README.md) | The layout of an experiment entry. |
| [analysis/judging/README.md](../analysis/judging/README.md) | How the blind councils worked. |
| [harness/swebench/README.md](../harness/swebench/README.md), [harness/programbench/README.md](../harness/programbench/README.md) | How to run each kind of cell. |
