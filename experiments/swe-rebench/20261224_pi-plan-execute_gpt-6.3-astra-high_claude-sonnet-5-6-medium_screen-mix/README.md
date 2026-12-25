# SWE-rebench: gpt-6.3-astra high → claude-sonnet-5-6 medium

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-sonnet56-medium-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 34/44 tasks, 1 trial per task.
- Resolved: 14 of 34 runs, 41.2% [26.4, 57.8] (95% interval).
- Mean cost per run: $0.341.
- Time per run: median 118 s, mean 242 s.
- Leaderboard: not ranked: it ran 34/44 tasks (task set A). Estimated on all 44: ≈51.3% [36.0, 66.3], about place 27 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 34/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261224_pi_gpt-6.3-astra-high_screen, 20261212_pi_gpt-6.3-astra-high_pilot.

### Against claude-sonnet-5-6 medium

| 34 shared tasks | Pair | [Baseline](../20261225_pi_claude-sonnet-5-6-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 34 | 170 | — |
| Resolved | 41.2% | 47.1% | −5.9 pts [-17.1, 3.5] |
| Mean cost per task | $0.341 | $0.193 | +$0.148 [0.110, 0.191] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-sonnet56-medium, of the entry's 229, from base-pi-sonnet56-medium, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
