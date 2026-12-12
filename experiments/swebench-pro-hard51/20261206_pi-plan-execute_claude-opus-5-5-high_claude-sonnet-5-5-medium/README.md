# SWE-bench Pro, HARD-51: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 51 of 51 in the suite. Counted runs: 152; trials per task 2 to 3 (median 3).
- Resolved: 149 of 152 runs, 98.0% [95.4, 100.0] (95%, task-bootstrap); averaged over tasks 98.0% [95.4, 100.0].
- Mean cost per run: $0.694 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 224.8 s, mean 336.8 s.
- Judged: 6.93 on 44 sets of swebench-pro-hard51 (median across judgements per set, then mean). Also: 6.70 on 15 sets of swebench-pro-thinking-screen; 6.61 on 44 sets of swebench-pro-hard51-noref.
- Leaderboard: ranked 1 of 4 by task-average resolution rate.
- Void runs left out: 1.
- Infrastructure failures replaced by a later run under the same id (no model output, zero cost, no change): 25.
- Second real attempts under a run id, set aside as outcome-dependent (the first attempt counts): `sbp-h51-teleport-1316e672-ext-pi-r3`, `sbp-h51-tutanota-f373ac38-ext-pi-r3`, `sbp-h51-webclients-e65cc5f3-ext-pi-r3`.

## Limitations

- Fewer than 5 trials per task: 2 to 3 (median 3).
- Tasks have different numbers of counted runs (2 to 3), so the run-level rate weights some tasks more than others; the task-averaged rate is 98.0%.
- 152 of 152 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-high/README.md) share 51 tasks. Trial counts were 152 for the pair and 150 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 98.0% | 96.7% | +1.3 pts [-2.0, 4.6] |
| Mean cost per task | $0.693 | $0.657 | +$0.037 [-0.013, 0.081] |
| Judged | 6.93 | 7.88 | −0.94 [-1.42, -0.47] (44, swebench-pro-hard51) |

- judged also on 44 sets of swebench-pro-hard51-noref (Δ −1.06), 15 sets of swebench-pro-thinking-screen (Δ −1.43)

### Against the executor alone

The pair and [baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) share 51 tasks. Trial counts were 152 for the pair and 153 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 98.0% | 73.9% | +24.2 pts [15.0, 34.0] |
| Mean cost per task | $0.693 | $0.105 | +$0.588 [0.506, 0.673] |
| Judged | 6.93 | 4.47 | +2.47 [2.05, 2.85] (44, swebench-pro-hard51) |

- judged also on 44 sets of swebench-pro-hard51-noref (Δ +1.99)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
