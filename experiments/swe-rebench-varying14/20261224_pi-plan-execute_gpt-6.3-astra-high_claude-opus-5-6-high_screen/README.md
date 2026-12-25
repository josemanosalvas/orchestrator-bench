# SWE-rebench, post-hoc varying subset (14 tasks): gpt-6.3-astra high → claude-opus-5-6 high

Pi + plan-execute extension (loop on) · [`sc63-astra-opus`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 14/14 tasks, 1 trial per task.
- Resolved: 5 of 14 runs, 35.7% [16.3, 61.2] (95% interval).
- Mean cost per run: $0.788.
- Time per run: median 260.5 s, mean 455.5 s.
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- No judge scores.
- On a post-hoc subset: the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once; only runs made after it was chosen count.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against gpt-6.3-astra high, its better model

| 14 shared tasks | Pair | [Baseline](../20261224_pi_gpt-6.3-astra-high_screen/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 14 | — |
| Resolved | 35.7% | 57.1% | −21.4 pts [-42.9, 0.0] |
| Mean cost per task | $0.788 | $1.280 | −$0.492 [-0.747, -0.291] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 high

| 14 shared tasks | Pair | [Baseline](../20261225_pi_claude-opus-5-6-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 14 | 70 | — |
| Resolved | 35.7% | 48.6% | −12.9 pts [-28.6, -1.4] |
| Mean cost per task | $0.788 | $0.665 | +$0.123 [-0.096, 0.345] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model
- baseline: only the 70 runs of base-pi-opus56-high, of the entry's 144, from base-pi-opus56-high, specified by the pair's plan (swe-rebench-astra63-screen)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
