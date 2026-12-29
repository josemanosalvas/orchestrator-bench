# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`sc63-astra-luna`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 3 of 17 runs, 17.6% [6.2, 41.0] (95% interval).
- Mean cost per run: $0.289.
- Time per run: median 375.1 s, mean 444.8 s.
- Ranked by judges: 3 sets (swe-rebench-pairs).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 17.6% | +0.0 pts [-17.6, 17.6] |
| Mean cost per task | $0.289 | $0.931 | −$0.641 [-0.921, -0.429] |

Judges prefer the pair in 0.0% [0.0, 65.8] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the confirmation (swe-rebench-astra63-sol62)

### Against gpt-6-luna max

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 17.6% | 11.8% | +5.9 pts [-11.8, 23.5] |
| Mean cost per task | $0.289 | $0.025 | +$0.264 [0.176, 0.371] |

Judges prefer the pair in 75.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
