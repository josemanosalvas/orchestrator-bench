# SWE-rebench: claude-fable-5-2 medium → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus-high-r2`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-opus-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 4 to 6 trials (median 5) per task.
- Resolved: 152 of 231 runs, 65.8% [52.6, 78.5] (95% interval).
- Task average: 64.7% [51.4, 77.7].
- Mean cost per run: $0.872.
- Time per run: median 180.6 s, mean 291.3 s.
- Leaderboard: ranked 7 of 29 by task-average resolution rate.
- Void runs left out: 1.
- Retried infrastructure failures: 75.
- Set aside as outcome-dependent, 19 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).
- Set aside as outcome-dependent, 10 runs: a later run of this configuration on a task it had already run; full-suite statistics use first runs only.

## Limitations

- Pools 2 batches on different extension commits, with the planner and executor prompts worded differently: 219 of ext-pi-fable-medium-opus-high-r2 (machine C); 12 of ext-pi-fable-medium-opus-high (machine A).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-opus-high-r2` against claude-fable-5-2 medium, its better model

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 218 | — |
| Resolved | 65.0% | 64.5% | +0.5 pts [-2.7, 3.6] |
| Mean cost per task | $0.872 | $0.522 | +$0.350 [0.285, 0.416] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 219 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 231
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from the pair's planned run (swe-rebench-r2)

### `ext-pi-fable-medium-opus-high-r2` against claude-opus-5-5 high

| 44 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 219 | 220 | — |
| Resolved | 65.0% | 57.3% | +7.7 pts [0.5, 16.8] |
| Mean cost per task | $0.872 | $0.540 | +$0.331 [0.272, 0.387] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 219 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 231
- baseline: only the 220 runs of base-pi-r2, of the entry's 264, from the pair's planned run (swe-rebench-r2)

### `ext-pi-fable-medium-opus-high` against claude-fable-5-2 medium, its better model

| 12 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 60 | — |
| Resolved | 75.0% | 86.7% | −11.7 pts [-28.3, 0.0] |
| Mean cost per task | $0.898 | $0.539 | +$0.359 [0.232, 0.508] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 12 runs of ext-pi-fable-medium-opus-high, of the entry's 231
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-prompt-study-fable)

### `ext-pi-fable-medium-opus-high` against claude-opus-5-5 high

| 12 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 60 | — |
| Resolved | 75.0% | 83.3% | −8.3 pts [-25.0, 0.0] |
| Mean cost per task | $0.898 | $0.575 | +$0.323 [0.248, 0.412] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 12 runs of ext-pi-fable-medium-opus-high, of the entry's 231
- baseline: only the 220 runs of base-pi-r2, of the entry's 264, from base-pi-r2, specified by the pair's plan (swe-rebench-prompt-study-fable)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
