# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra low → gpt-6.2-sol low

Pi + plan-execute extension (loop on) · [`mix-astra-low-sol-low`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 3 of 28 runs, 10.7% [0.0, 26.9] (95% interval).
- Task average: 8.8% [0.0, 23.5].
- Mean cost per run: $0.176.
- Time per run: median 105 s, mean 135.5 s.
- Ranked by judges: 2 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra low

No single-model configuration of gpt-6.3-astra at low in pi ran in this suite.

Excluded alternatives

- 20261225_pi_gpt-6.3-astra-high (same model at high, not low)

### Against gpt-6.2-sol low

| 17 shared tasks | Pair | [Baseline](../20261226_pi_gpt-6.2-sol-low_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 28 | — |
| Resolved | 8.8% | 8.8% | +0.0 pts [-8.8, 8.8] |
| Mean cost per task | $0.181 | $0.079 | +$0.102 [0.070, 0.146] |

Judges prefer the pair in 50.0% [0.0, 100.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
