# SWE-rebench, post-hoc varying subset (14 tasks): claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 5 trials per task.
- Resolved: 49 of 70 runs, 70.0% [50.0, 87.1] (95% interval).
- Mean cost per run: $0.726.
- Time per run: median 320.7 s, mean 404.6 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

### Against claude-fable-5-2 medium

The planned reference base-pi-fable-medium-r2 has no matching runs in this suite.

### Against gpt-6-luna max

The pair's planned run (swe-rebench-fable-luna) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
