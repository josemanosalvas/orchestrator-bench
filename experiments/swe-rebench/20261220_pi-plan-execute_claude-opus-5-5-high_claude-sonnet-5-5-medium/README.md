# SWE-rebench: claude-opus-5-5 high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi`](../../../harness/config/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 37 of 76 runs, 48.7% [33.8, 63.5] (95% interval).
- Task average: 51.1% [36.4, 64.8].
- Mean cost per run: $0.609.
- Time per run: median 162.1 s, mean 270 s.
- Judged: 18 sets (swe-rebench).
- Ranked by judges: 13 sets (swe-rebench-settings).
- Leaderboard: ranked 26 of 28 by task-average resolution rate.
- Set aside as outcome-dependent, 17 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- 31 of 76 counted runs ran from a harness checkout with uncommitted changes.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 44 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 76 | 44 | — |
| Resolved | 51.1% | 61.4% | −10.2 pts [-19.3, -2.3] |
| Mean cost per task | $0.615 | $0.537 | +$0.077 [0.013, 0.134] |

Judges prefer the pair in 38.9% [22.2, 56.9] of judgements (18 sets, swe-rebench).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 41% of runs, single 68%
- judged also on 13 sets of swe-rebench-settings (pair preferred 28.2%)
- baseline: only the 44 runs of base-pi, of the entry's 264, from base-pi, specified by the pair's plan (swe-rebench-prompt-study-opus)

### Against claude-sonnet-5-5 medium

| 44 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 76 | 44 | — |
| Resolved | 51.1% | 43.2% | +8.0 pts [-1.1, 17.0] |
| Mean cost per task | $0.615 | $0.058 | +$0.556 [0.451, 0.677] |

Judges prefer the pair in 97.2% [91.7, 100.0] of judgements (18 sets, swe-rebench).

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 41% of runs, single 68%
- baseline from base-pi-sonnet, specified by the pair's plan (swe-rebench-prompt-study-opus)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
