# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.2-sol high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-sol62-high-luna-max-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 9/14 tasks, 1 trial per task.
- Resolved: 1 of 9 runs, 11.1% [2.0, 43.5] (95% interval).
- Mean cost per run: $0.161.
- Time per run: median 763 s, mean 661.6 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

### Against gpt-6.2-sol high

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6.2-sol at high alone; matching runs of other plans, not used: 20261225_pi_gpt-6.2-sol-high.

Excluded alternatives

- 20261226_pi_gpt-6.2-sol-low_screen (same model at low, not high)

### Against gpt-6-luna max

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
