# SWE-bench Pro, HARD-51: claude-opus-5-5 high → gpt-6-luna max

Pi + plan-execute extension (loop on) · [`ext-pi-opus-luna-max`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 51/51 tasks, 1 trial per task.
- Resolved: 48 of 51 runs, 94.1% [84.1, 98.0] (95% interval).
- Mean cost per run: $0.734.
- Time per run: median 634.2 s, mean 873.2 s.
- Judged: 35 sets (swebench-pro-hard51), 35 sets (swebench-pro-hard51-noref).
- Leaderboard: ranked 3 of 4 by task-average resolution rate.

## Limitations

- 51 of 51 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 51 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 51 | 150 | — |
| Resolved | 94.1% | 96.7% | −2.6 pts [-9.2, 2.6] |
| Mean cost per task | $0.734 | $0.657 | +$0.077 [-0.021, 0.188] |

Judges prefer the pair in 31.0% [18.6, 43.8] of judgements (35 sets, swebench-pro-hard51).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 35 sets of swebench-pro-hard51-noref (pair preferred 28.6%)

### Against the executor alone

| 7 shared tasks | Pair | [Baseline](../20261207_pi_gpt-6-luna-max/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 7 | 7 | — |
| Resolved | 100.0% | 85.7% | +14.3 pts [0.0, 42.9] |
| Mean cost per task | $0.669 | $0.043 | +$0.626 [0.407, 0.877] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
