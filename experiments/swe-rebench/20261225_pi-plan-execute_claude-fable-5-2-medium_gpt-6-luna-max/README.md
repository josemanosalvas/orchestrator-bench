# SWE-rebench: claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max-scr`](../../../harness/swebench/arms.json), [`ext-pi-fable-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 6 trials per task.
- Resolved: 178 of 264 runs, 67.4% [54.2, 79.9] (95% interval).
- Mean cost per run: $0.598.
- Time per run: median 296.7 s, mean 408.5 s.
- Leaderboard: ranked 1 of 28 by task-average resolution rate.

## Limitations

- Pools 2 batches: 44 of ext-pi-fable-medium-luna-max-scr (machine B); 220 of ext-pi-fable-medium-luna-max (machine B).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### `ext-pi-fable-medium-luna-max-scr` against claude-fable-5-2 medium

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 70.5% | 64.5% | +5.9 pts [-0.5, 13.6] |
| Mean cost per task | $0.612 | $0.522 | +$0.090 [-0.026, 0.224] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 44 runs of ext-pi-fable-medium-luna-max-scr, of the entry's 264
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### `ext-pi-fable-medium-luna-max` against claude-fable-5-2 medium

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 218 | — |
| Resolved | 66.8% | 64.5% | +2.3 pts [-1.8, 7.3] |
| Mean cost per task | $0.595 | $0.522 | +$0.073 [-0.012, 0.158] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- pair: only the 220 runs of ext-pi-fable-medium-luna-max, of the entry's 264
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-luna)

### `ext-pi-fable-medium-luna-max-scr` against gpt-6-luna max

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

### `ext-pi-fable-medium-luna-max` against gpt-6-luna max

The pair's planned run (swe-rebench-fable-luna) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
