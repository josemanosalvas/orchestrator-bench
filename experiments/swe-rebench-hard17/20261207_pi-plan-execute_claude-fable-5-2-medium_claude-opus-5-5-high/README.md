# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 + claude-opus-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-fable-medium-opus-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-fable-5-2`, thinking medium.
- Executor: `claude-opus-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 17 of 17 in the suite. Counted runs: 17; 1 trial per task.
- Resolved: 4 of 17 runs, 23.5% [9.6, 47.3] (95%, wilson); averaged over tasks 23.5% [9.6, 47.3].
- Mean cost per run: $0.857 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 151.8 s, mean 274.8 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 17 tasks (fewer than 20).
- 17 of 17 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-fable-5-2-medium/README.md) share 17 tasks. Trial counts were 17 for the pair and 34 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 23.5% | 8.8% | +14.7 pts [2.9, 29.4] |
| Mean cost per task | $0.857 | $0.488 | +$0.369 [0.286, 0.454] |

No shared judged sets.

### Against the executor alone

The pair and [baseline](../20261207_pi_claude-opus-5-5-high/README.md) share 17 tasks. Trial counts were 17 for the pair and 17 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 23.5% | 5.9% | +17.6 pts [-5.9, 41.2] |
| Mean cost per task | $0.857 | $0.418 | +$0.439 [0.301, 0.632] |

No shared judged sets.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
