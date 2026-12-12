# Limitations

## How to read the tables

The [leaderboard](leaderboard.md) ranks configurations that completed the full task set. Compare partial results only when the task sets match.

For a pair and a single model, use the difference on their common tasks. The 95% interval accounts for repeated trials on each task. If it includes zero, the data leave the direction of the difference uncertain. The interval cannot explain why the results differ.

## Known limitations

### Task selection and trial counts

- In version 0.1.0, every ranked HARD-51 configuration fell short of five trials per task. With unequal trial counts, the overall run rate gives more weight to tasks with more trials.
- Suites of three to six tasks give wide intervals. In three small suites, most or all configurations solved every task.
- The 17 SWE-rebench tasks used for Fable were the ones all three original configurations missed on their first attempt. Those results apply only to that subset.
- Models may have seen public tasks during training. The [December 7 report](reports/2026-12-07-larger-tasks/README.md) describes models reproducing reference comments. The public records cannot verify that count or measure contamination.

### Cost and patch quality

Costs use list prices. Antigravity estimates use substitute model prices and omit cache writes because the logs lack those counts.

Only resolved runs qualify for judging. Check the number of judged sets and compare scores within the same panel and round. The records include hashes of judge replies.

### Reproducing runs

Every ranked HARD-51 configuration in version 0.1.0 used a harness with [uncommitted changes](../records/README.md#what-versionsrepodirty-true-means). One machine's changes were lost. A commit alone cannot reproduce those runs.

Tests check schemas and manifests. The private archive contains the patches and transcripts needed to regrade runs. The maintainer must import [outside results](guides/configurations.md) before publication.

### Scope

Most pairs used Pi's plan-execute extension. The [planner rarely reviewed the work](reports/2026-12-07-larger-tasks/README.md#why). The study did not test [mandatory final review](reports/2026-12-07-larger-tasks/README.md#limits).

The [SWE-bench Pro protocol](../harness/swebench/README.md#differences-from-the-benchmarks-locked-protocol) differs in network access, grading and time limits. Agents can use the host network. The harness counts web calls and voids ProgramBench runs that use them.

[Task formats](guides/tasks.md) vary. Long tasks lack Harbor's `environment/` and `solution/` directories, sessions add a scripted user, and fixtures use a custom grader.
