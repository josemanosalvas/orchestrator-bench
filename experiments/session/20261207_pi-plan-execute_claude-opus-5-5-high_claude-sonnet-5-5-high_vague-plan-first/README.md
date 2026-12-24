# Vague requests and sessions: claude-opus-5-5 high → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Session kind: vague; scripted user: plan-first.
- Bash guard: allowlist.

## Results

- Coverage: 6/6 tasks in vague requests, 3 trials per task.
- Resolved: 18 of 18 runs, 100.0% [61.0, 100.0] (95% interval).
- Mean cost per run: $0.551.
- Time per run: median 166.2 s, mean 220.6 s.
- Judged: 18 sets (long-vague-session/r3).
- Leaderboard: ranked 1 of 4 by task-average resolution rate.

## Limitations

- 11 of 18 counted runs ran from a harness checkout with uncommitted changes.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-5 high, its better model

| 6 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-high_vague-plan-first/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 18 | 18 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.551 | $0.409 | +$0.142 [0.027, 0.297] |

Judges prefer the pair in 53.7% [24.1, 83.3] of judgements (18 sets on 6 tasks, long-vague-session/r3).

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-sonnet-5-5 high

| 6 shared tasks | Pair | [Baseline](../20261207_pi_claude-sonnet-5-5-high_vague-plan-first/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 18 | 18 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $0.551 | $0.133 | +$0.418 [0.262, 0.624] |

Judges prefer the pair in 72.2% [61.1, 86.1] of judgements (18 sets on 6 tasks, long-vague-session/r3).

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/session/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
