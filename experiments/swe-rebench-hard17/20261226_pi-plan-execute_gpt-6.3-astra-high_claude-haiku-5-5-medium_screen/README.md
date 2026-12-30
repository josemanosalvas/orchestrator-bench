# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-haiku-5-5 medium

Pi + plan-execute extension (loop on) · [`screen-astra63-high-haiku55-medium`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 4 of 28 runs, 14.3% [0.0, 31.0] (95% interval).
- Task average: 11.8% [0.0, 26.5].
- Mean cost per run: $0.258.
- Time per run: median 136.9 s, mean 225.4 s.
- Ranked by judges: 3 sets (swe-rebench-pairs), 2 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 85 | — |
| Resolved | 11.8% | 17.6% | −5.9 pts [-20.6, 5.9] |
| Mean cost per task | $0.261 | $0.931 | −$0.670 [-0.962, -0.453] |

Judges prefer the pair in 25.0% [0.0, 50.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 2 sets of swe-rebench-pairs-neon (pair preferred 0.0%)
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from base-pi-astra63-high, specified by the pair's plan (swe-rebench-astra63-haiku55-screen)

### Against claude-haiku-5-5 medium

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-haiku-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 28 | 85 | — |
| Resolved | 11.8% | 12.9% | −1.2 pts [-12.9, 10.6] |
| Mean cost per task | $0.261 | $0.012 | +$0.248 [0.184, 0.317] |

Judges prefer the pair in 100.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline from base-pi-haiku55-medium, specified by the pair's plan (swe-rebench-astra63-haiku55-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
