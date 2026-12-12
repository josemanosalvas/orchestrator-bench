# SWE-rebench: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 44 of 44 in the suite. Counted runs: 44; 1 trial per task.
- Resolved: 23 of 44 runs, 52.3% [37.9, 66.3] (95%, wilson); averaged over tasks 52.3% [37.9, 66.3].
- Mean cost per run: $0.597 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 173.4 s, mean 287.2 s.
- Judged: 7.67 on 18 sets of swe-rebench (median across judgements per set, then mean).
- Leaderboard: ranked 2 of 3 by task-average resolution rate.
- Set aside as outcome-dependent, 17 runs: made on the post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 31 of 44 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-high/README.md) share 44 tasks. Trial counts were 44 for the pair and 44 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 52.3% | 61.4% | −9.1 pts [-18.2, -2.3] |
| Mean cost per task | $0.597 | $0.537 | +$0.060 [-0.015, 0.123] |
| Judged | 7.67 | 7.89 | −0.22 [-0.89, 0.47] (18, swe-rebench) |

- harness checkout with uncommitted changes: pair 70% of runs, single 68%

### Against the executor alone

The pair and [baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) share 44 tasks. Trial counts were 44 for the pair and 44 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 52.3% | 43.2% | +9.1 pts [0.0, 20.4] |
| Mean cost per task | $0.597 | $0.058 | +$0.539 [0.438, 0.655] |
| Judged | 7.67 | 4.58 | +3.08 [2.44, 3.67] (18, swe-rebench) |

- harness checkout with uncommitted changes: pair 70% of runs, single 68%

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
