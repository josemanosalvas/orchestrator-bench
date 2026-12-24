# Long tasks: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/6 tasks, 4 trials per task.
- Resolved: 24 of 24 runs, 100.0% [61.0, 100.0] (95% interval).
- Mean cost per run: $0.789.
- Time per run: median 304.1 s, mean 449.2 s.
- Judged: 18 sets (long-vague-session/r1), 18 sets (long-vague-session/r2).
- Leaderboard: ranked 1 of 4 by task-average resolution rate.

## Limitations

- 24 of 24 counted runs ran from a harness checkout with uncommitted changes.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 6 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 24 | 24 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.789 | $0.748 | +$0.041 [-0.046, 0.113] |

Judges prefer the pair in 47.2% [27.8, 72.2] of judgements (18 sets on 6 tasks, long-vague-session/r1).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 18 sets of long-vague-session/r2 (pair preferred 44.4%)

### Against claude-sonnet-5-5 high

| 6 shared tasks | Pair | [Baseline](../20261207_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 24 | 24 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.789 | $0.244 | +$0.545 [0.321, 0.863] |

Judges prefer the pair in 83.3% [66.7, 97.2] of judgements (18 sets on 6 tasks, long-vague-session/r1).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/long/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
