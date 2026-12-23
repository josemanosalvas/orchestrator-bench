# SWE-bench Pro, HARD-51: claude-opus-5-5 high → claude-sonnet-5-5 medium

Pi + plan-execute extension (loop on) · [`ext-pi`](../../../harness/config/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 51/51 tasks, 2 to 3 trials (median 3) per task.
- Resolved: 149 of 152 runs, 98.0% [95.4, 100.0] (95% interval).
- Mean cost per run: $0.694.
- Time per run: median 224.8 s, mean 336.8 s.
- Judged: 44 sets (swebench-pro-hard51), 15 sets (swebench-pro-thinking-screen), 44 sets (swebench-pro-hard51-noref).
- Leaderboard: ranked 1 of 4 by task-average resolution rate.
- Void runs left out: 1.
- Retried infrastructure failures: 25.
- Excluded repeat attempts: `sbp-h51-teleport-1316e672-ext-pi-r3`, `sbp-h51-tutanota-f373ac38-ext-pi-r3`, `sbp-h51-webclients-e65cc5f3-ext-pi-r3`.

## Limitations

- 152 of 152 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 51 shared tasks | Pair | [Baseline](../20261206_pi_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 152 | 150 | — |
| Resolved | 98.0% | 96.7% | +1.3 pts [-2.0, 4.6] |
| Mean cost per task | $0.693 | $0.657 | +$0.037 [-0.013, 0.081] |

Judges prefer the pair in 23.5% [13.6, 34.1] of judgements (44 sets, swebench-pro-hard51).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 44 sets of swebench-pro-hard51-noref (pair preferred 21.6%), 15 sets of swebench-pro-thinking-screen (pair preferred 13.3%)

### Against the executor alone

| 51 shared tasks | Pair | [Baseline](../20261206_pi_claude-sonnet-5-5-medium/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 152 | 153 | — |
| Resolved | 98.0% | 73.9% | +24.2 pts [15.0, 34.0] |
| Mean cost per task | $0.693 | $0.106 | +$0.588 [0.506, 0.673] |

Judges prefer the pair in 92.0% [85.6, 97.3] of judgements (44 sets, swebench-pro-hard51).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 44 sets of swebench-pro-hard51-noref (pair preferred 93.2%)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
