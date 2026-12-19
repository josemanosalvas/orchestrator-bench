# How a run is graded

A run (`cell`) gives one configuration (`arm`) one attempt at a task. Each eligible run counts as a trial. [Selection rules](../../records/SELECTION.md) determine which grade counts after retries or regrading.

## Grading by suite

| Suite | Grader | Pass condition |
|---|---|---|
| SWE-bench Pro, SWE-rebench, long | Replay the patch in a fresh container and run the original `tests/test.sh`. | Reward of 1 |
| Session | Send the messages in `session.json` to one session. Check each distinct workspace snapshot. | Final state passes after the last message |
| ProgramBench | Run `programbench eval` on `submission.tar.gz`. | All hidden tests pass |
| Fixtures | Check allowed paths, diff size, tests and transcript rules. | All primary checks pass |

### Patch replay

The [SWE runner](../../harness/swebench/README.md) sends the same task text to each arm, with the run path and any [activation line](../../harness/lib/arms.mjs). It tries `git apply`, then `git apply --3way`, then `patch --fuzz=3 -p1`. Empty patches fail. Timeouts keep their final patch. All six HARD-51 timeouts passed.

Session tasks can attach a check to a turn or probe how the agent interpreted an ambiguous request. Fixture rules can require a read-only planner or an answer without edits.

## Void runs

The harness retains void runs in the records and excludes them from results. Always check `void` before reading `resolved`. ProgramBench preserves the grader's original verdict.

- [All suites](../../harness/lib/events.mjs) void runs that could expose evaluation files or other runs. Reading a tool launcher or installed dependency alone is allowed.
- [ProgramBench](../../harness/programbench/conduct.mjs) also voids web tool calls and host use of network clients, package managers or the container engine.
- [SWE suites](../../harness/swebench/record.mjs) count web calls in `rules.web_calls` without voiding the run.
- [SWE suites](../../harness/swebench/record.mjs) void a Pi run whose session ends on a provider rate limit, usage limit or quota error. `runner.ended_on` records it, and `sbp.mjs rerule` applies it to saved runs. Session and ProgramBench records do not yet.

## The judged score

[Blind judges](../../analysis/judging/README.md) score passing patches from 0 to 10 for correctness, scope, fit, readability, tests and overall quality. Long tasks also include completeness. The [leaderboard](../../analysis/README.md#statistics) averages the median overall score for each set. Entries without scores carry the `not judged` flag.
