# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 5 trials per task.
- Resolved: 44 of 70 runs, 62.9% [40.0, 84.3] (95% interval).
- Mean cost per run: $0.899.
- Time per run: median 184.6 s, mean 230.7 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 2.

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
| Trials | 70 | 70 | — |
| Resolved | 62.9% | 48.6% | +14.3 pts [-4.3, 35.7] |
| Mean cost per task | $0.899 | $0.665 | +$0.235 [0.121, 0.334] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-fable-pairs)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
