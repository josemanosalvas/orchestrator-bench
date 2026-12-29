# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6-luna low → gpt-6.2-sol low

Pi + plan-execute extension (loop on) · [`mix-luna-low-sol-low`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 3 of 28 runs, 10.7% [0.0, 27.6] (95% interval).
- Task average: 11.8% [0.0, 29.4].
- Mean cost per run: $0.078.
- Time per run: median 90.3 s, mean 136.4 s.
- Ranked by judges: 1 set (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6-luna low

No single-model configuration of gpt-6-luna at low in pi ran in this suite.

Excluded alternatives

- 20261224_pi_gpt-6-luna-max_screen (same model at max, not low)

### Against gpt-6.2-sol low

| 17 shared tasks | Pair | [Baseline](../20261226_pi_gpt-6.2-sol-low_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 28 | — |
| Resolved | 11.8% | 8.8% | +2.9 pts [-14.7, 20.6] |
| Mean cost per task | $0.084 | $0.079 | +$0.005 [-0.022, 0.028] |

Judges prefer the pair in 25.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
