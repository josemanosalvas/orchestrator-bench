# SWE-bench Pro, HARD-51: claude-opus-5-5 high → claude-sonnet-5-5 max

Pi + plan-execute extension (loop on) · [`ext-pi-opus-sonnet-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 2/51 tasks, 1 trial per task.
- Resolved: 2 of 2 runs, 100.0% [34.2, 100.0] (95% interval).
- Mean cost per run: $2.053.
- Time per run: median 759.2 s, mean 759.2 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- 2 of 2 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 2 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 2 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-65.8, 65.8] |
| Mean cost per task | $2.053 | $1.027 | +$1.026 [0.498, 1.555] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against the executor alone

No match for claude-sonnet-5-5 at max, alone, in pi. No single-model configuration of claude-sonnet-5-5 at max in pi ran in this suite.

Excluded alternatives

- 20261206_pi_claude-sonnet-5-5-medium (same model at medium, not max)
- 20261206_pi_claude-sonnet-5-5-high (same model at high, not max)
- 20261206_pi_claude-sonnet-5-5-xhigh (same model at xhigh, not max)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
