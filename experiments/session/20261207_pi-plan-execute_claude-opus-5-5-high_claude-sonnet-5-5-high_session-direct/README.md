# Vague requests and sessions: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Session kind: session; scripted user: direct.
- Bash guard: allowlist.

## Results

- Coverage: 3/3 tasks in scripted sessions, 2 trials per task.
- Resolved: 6 of 6 runs, 100.0% [43.9, 100.0] (95% interval).
- Mean cost per run: $4.624.
- Time per run: median 695.8 s, mean 697.3 s.
- Judged: 6 sets (long-vague-session/r4).
- Leaderboard: ranked 1 of 3 by task-average resolution rate.

## Limitations

- Judged on 6 sets (fewer than 10).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 3 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-high_session-direct/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $4.624 | $2.906 | +$1.718 [0.167, 2.839] |

Judges prefer the pair in 0.0% [0.0, 56.1] of judgements (6 sets on 3 tasks, long-vague-session/r4).

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-5 high

| 3 shared tasks | Pair | [Baseline](../20261207_pi_claude-sonnet-5-5-high_session-direct/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $4.624 | $0.493 | +$4.130 [2.926, 5.036] |

Judges prefer the pair in 83.3% [50.0, 100.0] of judgements (6 sets on 3 tasks, long-vague-session/r4).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/session/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
