# SWE-bench Pro, HARD-51: claude-opus-5-5 medium → claude-sonnet-5-5 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-opus-medium-sonnet-xhigh`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 5/51 tasks, 1 trial per task.
- Resolved: 4 of 5 runs, 80.0% [37.6, 96.4] (95% interval).
- Mean cost per run: $0.658.
- Time per run: median 331.3 s, mean 457.4 s.
- Leaderboard: not ranked: it ran 5/51 tasks (task set C). Estimated on all 51: ≈86.2% [47.9, 97.7], about place 6 of the 9 ranked.

## Limitations

- 4 of 5 counted runs ran from a harness checkout with uncommitted changes.
- No judge scores.
- Ran 5/51 tasks: the rate on all 51 is estimated from the 9 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 medium, its better model

| 5 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 5 | 5 | — |
| Resolved | 80.0% | 100.0% | −20.0 pts [-60.0, 0.0] |
| Mean cost per task | $0.658 | $0.459 | +$0.199 [0.087, 0.334] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 80% of runs, single 53%

### Against claude-sonnet-5-5 xhigh

| 5 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 5 | 5 | — |
| Resolved | 80.0% | 100.0% | −20.0 pts [-60.0, 0.0] |
| Mean cost per task | $0.658 | $0.696 | −$0.038 [-0.331, 0.133] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
