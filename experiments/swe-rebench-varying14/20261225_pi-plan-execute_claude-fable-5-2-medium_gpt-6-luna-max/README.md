# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max-scr`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 6 trials per task.
- Resolved: 60 of 84 runs, 71.4% [51.2, 89.3] (95% interval).
- Mean cost per run: $0.711.
- Time per run: median 304.7 s, mean 402.3 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 14 of ext-pi-fable-medium-luna-max-scr (machine B); 70 of ext-pi-fable-medium-luna-max (machine B).
- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

### `ext-pi-fable-medium-luna-max-scr` against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### `ext-pi-fable-medium-luna-max-scr` against gpt-6-luna max

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

### `ext-pi-fable-medium-luna-max` against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### `ext-pi-fable-medium-luna-max` against gpt-6-luna max

The pair's planned run (swe-rebench-fable-luna) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
