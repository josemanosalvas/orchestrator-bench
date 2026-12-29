# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-astra-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $0.595.
- Time per run: median 168.3 s, mean 190 s.
- Ranked by judges: 1 set (swe-rebench-pairs).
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
| Resolved | 11.8% | 17.6% | −5.9 pts [-23.5, 11.8] |
| Mean cost per task | $0.595 | $0.931 | −$0.336 [-0.579, -0.176] |

Judges prefer the pair in 0.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the confirmation (swe-rebench-astra63-sol62)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
