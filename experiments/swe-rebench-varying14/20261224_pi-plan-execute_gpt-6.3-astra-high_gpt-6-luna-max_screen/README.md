# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`sc63-astra-luna`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 5 of 14 runs, 35.7% [16.3, 61.2] (95% interval).
- Mean cost per run: $0.325.
- Time per run: median 436.3 s, mean 561.8 s.
- Ranked by judges: 7 sets (swe-rebench-pairs).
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
| Resolved | 35.7% | 45.7% | −10.0 pts [-35.7, 14.3] |
| Mean cost per task | $0.325 | $1.392 | −$1.067 [-1.599, -0.650] |

Judges prefer the pair in 0.0% [0.0, 49.0] of judgements (4 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from the confirmation (swe-rebench-astra63-sol62)

### Against gpt-6-luna max

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 35.7% | 28.6% | +7.1 pts [-14.3, 28.6] |
| Mean cost per task | $0.325 | $0.029 | +$0.296 [0.187, 0.420] |

Judges prefer the pair in 83.3% [75.0, 100.0] of judgements (3 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
