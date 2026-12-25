# SWE-bench Pro, HARD-51: claude-opus-5-5 high → claude-sonnet-5-5 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-xhigh`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 5/51 tasks, 1 trial per task.
- Resolved: 5 of 5 runs, 100.0% [56.6, 100.0] (95% interval).
- Mean cost per run: $0.885.
- Time per run: median 426.1 s, mean 567.8 s.
- Leaderboard: not ranked: it ran 5/51 tasks (task set C). Estimated on all 51: ≈92.3% [87.3, 99.0], about place 4 of the 9 ranked.

## Limitations

- 4 of 5 counted runs ran from a harness checkout with uncommitted changes.
- No judge scores.
- Ran 5/51 tasks: the rate on all 51 is estimated from the 9 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 5 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 5 | 15 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-43.4, 43.4] |
| Mean cost per task | $0.885 | $0.794 | +$0.091 [-0.015, 0.220] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 80% of runs, single 100%

### Against claude-sonnet-5-5 xhigh

| 5 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 5 | 5 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-43.4, 43.4] |
| Mean cost per task | $0.885 | $0.696 | +$0.189 [-0.098, 0.431] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
