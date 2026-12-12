# Vague requests and sessions: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking high.
- Session kind: vague; scripted user: plan-first.
- Bash guard: allowlist.

## Results

- Tasks: 6 of 6 in the suite's vague requests (session/vague). Counted runs: 18; 3 trials per task.
- Resolved: 18 of 18 runs, 100.0% [61.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [61.0, 100.0].
- Mean cost per run: $0.551 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 166.2 s, mean 220.6 s.
- Judged: 7.64 on 18 sets of long-vague-session/r3 (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 4 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 6 tasks (fewer than 20).
- 11 of 18 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-opus-5-5-high_vague-plan-first/README.md) share 6 tasks. Trial counts were 18 for the pair and 18 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.551 | $0.409 | +$0.142 [0.027, 0.297] |
| Judged | 7.64 | 7.28 | +0.36 [-0.61, 1.31] (18, long-vague-session/r3) |

### Against the executor alone

The pair and [baseline](../20261207_pi_claude-sonnet-5-5-high_vague-plan-first/README.md) share 6 tasks. Trial counts were 18 for the pair and 18 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.551 | $0.133 | +$0.418 [0.262, 0.624] |
| Judged | 7.64 | 7.03 | +0.61 [0.08, 1.14] (18, long-vague-session/r3) |

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/session/results.jsonl`](../../../records/session/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
