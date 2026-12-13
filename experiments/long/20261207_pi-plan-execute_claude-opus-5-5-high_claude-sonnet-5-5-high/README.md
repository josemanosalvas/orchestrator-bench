# Long tasks: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 6/6 tasks, 4 trials per task.
- Resolved: 24 of 24 runs, 100.0% [61.0, 100.0] (95% interval).
- Mean cost per run: $0.789.
- Time per run: median 304.1 s, mean 449.2 s.
- Patch scores: 8.11 (18 sets, long-vague-session/r1), 7.78 (18 sets, long-vague-session/r2).
- Leaderboard: ranked 1 of 6 by task-average resolution rate.

## Limitations

- 24 of 24 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 6 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 24 | 24 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.789 | $0.748 | +$0.041 [-0.046, 0.113] |
| Judged | 8.11 | 8.19 | −0.08 [-0.56, 0.36] (18, long-vague-session/r1) |

- judged also on 18 sets of long-vague-session/r2 (Δ −0.17)

### Against the executor alone

| 6 shared tasks | Pair | [Baseline](../20261207_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 24 | 24 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.789 | $0.244 | +$0.545 [0.321, 0.863] |
| Judged | 8.11 | 7.08 | +1.03 [0.53, 1.47] (18, long-vague-session/r1) |

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/long/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
