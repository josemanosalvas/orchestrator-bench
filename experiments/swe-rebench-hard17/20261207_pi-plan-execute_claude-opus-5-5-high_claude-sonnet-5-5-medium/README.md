# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 17 of 17 in the suite. Counted runs: 17; 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95%, wilson); averaged over tasks 11.8% [3.3, 34.3].
- Mean cost per run: $0.578 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 146.7 s, mean 216.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Set aside as outcome-dependent, 17 runs: its outcome was one of those that chose this post-hoc subset.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 17 tasks (fewer than 20).
- 17 of 17 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-opus-5-5-high/README.md) share 17 tasks. Trial counts were 17 for the pair and 17 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 11.8% | 5.9% | +5.9 pts [-11.8, 23.5] |
| Mean cost per task | $0.578 | $0.418 | +$0.160 [0.069, 0.282] |

No shared judged sets.

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in pi. No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swe-rebench/results.jsonl`](../../../records/swe-rebench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
