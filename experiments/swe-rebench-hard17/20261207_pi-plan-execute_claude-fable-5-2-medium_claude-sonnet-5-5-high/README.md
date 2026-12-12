# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-fable-medium-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-fable-5-2`, thinking medium.
- Executor: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 17 of 17 in the suite. Counted runs: 34; 2 trials per task.
- Resolved: 7 of 34 runs, 20.6% [5.9, 41.2] (95%, task-bootstrap); averaged over tasks 20.6% [2.9, 41.2].
- Mean cost per run: $0.609 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 101.6 s, mean 183 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 2 on every task.
- 17 tasks (fewer than 20).
- 34 of 34 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-fable-5-2-medium/README.md) share 17 tasks. Trial counts were 34 for the pair and 34 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 20.6% | 8.8% | +11.8 pts [2.9, 23.5] |
| Mean cost per task | $0.609 | $0.488 | +$0.121 [-0.009, 0.226] |

No shared judged sets.

### Against the executor alone

No match for claude-sonnet-5-5 at high, alone, in pi. No single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
