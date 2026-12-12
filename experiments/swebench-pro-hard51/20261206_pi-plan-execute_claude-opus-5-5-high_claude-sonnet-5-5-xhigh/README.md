# SWE-bench Pro, HARD-51: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-sonnet-xhigh`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking xhigh.
- Bash guard: allowlist.

## Results

- Tasks: 5 of 51 in the suite. Counted runs: 5; 1 trial per task.
- Resolved: 5 of 5 runs, 100.0% [56.5, 100.0] (95%, wilson); averaged over tasks 100.0% [56.5, 100.0].
- Mean cost per run: $0.885 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 426.1 s, mean 567.8 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 5 tasks (fewer than 20).
- 4 of 5 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-high/README.md) share 5 tasks. Trial counts were 5 for the pair and 15 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.885 | $0.794 | +$0.091 [-0.015, 0.220] |

No shared judged sets.

- harness checkout with uncommitted changes: pair 80% of runs, single 100%

### Against the executor alone

The pair and [baseline](../20261206_pi_claude-sonnet-5-5-xhigh/README.md) share 5 tasks. Trial counts were 5 for the pair and 5 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.885 | $0.696 | +$0.189 [-0.098, 0.431] |

No shared judged sets.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
