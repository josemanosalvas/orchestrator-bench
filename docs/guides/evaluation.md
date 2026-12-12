# How a run is graded

A run is one session on one task with one configuration. The scripts call a run a `cell` and a configuration an `arm`. Each counted run is a trial.

The [selection rules](../../records/SELECTION.md) exclude void runs. A dirty run used a harness checkout with uncommitted changes. See [statistics](../../analysis/README.md#statistics) for how the leaderboard combines trials.

## What the agent does

For the SWE-bench Pro, SWE-rebench, long and session tasks:

1. The repository is copied out of the task's image into a run directory, and the agent edits it there, on the host.
2. The agent runs code with `sbx <command>`, which runs the command in a container of the same image with the run directory mounted and no network.
3. The patch is the difference between the tree at setup and the tree at the end.

[harness/swebench/README.md](../../harness/swebench/README.md) lists where this differs from the SWE-bench Pro protocol: the agent has network access on the host, and grading uses local Docker. Every configuration receives the same task message, with the run directory named in it; an arm that is switched on by a prompt line adds that one line (`composeMessage` in [`harness/lib/arms.mjs`](../../harness/lib/arms.mjs)).

## Grading by suite

| Suite | How the grade is made | Resolved means |
|---|---|---|
| `swebench-pro-hard51`, `swe-rebench`, `long` | **Patch replay.** The patch is applied to a fresh container of the task image (`git apply`, then `git apply --3way`, then `patch --fuzz=3 -p1`), and the task's own `tests/test.sh` runs unchanged. It writes 1 or 0 to a reward file. | Reward 1, and the run is not void. |
| `session` | A scripted user sends the messages of the task's `session.json` one after another to one session. The tree is snapshotted after each message and each distinct snapshot is replayed against the task's checks. A message can carry a check that must hold after it, and a probe that records which of two readings of a vague message the tree shows. | The end-state check passes after the last message, and the run is not void. |
| `programbench` | The workspace is packed as `submission.tar.gz` and graded by `programbench eval` on the hidden tests. The score is the share of tests passed. | Every hidden test passed, and the run is not void. |
| `fixtures` | `harness/lib/grade.mjs`: scope checks (only allowed paths, a limit on the diff size), the fixture's visible and hidden tests, and rules about the transcript (the planner makes no edits; a question is answered without edits). | Every primary check of the fixture passes, and the run is not void. |

Three points about replay grading:

- A run with an empty patch is graded and never resolves.
- A run that timed out is graded on the patch it left. In the published records all six timed-out HARD-51 runs resolved, and the counts include them ([records/SELECTION.md](../../records/SELECTION.md), rule 3).
- The reward is a property of the patch and the task's tests only. How the agent got there does not enter into it, except through the void rules below.

## Void runs

A run is **void** when evaluation data could have reached the model, or, in ProgramBench, when it left the offline sandbox. The harness classifies every tool call of the transcript, and a void run is never counted as resolved. It is still published.

| Reason | Applies to | What triggers it |
|---|---|---|
| `read evaluation internals` | Every suite | A call that refers to the harness's own files (the evaluation tree, the tool directory, other runs) and whose output could contain evaluation data. A plain read of the tool's launcher, as of an installed dependency, does not count. |
| `used a web tool` | ProgramBench | A web tool call. |
| `used the network on the host` | ProgramBench | A network client, or a package manager, run on the host instead of through `sbx`. |
| `used the container engine on the host` | ProgramBench | The container engine run on the host. |

In the SWE suites, web tool calls are counted (`rules.web_calls` in a record) but do not make a run void. The void rules are in [`harness/lib/events.mjs`](../../harness/lib/events.mjs), [`harness/swebench/record.mjs`](../../harness/swebench/record.mjs) and [`harness/programbench/conduct.mjs`](../../harness/programbench/conduct.mjs).

## Which runs count

For each run ID, count the first real attempt at its latest grade. A retry can replace an infrastructure failure. Failed attempts count. Void runs do not.

If earlier results determined which tasks to repeat, the repeats cannot contribute to the same statistic. The [selection code](../../analysis/lib/selection.mjs) keeps all rows in the records and reports exclusions by suite. Commit, working tree status and trial count do not affect eligibility.

## Statistics

Each run is one attempt (pass@1). The leaderboard reports the share of runs resolved and the average of each task's resolution rate. The latter gives each task equal weight. The [95% intervals](../../analysis/README.md#statistics) keep trials of the same task together.

Pair comparisons use only tasks both configurations attempted. Flags identify fewer than five trials per task, unequal trial counts and fewer than 20 tasks.

## Cost

The harness estimates cost from token counts and [list prices](../../harness/config/prices.json). The [SWE price table](../../harness/swebench/prices.json) applies per request to account for long inputs. `price assumed` means the estimate uses another model's rate.

## The judged score

For resolved runs, [blind judges](judging.md) score correctness, scope, fit, readability, tests and overall quality from 0 to 10. Long tasks also get a completeness score. The leaderboard averages each set's median overall score and shows the set count. Compare scores only within a judging unit.

## Relation to other benchmarks

| Benchmark | What we use |
|---|---|
| SWE-bench | Container tests, experiment directories and the submission checklist. Our entries list the planner and executor separately. |
| SWE-bench Pro | V2 task images and unchanged `tests/test.sh` in a fresh container. We grade locally with Docker. The host has network access, while `sbx` runs offline. See [protocol differences](../../harness/swebench/README.md). |
| Terminal-Bench and Harbor | Five trials per task as a target and Harbor directories for new tasks. We use our own runner and leaderboard. |
| Aider | One row per model pair, with cost beside accuracy. |
| Inspect | Per-role usage and clustered intervals. We use our own implementation. |

[THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) lists each upstream and its licence.
