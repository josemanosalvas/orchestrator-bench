# SWE-rebench: claude-opus-5-6 xhigh → claude-opus-5-6 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-opus56-xhigh-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 5 of 8 runs, 62.5% [30.6, 86.3] (95% interval).
- Mean cost per run: $1.043.
- Time per run: median 614.1 s, mean 1296.5 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 71.4% | −14.3 pts [-42.9, 0.0] |
| Mean cost per task | $1.134 | $1.159 | −$0.025 [-0.334, 0.222] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against the executor alone

| 7 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 57.1% | 71.4% | −14.3 pts [-42.9, 0.0] |
| Mean cost per task | $1.134 | $1.159 | −$0.025 [-0.331, 0.216] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
