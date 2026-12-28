# SWE-rebench: gpt-6-luna low → gpt-6-luna high

Pi + plan-execute extension (loop on) · [`mix-luna-low-luna-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 43/44 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 20 of 67 runs, 29.9% [17.5, 43.7] (95% interval).
- Task average: 33.7% [20.9, 47.7].
- Mean cost per run: $0.007.
- Time per run: median 87.2 s, mean 131.3 s.
- Leaderboard: not ranked: it ran 43/44 tasks (task set A). Estimated on all 44: ≈33.9% [21.2, 47.7], about place 33 of the 32 ranked.
- Void runs left out: 1.

## Limitations

- No judge scores.
- Ran 43/44 tasks: the rate on all 44 is estimated from the 32 ranked rows.

## Single-model comparisons

### Against gpt-6-luna low

No single-model configuration of gpt-6-luna at low in pi ran in this suite.

Excluded alternatives

- 20261224_pi_gpt-6-luna-max_screen (same model at max, not low)

### Against gpt-6-luna high

No single-model configuration of gpt-6-luna at high in pi ran in this suite.

Excluded alternatives

- 20261224_pi_gpt-6-luna-max_screen (same model at max, not high)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
