# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet56-medium-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 8 of 14 runs, 57.1% [32.6, 78.6] (95% interval).
- Mean cost per run: $0.561.
- Time per run: median 157 s, mean 170.7 s.
- Ranked by judges: 6 sets (swe-rebench-fable-sonnet56).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### Against claude-sonnet-5-6 medium

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 57.1% | 47.1% | +10.0 pts [-7.1, 32.9] |
| Mean cost per task | $0.561 | $0.238 | +$0.323 [0.179, 0.498] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-sonnet56-medium, of the entry's 74, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
