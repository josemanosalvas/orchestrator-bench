# Long tasks: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 6 of 6 in the suite. Counted runs: 24; 4 trials per task.
- Resolved: 24 of 24 runs, 100.0% [61.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [61.0, 100.0].
- Mean cost per run: $0.789 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 304.1 s, mean 449.2 s.
- Judged: 8.11 on 18 sets of long-vague-session/r1 (median across judgements per set, then mean). Also: 7.78 on 18 sets of long-vague-session/r2.
- Leaderboard: ranked 1 of 6 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 4 on every task.
- 6 tasks (fewer than 20).
- 24 of 24 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-opus-5-5-high/README.md) share 6 tasks. Trial counts were 24 for the pair and 24 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.789 | $0.748 | +$0.041 [-0.046, 0.113] |
| Judged | 8.11 | 8.19 | −0.08 [-0.56, 0.36] (18, long-vague-session/r1) |

- judged also on 18 sets of long-vague-session/r2 (Δ −0.17)

### Against the executor alone

The pair and [baseline](../20261207_pi_claude-sonnet-5-5-high/README.md) share 6 tasks. Trial counts were 24 for the pair and 24 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.789 | $0.244 | +$0.545 [0.321, 0.863] |
| Judged | 8.11 | 7.08 | +1.03 [0.53, 1.47] (18, long-vague-session/r1) |

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/long/results.jsonl`](../../../records/long/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
