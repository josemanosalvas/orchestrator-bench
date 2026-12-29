# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra low → gpt-6.2-sol low

Pi + plan-execute extension (loop on) · [`mix-astra-low-sol-low`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 2 trials per task.
- Resolved: 9 of 28 runs, 32.1% [10.7, 57.1] (95% interval).
- Mean cost per run: $0.198.
- Time per run: median 121.3 s, mean 156.3 s.
- Ranked by judges: 5 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra low

No single-model configuration of gpt-6.3-astra at low in pi ran in this suite.

Excluded alternatives

- 20261225_pi_gpt-6.3-astra-high (same model at high, not low)

### Against gpt-6.2-sol low

| 14 shared tasks | Pair | [Baseline](../20261226_pi_gpt-6.2-sol-low_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 28 | — |
| Resolved | 32.1% | 46.4% | −14.3 pts [-35.7, 3.6] |
| Mean cost per task | $0.198 | $0.111 | +$0.087 [0.063, 0.110] |

Judges prefer the pair in 40.0% [0.0, 80.0] of judgements (5 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
