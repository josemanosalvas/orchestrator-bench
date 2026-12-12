# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-fable-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-fable-5-2`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 13 of 17 in the suite. Counted runs: 13; 1 trial per task.
- Resolved: 2 of 13 runs, 15.4% [4.3, 42.2] (95%, wilson); averaged over tasks 15.4% [4.3, 42.2].
- Mean cost per run: $1.810 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 300.6 s, mean 343.8 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 13 tasks (fewer than 20).
- 13 of 13 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-fable-5-2-high/README.md) share 13 tasks. Trial counts were 13 for the pair and 13 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 15.4% | 7.7% | +7.7 pts [0.0, 23.1] |
| Mean cost per task | $1.810 | $1.334 | +$0.476 [0.234, 0.799] |

No shared judged sets.

- single ran only the tasks on which base-pi-fable-medium did not resolve its run 1
- pair ran only the tasks on which ext-pi-fable-medium-sonnet-high did not resolve its run 1

### Against the executor alone

No match for claude-sonnet-5-5 at high, alone, in pi. No single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
