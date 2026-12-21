# ProgramBench: claude-sonnet-5-5 high → claude-opus-5-5 xhigh

Pi + plan-execute extension (loop on) · [`ext-pi-sonnet-high-opus-xhigh`](../../../harness/programbench/arms.json) · pair

- Bash guard: off.

## Results

- Coverage: 3/3 tasks, 1 trial per task.
- Resolved: 0 of 3 runs, 0.0% [0.0, 56.1] (95% interval).
- Mean score (share of hidden tests passed): 99.1%.
- Mean cost per run: $4.319.
- Time per run: median 1944.7 s, mean 1754.4 s.
- Leaderboard: ranked 2 of 4 by task-average resolution rate.
- Void runs left out: 1.

## Limitations

- 3 of 3 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 3 shared tasks | Pair | [Baseline](../20261207_pi_claude-sonnet-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 3 | — |
| Resolved | 0.0% | 0.0% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $4.319 | $3.906 | +$0.413 [-0.279, 1.529] |

No shared judged sets.

- bash guard: pair off, single allowlist

### Against the executor alone

| 3 shared tasks | Pair | [Baseline](../20261207_pi_claude-opus-5-5-xhigh/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 3 | 4 | — |
| Resolved | 0.0% | 66.7% | −66.7 pts [-100.0, 0.0] |
| Mean cost per task | $4.319 | $7.891 | −$3.572 [-6.206, 0.067] |

No shared judged sets.

- bash guard: pair off, single allowlist

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/programbench/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
