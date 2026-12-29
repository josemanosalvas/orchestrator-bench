# SWE-rebench, post-hoc varying subset (14 tasks): claude-opus-5-6 high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-high-haiku55-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 4 to 5 trials (median 5) per task.
- Resolved: 37 of 69 runs, 53.6% [30.4, 76.8] (95% interval).
- Task average: 54.3% [31.4, 77.1].
- Mean cost per run: $0.429.
- Time per run: median 205.6 s, mean 385.5 s.
- Ranked by judges: 8 sets (swe-rebench-opus56-haiku55), 6 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 69 | 70 | — |
| Resolved | 54.3% | 48.6% | +5.7 pts [-5.7, 20.0] |
| Mean cost per task | $0.437 | $0.665 | −$0.227 [-0.379, -0.098] |

Judges prefer the pair in 9.4% [0.0, 21.9] of judgements (8 sets, swe-rebench-opus56-haiku55).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-opus56-haiku55)

### Against claude-haiku-5-5 medium

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 69 | 70 | — |
| Resolved | 54.3% | 35.7% | +18.6 pts [-1.4, 41.4] |
| Mean cost per task | $0.437 | $0.016 | +$0.421 [0.251, 0.625] |

Judges prefer the pair in 91.7% [75.0, 100.0] of judgements (6 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
