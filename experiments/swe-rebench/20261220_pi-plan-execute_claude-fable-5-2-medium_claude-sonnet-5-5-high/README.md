# SWE-rebench: claude-fable-5-2 medium → claude-sonnet-5-5 high

Pi + plan-execute extension (loop on) · [`ext-pi-fable-medium-sonnet-high`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 44/44 tasks, 1 trial per task.
- Resolved: 29 of 44 runs, 65.9% [51.1, 78.1] (95% interval).
- Mean cost per run: $0.638.
- Time per run: median 135.1 s, mean 245.4 s.
- Ranked by judges: 16 sets (swe-rebench-settings).
- Leaderboard: ranked 2 of 32 by task-average resolution rate.
- Set aside as outcome-dependent, 36 runs: made on a post-hoc subset after it was chosen; counted in that subset's suite (`swe-rebench-hard17`).
- Set aside as outcome-dependent, 10 runs: a later run of this configuration on a task it had already run; full-suite statistics use first runs only.

## Limitations

- Judges ranked its patches and gave no scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-fable-5-2 medium

| 44 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 44 | 218 | — |
| Resolved | 65.9% | 64.5% | +1.4 pts [-3.6, 7.3] |
| Mean cost per task | $0.638 | $0.522 | +$0.116 [0.054, 0.182] |

Judges prefer the pair in 59.4% [39.6, 78.1] of judgements (16 sets, swe-rebench-settings).

- shell allowlist: on for the pair's planner, never for a single model
- judged (swe-rebench-settings): in 16 of 16 sets the baseline's patch is from another batch of its configuration
- baseline: only the 218 runs of base-pi-fable-medium-r2, of the entry's 250, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-prompt-study-fable)

### Against claude-sonnet-5-5 high

No single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite.

Excluded alternatives

- 20261206_pi_claude-sonnet-5-5-medium (same model at medium, not high)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
