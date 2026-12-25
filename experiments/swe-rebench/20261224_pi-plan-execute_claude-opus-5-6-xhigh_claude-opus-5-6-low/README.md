# SWE-rebench: claude-opus-5-6 xhigh → claude-opus-5-6 low

Pi + plan-execute extension (loop on) · [`ext-pi-opus56-xhigh-opus56-low-g`](../../../harness/swebench/arms.json) · pair

- Bash guard: allowlist.

## Results

- Coverage: 8/44 tasks, 1 trial per task.
- Resolved: 5 of 8 runs, 62.5% [30.6, 86.3] (95% interval).
- Mean cost per run: $0.799.
- Time per run: median 373.8 s, mean 1015.7 s.
- Leaderboard: not ranked: it ran 8/44 tasks (task set B). Estimated on all 44: ≈63.2% [42.2, 82.6], about place 10 of the 25 ranked.

## Limitations

- No judge scores.
- Ran 8/44 tasks: the rate on all 44 is estimated from the 25 ranked rows.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against claude-opus-5-6 xhigh, its better model

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 62.5% | +0.0 pts [-37.5, 37.5] |
| Mean cost per task | $0.799 | $1.070 | −$0.271 [-0.584, -0.040] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

### Against claude-opus-5-6 low

| 8 shared tasks | Pair | [Baseline](../20261224_pi_claude-opus-5-6-low/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 8 | 8 | — |
| Resolved | 62.5% | 50.0% | +12.5 pts [0.0, 37.5] |
| Mean cost per task | $0.799 | $0.452 | +$0.347 [0.279, 0.412] |

No shared judged sets.

- shell allowlist: on for the pair's planner, never for a single model

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swe-rebench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
