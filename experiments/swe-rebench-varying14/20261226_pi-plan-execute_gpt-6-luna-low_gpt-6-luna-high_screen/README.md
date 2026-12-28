# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6-luna low → gpt-6-luna high

Pi + plan-execute extension (loop on) · [`mix-luna-low-luna-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 2 trials per task.
- Resolved: 7 of 28 runs, 25.0% [7.1, 46.4] (95% interval).
- Mean cost per run: $0.007.
- Time per run: median 89.9 s, mean 124.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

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
