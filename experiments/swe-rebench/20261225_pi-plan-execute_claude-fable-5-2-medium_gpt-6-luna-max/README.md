# SWE-rebench: claude-fable-5-2 medium → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 5 trials per task.
- Resolved: 147 of 220 runs, 66.8% [53.6, 79.1] (95% interval).
- Mean cost per run: $0.595.
- Time per run: median 294.4 s, mean 407.3 s.
- Leaderboard: ranked 2 of 29 by task-average resolution rate.

## Limitations

- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 220 | 218 | — |
| Resolved | 66.8% | 64.5% | +2.3 pts [-1.8, 7.3] |
| Mean cost per task | $0.595 | $0.522 | +$0.073 [-0.012, 0.158] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-fable-luna)

### Against gpt-6-luna max

The pair's planned run (swe-rebench-fable-luna) has no counted run of gpt-6-luna at max alone; matching runs of other plans, not used: 20261224_pi_gpt-6-luna-max_screen.

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
