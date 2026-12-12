# Vague requests and sessions: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking high.
- Session kind: session; scripted user: direct.
- Bash guard: allowlist.

## Results

- Tasks: 3 of 3 in the suite's scripted sessions (session/session). Counted runs: 6; 2 trials per task.
- Resolved: 6 of 6 runs, 100.0% [43.9, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [43.9, 100.0].
- Mean cost per run: $4.624 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 695.8 s, mean 697.3 s.
- Judged: 7.33 on 6 sets of long-vague-session/r4 (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 2 on every task.
- 3 tasks (fewer than 20).
- Judged on 6 sets (fewer than 10).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-opus-5-5-high_session-direct/README.md) share 3 tasks. Trial counts were 6 for the pair and 6 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $4.624 | $2.906 | +$1.718 [0.167, 2.839] |
| Judged | 7.33 | 8.67 | −1.33 [-1.83, -0.67] (6, long-vague-session/r4) |

### Against the executor alone

The pair and [baseline](../20261207_pi_claude-sonnet-5-5-high_session-direct/README.md) share 3 tasks. Trial counts were 6 for the pair and 6 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $4.624 | $0.493 | +$4.130 [2.926, 5.036] |
| Judged | 7.33 | 5.50 | +1.83 [0.83, 2.83] (6, long-vague-session/r4) |

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/session/results.jsonl`](../../../records/session/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
