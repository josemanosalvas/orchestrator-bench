# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sonnet56-medium-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 16/17 tasks, 1 trial per task.
- Resolved: 2 of 16 runs, 12.5% [3.5, 36.0] (95% interval).
- Mean cost per run: $0.323.
- Time per run: median 103.3 s, mean 137.7 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261221_pi_gpt-6.3-astra-high, 20261224_pi_gpt-6.3-astra-high_screen.

### Against claude-sonnet-5-6 medium

| 16 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 16 | 80 | — |
| Resolved | 12.5% | 8.8% | +3.8 pts [0.0, 11.2] |
| Mean cost per task | $0.323 | $0.188 | +$0.135 [0.084, 0.196] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-sonnet56-medium, of the entry's 88, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
