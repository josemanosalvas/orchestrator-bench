# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-haiku55-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 trials per task.
- Resolved: 20 of 85 runs, 23.5% [7.1, 42.4] (95% interval).
- Mean cost per run: $0.313.
- Time per run: median 171.5 s, mean 312.8 s.
- Ranked by judges: 3 sets (swe-rebench-opus56-haiku55), 2 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [0.0, 23.5] |
| Mean cost per task | $0.313 | $0.554 | −$0.241 [-0.356, -0.152] |

Judges prefer the pair in 25.0% [0.0, 50.0] of judgements (3 sets, swe-rebench-opus56-haiku55).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-opus56-haiku55)

### Against claude-haiku-5-5 medium

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [-5.9, 28.2] |
| Mean cost per task | $0.313 | $0.012 | +$0.300 [0.220, 0.422] |

Judges prefer the pair in 100.0% [34.2, 100.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
