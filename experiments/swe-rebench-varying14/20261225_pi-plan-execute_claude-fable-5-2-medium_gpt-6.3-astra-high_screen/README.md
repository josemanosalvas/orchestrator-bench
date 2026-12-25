# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-fable-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 9 of 14 runs, 64.3% [38.8, 83.7] (95% interval).
- Mean cost per run: $1.133.
- Time per run: median 180.2 s, mean 234.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 3.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### Against gpt-6.3-astra high

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 64.3% | 57.1% | +7.1 pts [-21.4, 35.7] |
| Mean cost per task | $1.133 | $1.280 | −$0.147 [-0.381, 0.090] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
