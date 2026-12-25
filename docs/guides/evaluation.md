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

The [SWE runner](../../harness/swebench/README.md) sends the same task text to each arm, with the run path and any [activation line](../../harness/lib/arms.mjs). It tries `git apply`, then `git apply --3way`, then `patch --fuzz=3 -p1`. Empty patches fail. Timeouts keep their final patch.

Session tasks can attach a check to a turn or probe how the agent interpreted an ambiguous request. Fixture rules can require a read-only planner or an answer without edits.

### Long tasks

A long task passes when its tests pass, `completeness.py` finds no site left to change and `requirements.py` finds no broken requirement. The third check covers what the instructions state and the other two miss, such as unchanged error texts. For NodeBB it [runs the old and new scripts](../../tasks/long/instance_NodeBB__NodeBB-long-async-upgrades/tests/replay.cjs) against the same stand-in database and compares what they did. The [tests](../../harness/swebench/test/long-requirements.test.mjs) hold a valid change and the known mistakes for each task. Add a case there when you change a check.

## Void runs

The harness retains void runs in the records and excludes them from results. Always check `void` before reading `resolved`. ProgramBench preserves the grader's original verdict.

- [All suites](../../harness/lib/events.mjs) void runs that could expose evaluation files or other runs. Reading a tool launcher or installed dependency alone is allowed.
- [ProgramBench](../../harness/programbench/conduct.mjs) also voids web tool calls and host use of network clients, package managers or the container engine.
- [SWE suites](../../harness/swebench/record.mjs) count web calls in `rules.web_calls` without voiding the run.
- [SWE suites](../../harness/swebench/record.mjs), session tasks and ProgramBench void a Pi run whose session ends on a provider rate limit, usage limit or quota error. `runner.ended_on` records it. `sbp.mjs rerule` and `pb.mjs rerule` apply it to saved runs.
- All suites void a Pi run that something outside killed, such as the system when memory runs out. `runner.signal` records the signal. A crash of Pi itself counts as a failure.

## Judge preference

[Blind judges](../../analysis/judging/README.md) see the passing patches of a task side by side and rank them without ties. The leaderboard reports how often they [prefer a pair's patch](../../analysis/README.md#judge-preference) to that of each model alone. Judges also score each patch from 0 to 10 for correctness, scope, fit, readability, tests and overall quality, plus completeness on long tasks. Those scores stay in the records and appear in no table. Entries without judgements carry the `not judged` flag.
