# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus56-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 5 trials per task.
- Resolved: 20 of 85 runs, 23.5% [7.1, 42.4] (95% interval).
- Mean cost per run: $0.776.
- Time per run: median 135.8 s, mean 196.7 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Retried infrastructure failures: 2.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 84 | — |
| Resolved | 23.5% | 21.2% | +2.4 pts [-4.7, 9.4] |
| Mean cost per task | $0.776 | $0.445 | +$0.331 [0.273, 0.385] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 118, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-pairs)

### Against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 85 | — |
| Resolved | 23.5% | 12.9% | +10.6 pts [-9.4, 31.8] |
| Mean cost per task | $0.776 | $0.554 | +$0.222 [0.118, 0.309] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-fable-pairs)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
