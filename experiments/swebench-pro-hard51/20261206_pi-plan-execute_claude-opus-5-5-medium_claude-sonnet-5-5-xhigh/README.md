# SWE-bench Pro, HARD-51: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-medium-sonnet-xhigh`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking medium.
- Executor: `claude-sonnet-5-5`, thinking xhigh.
- Bash guard: allowlist.

## Results

- Tasks: 5 of 51 in the suite. Counted runs: 5; 1 trial per task.
- Resolved: 4 of 5 runs, 80.0% [37.5, 96.4] (95%, wilson); averaged over tasks 80.0% [37.5, 96.4].
- Mean cost per run: $0.658 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 331.3 s, mean 457.4 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 5 tasks (fewer than 20).
- 4 of 5 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-medium/README.md) share 5 tasks. Trial counts were 5 for the pair and 5 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 80.0% | 100.0% | −20.0 pts [-60.0, 0.0] |
| Mean cost per task | $0.658 | $0.459 | +$0.199 [0.087, 0.334] |

No shared judged sets.

- harness checkout with uncommitted changes: pair 80% of runs, single 53%

### Against the executor alone

The pair and [baseline](../20261206_pi_claude-sonnet-5-5-xhigh/README.md) share 5 tasks. Trial counts were 5 for the pair and 5 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 80.0% | 100.0% | −20.0 pts [-60.0, 0.0] |
| Mean cost per task | $0.658 | $0.696 | −$0.038 [-0.331, 0.133] |

No shared judged sets.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
