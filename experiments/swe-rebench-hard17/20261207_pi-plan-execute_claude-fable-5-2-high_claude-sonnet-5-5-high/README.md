# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 13/17 tasks, 1 trial per task.
- Resolved: 2 of 13 runs, 15.4% [4.3, 42.2] (95% interval).
- Mean cost per run: $1.811.
- Time per run: median 300.6 s, mean 343.8 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- 13 of 13 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 13 shared tasks | Pair | [Baseline](../20261207_pi_claude-fable-5-2-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 13 | 13 | — |
| Resolved | 15.4% | 7.7% | +7.7 pts [0.0, 23.1] |
| Mean cost per task | $1.811 | $1.334 | +$0.476 [0.234, 0.799] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- single ran only the tasks on which base-pi-fable-medium did not resolve its run 1
- pair ran only the tasks on which ext-pi-fable-medium-sonnet-high did not resolve its run 1

### Against the executor alone

No match for claude-sonnet-5-5 at high, alone, in pi. No single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
