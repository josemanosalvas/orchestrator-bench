# SWE-rebench: gpt-6.2-sol high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-sol62-high-luna-max-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 29/44 tasks, 1 trial per task.
- Resolved: 9 of 29 runs, 31.0% [17.3, 49.2] (95% interval).
- Mean cost per run: $0.123.
- Time per run: median 395.8 s, mean 544.3 s.
- Leaderboard: not ranked: it ran 29/44 tasks (task set B). Estimated on all 44: ≈50.2% [35.1, 65.0], about place 31 of the 32 ranked.

## Limitations

- No judge scores.
- Ran 29/44 tasks: the rate on all 44 is estimated from the 32 ranked rows.

## Single-model comparisons

### Against gpt-6.2-sol high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.2-sol-high.

Excluded alternatives

- 20261226_pi_gpt-6.2-sol-low_screen (same model at low, not high)

### Against gpt-6-luna max

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
