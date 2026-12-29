# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-astra-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 6 of 14 runs, 42.9% [21.4, 67.4] (95% interval).
- Mean cost per run: $0.744.
- Time per run: median 190.1 s, mean 241.9 s.
- Ranked by judges: 5 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 42.9% | 45.7% | −2.9 pts [-22.9, 18.6] |
| Mean cost per task | $0.744 | $1.392 | −$0.648 [-1.030, -0.321] |

Judges prefer the pair in 5.0% [0.0, 15.0] of judgements (5 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the confirmation (swe-rebench-astra63-sol62)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
