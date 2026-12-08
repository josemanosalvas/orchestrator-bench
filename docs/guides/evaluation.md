# How a run is graded

A **run** is one agent session on one task, made with one configuration. A **trial** is one counted run of a configuration on a task. This page says how a run turns into "resolved" or "not resolved", which runs do not count, and what the judged score is. The statistics built on top are in [analysis/README.md](../../analysis/README.md#statistics) and the rule that says which rows count is [records/SELECTION.md](../../records/SELECTION.md). Terms used below that the scripts call something else: a run is a "cell" in the scripts, a configuration's definition is an "arm", a run that does not count is "void", and a run made from a harness checkout with uncommitted changes is "dirty".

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

The leaderboard counts one attempt per run id (a regrade of the same session replaces the earlier grade; a rerun after an infrastructure failure replaces the failure; of two real attempts the first counts), drops void runs, keeps failed runs, and sets aside outcome-dependent runs: a run does not count toward a statistic if the decision to make it, or the choice of its task set, depended on outcomes that statistic includes. It filters nothing else: not the dirty flag, not the commit, not the number of trials. Every set-aside row stays in the records, and the leaderboard lists the counts per suite. The rule is [records/SELECTION.md](../../records/SELECTION.md), implemented once in [`analysis/lib/selection.mjs`](../../analysis/lib/selection.mjs).

## Statistics

Each run is one attempt (pass@1). Repeated runs of a task are trials and are reported as run: the leaderboard never takes the best of several. Repeats count only when the decision to make them did not depend on the outcomes being measured; repeats made only where earlier runs failed, or a task subset chosen from results, are counted separately or flagged. The resolved rate is given over runs and averaged over tasks, with a 95% interval that resamples tasks, so that the trials of one task stay together. A pair is compared with its planner alone and its executor alone on the tasks both ran, paired by task. The target for new entries is five trials per task, which is Terminal-Bench's minimum. Entries with fewer, with unequal trials, or with fewer than 20 tasks carry a flag. [analysis/README.md](../../analysis/README.md#statistics) defines all of it.

## Cost

Cost is an estimate: the tokens of each model request, priced at list prices from [`harness/config/prices.json`](../../harness/config/prices.json) (or [`harness/swebench/prices.json`](../../harness/swebench/prices.json) for the SWE-bench Pro style suites, which price request by request so that long-input prices apply). A model without a list price of its own is priced as another model, and the `price assumed` flag says so.

## The judged score

Resolved is a pass or fail on the tests. The judged score measures the patch itself. A panel of models scored each set of candidate patches for the same task without knowing which configuration wrote which, on a scale of 0 to 10 for correctness, scope, fit, readability, tests and overall (and completeness for the long tasks). The leaderboard shows the median overall score of a run across the judgements of its set, averaged over the sets the configuration appears in, with the number of sets. Only runs that resolved the task are judged, and scores from different judging units are not on one scale. [judging.md](judging.md) points to the details, and the flags say when a row has no judged score or few.

## Relation to other benchmarks

- **SWE-bench.** A task is resolved when the task's own tests pass, graded in the task's container, with one attempt per task. The repository layout and the `experiments` entries (a directory per entry named by date and configuration, with a metadata file, a README and a results file) follow its `experiments` repository, and the submission checklist is adapted from it. The unit differs: a configuration, not a model and an agent, with the planner and the executor as separate fields.
- **SWE-bench Pro.** Its V2 tasks are the main task source, and the grader replays the patch in a fresh container of the task image and runs `tests/test.sh` unchanged, as its locked protocol does. Here the agent runs on the host with network access, and only the commands it runs through `sbx` are offline. Grading uses local Docker, not Modal. [harness/swebench/README.md](../../harness/swebench/README.md) lists every difference.
- **Terminal-Bench and Harbor.** The target of five trials per task comes from Terminal-Bench. New tasks use the Harbor task directory. The runner, the records and the leaderboard are this repository's own, and no result here is a Terminal-Bench or Harbor result.
- **Aider.** Its leaderboard has rows for an architect model paired with an editor model, and shows cost beside accuracy. A pair is one row here too.
- **Inspect.** A reference for per-role usage and clustered intervals. No Inspect code is used.

[THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) lists each upstream and its licence.
