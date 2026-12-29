# SWE-rebench: gpt-6.3-astra low → gpt-6.2-sol low

Pi + plan-execute extension (loop on) · [`mix-astra-low-sol-low`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 32 of 68 runs, 47.1% [31.9, 62.3] (95% interval).
- Task average: 51.1% [37.5, 65.9].
- Mean cost per run: $0.196.
- Time per run: median 115.3 s, mean 156.3 s.
- Ranked by judges: 23 sets (swe-rebench-pairs).
- Leaderboard: ranked 28 of 32 by task-average resolution rate.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.2-sol low

| 44 shared tasks | Pair | [Baseline](../20261226_pi_gpt-6.2-sol-low_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 68 | 68 | — |
| Resolved | 51.1% | 55.7% | −4.5 pts [-12.5, 1.1] |
| Mean cost per task | $0.201 | $0.093 | +$0.108 [0.083, 0.136] |

Judges prefer the pair in 41.3% [25.0, 57.6] of judgements (23 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

### Against gpt-6.3-astra low

No single-model configuration of gpt-6.3-astra at low in pi ran in this suite.

Excluded alternatives

- 20261225_pi_gpt-6.3-astra-high (same model at high, not low)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
