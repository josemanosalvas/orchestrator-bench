# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6-luna low → gpt-6-luna high

Pi + plan-execute extension (loop on) · [`mix-luna-low-luna-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 to 2 trials (median 2) per task.
- Resolved: 4 of 28 runs, 14.3% [0.0, 32.1] (95% interval).
- Task average: 14.7% [0.0, 32.4].
- Mean cost per run: $0.008.
- Time per run: median 83.2 s, mean 124.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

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
