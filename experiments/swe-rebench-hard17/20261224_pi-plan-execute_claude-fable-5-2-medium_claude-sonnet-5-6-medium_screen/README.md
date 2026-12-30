# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet56-medium-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 3 of 17 runs, 17.6% [6.2, 41.0] (95% interval).
- Mean cost per run: $0.469.
- Time per run: median 97.4 s, mean 141.3 s.
- Ranked by judges: 3 sets (swe-rebench-fable-sonnet56).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 84 | — |
| Resolved | 17.6% | 21.2% | −3.5 pts [-12.9, 3.5] |
| Mean cost per task | $0.469 | $0.445 | +$0.023 [-0.110, 0.139] |

Judges prefer the pair in 100.0% [43.9, 100.0] of judgements (3 sets, swe-rebench-fable-sonnet56).

- shell allowlist: on for the pair's planner, never for a single model
- judged (swe-rebench-fable-sonnet56): in 3 of 3 sets the baseline's patch is from another batch of its configuration
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### Against claude-sonnet-5-6 medium

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 14.1% | +3.5 pts [-16.5, 23.5] |
| Mean cost per task | $0.469 | $0.190 | +$0.278 [0.213, 0.359] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-sonnet56-medium, of the entry's 88, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
