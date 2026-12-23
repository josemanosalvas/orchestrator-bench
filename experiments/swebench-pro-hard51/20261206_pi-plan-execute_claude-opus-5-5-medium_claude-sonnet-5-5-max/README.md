# SWE-bench Pro, HARD-51: claude-opus-5-5 medium → claude-sonnet-5-5 max

Pi + plan-execute extension (loop on) · [`ext-pi-opus-medium-sonnet-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 1/51 tasks, 1 trial per task.
- Resolved: 1 of 1 runs, 100.0% [20.7, 100.0] (95% interval).
- Mean cost per run: $0.637.
- Time per run: median 144.6 s, mean 144.6 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- 1 of 1 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 1 shared task | Pair | [Baseline](../20261206_pi_claude-opus-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 1 | 1 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [no interval] |
| Mean cost per task | $0.637 | $0.240 | +$0.397 [no interval] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- harness checkout with uncommitted changes: pair 100% of runs, single 53%
- fewer than two common tasks: no interval
- common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side)

### Against the executor alone

No match for claude-sonnet-5-5 at max, alone, in pi. No single-model configuration of claude-sonnet-5-5 at max in pi ran in this suite.

Excluded alternatives

- 20261206_pi_claude-sonnet-5-5-medium (same model at medium, not max)
- 20261206_pi_claude-sonnet-5-5-high (same model at high, not max)
- 20261206_pi_claude-sonnet-5-5-xhigh (same model at xhigh, not max)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
