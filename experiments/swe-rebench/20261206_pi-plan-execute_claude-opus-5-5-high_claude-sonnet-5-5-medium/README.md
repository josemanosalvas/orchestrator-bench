# SWE-rebench: claude-opus-5-5 high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi`](../../../harness/config/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 23 of 44 runs, 52.3% [37.9, 66.2] (95% interval).
- Mean cost per run: $0.597.
- Time per run: median 173.4 s, mean 287.2 s.
- Judged: 18 sets (swe-rebench).
- Leaderboard: ranked 10 of 11 by task-average resolution rate.
- Set aside as outcome-dependent, 17 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- 31 of 44 counted runs ran from a harness checkout with uncommitted changes.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 52.3% | 61.4% | −9.1 pts [-18.2, -2.3] |
| Mean cost per task | $0.597 | $0.537 | +$0.060 [-0.015, 0.123] |

Judges prefer the pair in 38.9% [22.2, 56.9] of judgements (18 sets, swe-rebench).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 70% of runs, single 68%
- baseline: only the 44 runs of base-pi, of the entry's 264, from outside any planned run, as the pair is

### Against claude-sonnet-5-5 medium

| 44 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 44 | — |
| Resolved | 52.3% | 43.2% | +9.1 pts [0.0, 20.5] |
| Mean cost per task | $0.597 | $0.058 | +$0.539 [0.437, 0.655] |

Judges prefer the pair in 97.2% [91.7, 100.0] of judgements (18 sets, swe-rebench).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 70% of runs, single 68%

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
