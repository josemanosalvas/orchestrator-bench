# Vague requests and sessions: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Session kind: session; scripted user: direct.
- Bash guard: allowlist.

## Results

- Coverage: 3/3 tasks in scripted sessions, 2 trials per task.
- Resolved: 6 of 6 runs, 100.0% [43.9, 100.0] (95% interval).
- Mean cost per run: $4.624.
- Time per run: median 695.8 s, mean 697.3 s.
- Patch scores: 7.33 (6 sets, long-vague-session/r4).
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- Judged on 6 sets (fewer than 10).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 3 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-high_session-direct/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $4.624 | $2.906 | +$1.718 [0.167, 2.839] |
| Judged | 7.33 | 8.67 | −1.33 [-1.83, -0.67] (6, long-vague-session/r4) |

### Against the executor alone

| 3 shared tasks | Pair | [Baseline](../20261207_pi_claude-sonnet-5-5-high_session-direct/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $4.624 | $0.493 | +$4.130 [2.926, 5.036] |
| Judged | 7.33 | 5.50 | +1.83 [0.83, 2.83] (6, long-vague-session/r4) |

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/session/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
