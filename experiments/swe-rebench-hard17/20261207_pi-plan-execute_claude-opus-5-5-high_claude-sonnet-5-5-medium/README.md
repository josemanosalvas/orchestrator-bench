# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-5 high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi`](../../../harness/config/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $0.578.
- Time per run: median 146.7 s, mean 216.9 s.
- Leaderboard: unranked (task set A). Compare only within this task set.
- Set aside as outcome-dependent, 17 runs: its outcome was one of those that chose this post-hoc subset.

## Limitations

- 17 of 17 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 11.8% | 5.9% | +5.9 pts [-11.8, 23.5] |
| Mean cost per task | $0.578 | $0.418 | +$0.160 [0.069, 0.282] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in pi. No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
