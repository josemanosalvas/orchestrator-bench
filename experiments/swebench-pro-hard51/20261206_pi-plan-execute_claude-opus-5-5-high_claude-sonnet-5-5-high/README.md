# SWE-bench Pro, HARD-51: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 15 of 51 in the suite. Counted runs: 15; 1 trial per task.
- Resolved: 15 of 15 runs, 100.0% [79.6, 100.0] (95%, wilson); averaged over tasks 100.0% [79.6, 100.0].
- Mean cost per run: $0.810 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 388.4 s, mean 539 s.
- Judged: 6.70 on 15 sets of swebench-pro-thinking-screen (median across judgements per set, then mean).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 15 tasks (fewer than 20).
- 7 of 15 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-high/README.md) share 15 tasks. Trial counts were 15 for the pair and 45 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.810 | $0.718 | +$0.093 [0.001, 0.207] |
| Judged | 6.70 | 8.13 | −1.43 [-2.33, -0.53] (15, swebench-pro-thinking-screen) |

- harness checkout with uncommitted changes: pair 47% of runs, single 100%

### Against the executor alone

The pair and [baseline](../20261206_pi_claude-sonnet-5-5-high/README.md) share 15 tasks. Trial counts were 15 for the pair and 15 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 86.7% | +13.3 pts [0.0, 33.3] |
| Mean cost per task | $0.810 | $0.197 | +$0.614 [0.457, 0.789] |
| Judged | 6.54 | 4.92 | +1.62 [0.58, 2.58] (13, swebench-pro-thinking-screen) |

- harness checkout with uncommitted changes: pair 47% of runs, single 53%

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
