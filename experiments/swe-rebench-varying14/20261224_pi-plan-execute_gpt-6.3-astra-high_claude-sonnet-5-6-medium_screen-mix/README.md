# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sonnet56-medium-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 10/14 tasks, 1 trial per task.
- Resolved: 2 of 10 runs, 20.0% [5.7, 51.0] (95% interval).
- Mean cost per run: $0.420.
- Time per run: median 111.4 s, mean 154.1 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261224_pi_gpt-6.3-astra-high_screen.

### Against claude-sonnet-5-6 medium

| 10 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 10 | 50 | — |
| Resolved | 20.0% | 26.0% | −6.0 pts [-32.0, 16.0] |
| Mean cost per task | $0.420 | $0.203 | +$0.217 [0.112, 0.329] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-sonnet56-medium, of the entry's 74, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
