# SWE-rebench: claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max-scr`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 31 of 44 runs, 70.5% [55.8, 81.8] (95% interval).
- Mean cost per run: $0.612.
- Time per run: median 306.2 s, mean 414.9 s.
- Leaderboard: ranked 1 of 29 by task-average resolution rate.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 70.5% | 64.5% | +5.9 pts [-0.5, 13.6] |
| Mean cost per task | $0.612 | $0.522 | +$0.090 [-0.026, 0.224] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-mix-screens)

### Against gpt-6-luna max

The pair's planned run (swe-rebench-mix-screens) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
