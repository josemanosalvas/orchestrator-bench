# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 2 trials per task.
- Resolved: 7 of 34 runs, 20.6% [2.9, 41.2] (95% interval).
- Mean cost per run: $0.609.
- Time per run: median 101.6 s, mean 183 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- 34 of 34 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261210_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 34 | 34 | — |
| Resolved | 20.6% | 8.8% | +11.8 pts [2.9, 23.5] |
| Mean cost per task | $0.609 | $0.488 | +$0.121 [-0.009, 0.226] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 34 runs of base-pi-fable-medium, of the entry's 118, from outside any planned run, as the pair is

### Against the executor alone

No match for claude-sonnet-5-5 at high, alone, in pi. No single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
