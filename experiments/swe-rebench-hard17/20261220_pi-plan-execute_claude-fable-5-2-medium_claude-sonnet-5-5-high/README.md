# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 3 to 4 trials (median 3) per task.
- Resolved: 11 of 53 runs, 20.8% [5.5, 40.0] (95% interval).
- Task average: 20.6% [2.9, 41.2].
- Mean cost per run: $0.619.
- Time per run: median 111.8 s, mean 190.4 s.
- Ranked by judges: 3 sets (swe-rebench-settings).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- 34 of 53 counted runs ran from a harness checkout with uncommitted changes.
- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 53 | 49 | — |
| Resolved | 20.6% | 13.7% | +6.9 pts [-2.0, 16.7] |
| Mean cost per task | $0.603 | $0.498 | +$0.105 [-0.024, 0.207] |

Judges prefer the pair in 88.9% [83.3, 100.0] of judgements (3 sets, swe-rebench-settings).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 64% of runs, single 69%
- baseline: only the 49 runs of base-pi-fable-medium, of the entry's 133, from outside any planned run, as the pair is

### Against claude-sonnet-5-5 high

No single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
