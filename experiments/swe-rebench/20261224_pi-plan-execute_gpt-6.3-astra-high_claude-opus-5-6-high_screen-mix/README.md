# SWE-rebench: gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`ext-pi-astra63-high-opus56-high-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 18/44 tasks, 1 trial per task.
- Resolved: 2 of 18 runs, 11.1% [3.1, 32.8] (95% interval).
- Mean cost per run: $0.854.
- Time per run: median 180.2 s, mean 244 s.
- Leaderboard: not ranked: it ran 18/44 tasks (task set C). Estimated on all 44: ≈57.8% [41.1, 73.4], about place 21 of the 29 ranked.

## Limitations

- No judge scores.
- Ran 18/44 tasks: the rate on all 44 is estimated from the 29 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.3-astra at high alone; matching runs of other plans, not used: 20261224_pi_gpt-6.3-astra-high_screen, 20261212_pi_gpt-6.3-astra-high_pilot.

### Against claude-opus-5-6 high

| 18 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 18 | 90 | — |
| Resolved | 11.1% | 4.4% | +6.7 pts [-5.6, 23.3] |
| Mean cost per task | $0.854 | $0.632 | +$0.222 [0.004, 0.488] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 220 runs of base-pi-opus56-high, of the entry's 448, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-mix-screens)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
