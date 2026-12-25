# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 9 of 14 runs, 64.3% [38.8, 83.7] (95% interval).
- Mean cost per run: $0.889.
- Time per run: median 191.8 s, mean 411.3 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### Against claude-opus-5-6 high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 64.3% | 48.6% | +15.7 pts [-4.3, 40.0] |
| Mean cost per task | $0.889 | $0.665 | +$0.225 [0.007, 0.425] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
