# SWE-rebench, post-hoc hard subset (17 tasks): gpt-6.3-astra high → claude-fable-5-2 medium

Pi + plan-execute extension (loop on) · [`sc63-astra-fable`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 2 of 17 runs, 11.8% [3.3, 34.3] (95% interval).
- Mean cost per run: $0.962.
- Time per run: median 214.2 s, mean 246.2 s.
- Ranked by judges: 1 set (swe-rebench-pairs), 1 set (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.
- Void runs left out: 1.
- Retried infrastructure failures: 1.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 11.8% | 17.6% | −5.9 pts [-23.5, 11.8] |
| Mean cost per task | $0.962 | $0.931 | +$0.031 [-0.203, 0.202] |

Judges prefer the pair in 100.0% [no interval] of judgements (1 set, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 1 set of swe-rebench-pairs-neon (pair preferred 100.0%)
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the confirmation (swe-rebench-astra63-sol62)

### Against claude-fable-5-2 medium, its better model

| 17 shared tasks | Pair | [Baseline](../20261221_pi_claude-fable-5-2-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 84 | — |
| Resolved | 11.8% | 21.2% | −9.4 pts [-29.4, 10.6] |
| Mean cost per task | $0.962 | $0.445 | +$0.516 [0.396, 0.652] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 133, from base-pi-fable-medium-r2, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
