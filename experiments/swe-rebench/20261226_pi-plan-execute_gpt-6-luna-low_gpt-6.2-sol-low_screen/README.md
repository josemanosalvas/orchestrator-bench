# SWE-rebench: gpt-6-luna low → gpt-6.2-sol low

Pi + plan-execute extension (loop on) · [`mix-luna-low-sol-low`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 32 of 68 runs, 47.1% [32.4, 62.7] (95% interval).
- Task average: 51.1% [36.4, 65.9].
- Mean cost per run: $0.099.
- Time per run: median 105.2 s, mean 172.3 s.
- Ranked by judges: 22 sets (swe-rebench-pairs).
- Leaderboard: ranked 28 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.2-sol low

| 44 shared tasks | Pair | [Baseline](../20261226_pi_gpt-6.2-sol-low_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 68 | 68 | — |
| Resolved | 51.1% | 55.7% | −4.5 pts [-13.6, 4.5] |
| Mean cost per task | $0.099 | $0.093 | +$0.006 [-0.013, 0.023] |

Judges prefer the pair in 28.4% [15.9, 42.0] of judgements (22 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

### Against gpt-6-luna low

No single-model configuration of gpt-6-luna at low in pi ran in this suite.

Excluded alternatives

- 20261224_pi_gpt-6-luna-max_screen (same model at max, not low)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
