# SWE-bench Pro, HARD-51: claude-opus-5-5 + gpt-6-luna (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-luna-max`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `gpt-6-luna`, thinking max.
- Bash guard: allowlist.

## Results

- Tasks: 51 of 51 in the suite. Counted runs: 51; 1 trial per task.
- Resolved: 48 of 51 runs, 94.1% [84.1, 98.0] (95%, wilson); averaged over tasks 94.1% [84.1, 98.0].
- Mean cost per run: $0.734 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 634.2 s, mean 873.2 s.
- Judged: 7.49 on 35 sets of swebench-pro-hard51 (median across judgements per set, then mean). Also: 7.13 on 35 sets of swebench-pro-hard51-noref.
- Leaderboard: ranked 3 of 4 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 51 of 51 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-high/README.md) share 51 tasks. Trial counts were 51 for the pair and 150 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 94.1% | 96.7% | −2.6 pts [-9.2, 2.6] |
| Mean cost per task | $0.734 | $0.657 | +$0.077 [-0.021, 0.188] |
| Judged | 7.49 | 7.91 | −0.43 [-0.83, -0.01] (35, swebench-pro-hard51) |

- judged also on 35 sets of swebench-pro-hard51-noref (Δ −0.56)

### Against the executor alone

The pair and [baseline](../20261207_pi_gpt-6-luna-max/README.md) share 7 tasks. Trial counts were 7 for the pair and 7 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 85.7% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $0.669 | $0.043 | +$0.626 [0.406, 0.877] |

No shared judged sets.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
