# Fixtures (2026-11-29): claude-opus-5-5 high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi`](../../../harness/config/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 4/4 tasks, 3 trials per task.
- Resolved: 12 of 12 runs, 100.0% [51.0, 100.0] (95% interval).
- Mean cost per run: $0.174.
- Time per run: median 41.2 s, mean 50.7 s.
- Leaderboard: ranked 1 of 2 by task-average resolution rate.
- Runs of a superseded version left out: 24.

## Limitations

- 12 of 12 counted runs record no harness commit (no versions.repo).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 4 shared tasks | Pair | [Baseline](../20261203_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 12 | 12 | — |
| Resolved | 100.0% | 91.7% | +8.3 pts [0.0, 25.0] |
| Mean cost per task | $0.174 | $0.141 | +$0.034 [-0.028, 0.132] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in pi. No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/fixtures/2026-11-29/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
