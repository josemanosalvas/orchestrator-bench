# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`screen-opus56-high-luna6-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 8 of 28 runs, 28.6% [7.1, 53.3] (95% interval).
- Task average: 23.5% [5.9, 47.1].
- Mean cost per run: $0.404.
- Time per run: median 453.5 s, mean 645.7 s.
- Ranked by judges: 3 sets (swe-rebench-pairs), 2 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [-2.4, 28.2] |
| Mean cost per task | $0.452 | $0.554 | −$0.102 [-0.376, 0.149] |

Judges prefer the pair in 0.0% [0.0, 65.8] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 2 sets of swe-rebench-pairs-neon (pair preferred 50.0%)
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-opus56-luna6-screen)

### Against gpt-6-luna max

| 17 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6-luna-max_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 17 | — |
| Resolved | 23.5% | 11.8% | +11.8 pts [-11.8, 35.3] |
| Mean cost per task | $0.452 | $0.025 | +$0.427 [0.267, 0.644] |

Judges prefer the pair in 100.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from sc63-luna, specified by the pair's plan (swe-rebench-opus56-luna6-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
