# SWE-rebench, post-hoc hard subset (17 tasks): claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max-scr`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 6 trials per task.
- Resolved: 32 of 102 runs, 31.4% [12.7, 51.0] (95% interval).
- Mean cost per run: $0.470.
- Time per run: median 273.3 s, mean 366.2 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Pools 2 batches: 17 of ext-pi-fable-medium-luna-max-scr (machine B); 85 of ext-pi-fable-medium-luna-max (machine B).
- No judge scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-luna-max-scr` against claude-fable-5-2 medium

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 84 | — |
| Resolved | 35.3% | 21.2% | +14.1 pts [-2.4, 32.9] |
| Mean cost per task | $0.622 | $0.445 | +$0.177 [-0.001, 0.354] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 17 runs of ext-pi-fable-medium-luna-max-scr, of the entry's 102
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-luna-max-scr` against gpt-6-luna max

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

### `ext-pi-fable-medium-luna-max` against claude-fable-5-2 medium

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 85 | 84 | — |
| Resolved | 30.6% | 21.2% | +9.4 pts [0.0, 21.2] |
| Mean cost per task | $0.440 | $0.445 | −$0.005 [-0.149, 0.114] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 85 runs of ext-pi-fable-medium-luna-max, of the entry's 102
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-luna)

### `ext-pi-fable-medium-luna-max` against gpt-6-luna max

The pair's planned run (swe-rebench-fable-luna) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
