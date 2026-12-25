# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-5 high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi`](../../../harness/config/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 3 of 32 runs, 9.4% [0.0, 23.5] (95% interval).
- Task average: 8.8% [0.0, 23.5].
- Mean cost per run: $0.532.
- Time per run: median 139.2 s, mean 209.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Set aside as outcome-dependent, 17 runs: its outcome was one of those that chose this post-hoc subset.

## Limitations

- 17 of 32 counted runs ran from a harness checkout with uncommitted changes.
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 32 | 17 | — |
| Resolved | 8.8% | 5.9% | +2.9 pts [-14.7, 20.6] |
| Mean cost per task | $0.575 | $0.418 | +$0.158 [0.072, 0.275] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 53% of runs, single 100%
- baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is

### Against claude-sonnet-5-5 medium

No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
