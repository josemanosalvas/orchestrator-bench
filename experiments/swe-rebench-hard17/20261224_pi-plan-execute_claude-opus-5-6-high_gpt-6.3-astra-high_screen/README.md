# SWE-rebench, post-hoc hard subset (17 tasks): claude-opus-5-6 high → gpt-6.3-astra high

Pi + plan-execute extension (loop on) · [`sc63-opus-astra`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 17/17 tasks, 1 trial per task.
- Resolved: 3 of 17 runs, 17.6% [6.2, 41.0] (95% interval).
- Mean cost per run: $0.820.
- Time per run: median 156.1 s, mean 255.8 s.
- Ranked by judges: 4 sets (swe-rebench-pairs), 2 sets (swe-rebench-pairs-neon).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Judges ranked its patches and gave no scores.
- On a post-hoc subset: the 17 tasks that none of the three 44-task configurations resolved on its first run; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 high

| 17 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 12.9% | +4.7 pts [-3.5, 17.6] |
| Mean cost per task | $0.820 | $0.554 | +$0.266 [0.142, 0.402] |

Judges prefer the pair in 0.0% [0.0, 65.8] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- judged also on 2 sets of swe-rebench-pairs-neon (pair preferred 0.0%)
- baseline: only the 85 runs of base-pi-opus56-high, of the entry's 173, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

### Against gpt-6.3-astra high, its better model

| 17 shared tasks | Pair | [Baseline](../20261225_pi_gpt-6.3-astra-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 17 | 85 | — |
| Resolved | 17.6% | 17.6% | +0.0 pts [-17.6, 17.6] |
| Mean cost per task | $0.820 | $0.931 | −$0.111 [-0.349, 0.115] |

Judges prefer the pair in 87.5% [75.0, 100.0] of judgements (2 sets, swe-rebench-pairs).

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 85 runs of base-pi-astra63-high, of the entry's 104, from the confirmation (swe-rebench-astra63-sol62)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
