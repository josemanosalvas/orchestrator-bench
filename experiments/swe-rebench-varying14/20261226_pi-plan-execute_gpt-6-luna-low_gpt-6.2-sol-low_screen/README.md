# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6-luna low → gpt-6.2-sol low

Pi + plan-execute extension (loop on) · [`mix-luna-low-sol-low`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 2 trials per task.
- Resolved: 11 of 28 runs, 39.3% [14.3, 64.3] (95% interval).
- Mean cost per run: $0.109.
- Time per run: median 97.8 s, mean 182 s.
- Ranked by judges: 6 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6-luna low

No single-model configuration of gpt-6-luna at low in pi ran in this suite.

Excluded alternatives

- 20261224_pi_gpt-6-luna-max_screen (same model at max, not low)

### Against gpt-6.2-sol low

| 14 shared tasks | Pair | [Baseline](../20261226_pi_gpt-6.2-sol-low_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 28 | — |
| Resolved | 39.3% | 46.4% | −7.1 pts [-25.0, 7.1] |
| Mean cost per task | $0.109 | $0.111 | −$0.003 [-0.039, 0.033] |

Judges prefer the pair in 25.0% [4.2, 50.0] of judgements (6 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
