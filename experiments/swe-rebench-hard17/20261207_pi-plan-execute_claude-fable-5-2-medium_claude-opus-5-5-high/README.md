# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → claude-opus-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-opus-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 4 of 17 runs, 23.5% [9.6, 47.3] (95% interval).
- Mean cost per run: $0.857.
- Time per run: median 151.8 s, mean 274.8 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- 17 of 17 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 17 shared tasks | Pair | [Baseline](../20261207_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 34 | — |
| Resolved | 23.5% | 8.8% | +14.7 pts [2.9, 29.4] |
| Mean cost per task | $0.857 | $0.488 | +$0.369 [0.286, 0.454] |

No shared judged sets.

- baseline from outside any planned run, as the pair is; also matching, not used: 20261210_pi_claude-fable-5-2-medium

### Against the executor alone

| 17 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 17 | — |
| Resolved | 23.5% | 5.9% | +17.6 pts [-5.9, 41.2] |
| Mean cost per task | $0.857 | $0.418 | +$0.439 [0.301, 0.632] |

No shared judged sets.

- baseline from outside any planned run, as the pair is; also matching, not used: 20261210_pi_claude-opus-5-5-high

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
