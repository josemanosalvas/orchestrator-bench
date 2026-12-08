# Limitations

Read this page before you quote a number from the [leaderboard](leaderboard.md) or the results block of the [root README](../README.md).

## How to read the tables

- Only a configuration that ran every task of a suite is ranked. A rank is not a difference: compare the intervals, which are clustered by task.
- A pair-versus-single difference is computed on the tasks both sides ran, paired by task. An interval that includes zero does not show that the two are equal. The suites are small, and the intervals are wide.
- The counts in the results block state what the intervals exclude, and nothing more. They do not say why a pair did better or worse.
- Every row carries flags, and the [limitations](#known-limitations) below apply to every row.

## Known limitations

- **Uncommitted harness changes.** The `dirty N%` flag marks runs made from a harness checkout with uncommitted changes. Such a run cannot be reproduced exactly from its commit, and for one of the two machines that made the runs the changes were not kept ([records/README.md](../records/README.md#what-versionsrepodirty-true-means)). In the records of version 0.1.0, every ranked configuration of the main suite is flagged this way.
- **Few trials.** Five trials per task is the target for new entries. In the records of version 0.1.0 no ranked configuration of the main suite reaches it, and some tasks have more trials than others (`unequal trials`), which makes the run share and the task average differ.
- **Small suites.** Several suites have between 3 and 6 tasks. A rate over so few tasks has a wide interval, and in three of those suites most or all rows resolve every task, which does not separate the configurations.
- **Chosen subsets.** The partial-coverage rows ran subsets that are not comparable with ranked rows. In SWE-rebench, the subset the Fable configurations ran is the tasks that none of the three ranked configurations resolved in its first run, so it was drawn from results ([leaderboard.md](leaderboard.md), "Task sets"). A difference measured on such a subset is not evidence about the whole suite.
- **Known tasks.** SWE-bench Pro's public tasks are open-source repositories, and a model may have seen them. The 2026-12-07 report counts tasks on which a model reproduced reference-fix comments from memory; its errata say that count cannot be derived from the published records. Contamination is not measured here.
- **Assumed prices.** Costs are estimates at list prices, not billed amounts. One scaffold, Antigravity, has a price assumed for its models and logs without cache-write counts, which the `price assumed` flag marks.
- **Judged quality.** The judges are models. Scores from different judging units are not on one scale, and each score is the mean over the sets judged, so the number of sets matters. The judges' replies are not published, only their hashes.
- **One pair design.** Most pair rows are the plan-execute extension for Pi, in which, according to [the 2026-12-07 report](reports/2026-12-07-larger-tasks/README.md#why), the planner plans once and the executor works unsupervised; a pair with a required final review is untested ([Limits](reports/2026-12-07-larger-tasks/README.md#limits)). The results say nothing about other ways to build a pair.
- **Differences from the SWE-bench Pro protocol.** The agent has network access on the host, grading is local, and time budgets differ ([harness/swebench/README.md](../harness/swebench/README.md#differences-from-the-benchmarks-locked-protocol)). Web tool calls are counted and a run that used one in ProgramBench is void.
- **Records cannot be rebuilt from this repository.** The publish script reads a private archive of raw run data. The tests check the records against their schemas and manifests, not against the runs. Patches and transcripts are not published, so a third party cannot re-grade a run.
- **No outside submissions yet.** There is no pipeline for records made by someone else. The archive layout the publish script reads is fixed, so a new entry goes through the maintainer ([guides/configurations.md](guides/configurations.md)).
- **Tasks that are not yet in the Harbor format.** The long tasks have the files of a Harbor task but no `environment/` or `solution/` directory, the session tasks add a scripted user, and the fixtures use their own format ([guides/tasks.md](guides/tasks.md)).
