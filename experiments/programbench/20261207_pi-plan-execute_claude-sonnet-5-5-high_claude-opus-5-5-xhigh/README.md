# ProgramBench: claude-sonnet-5-5 + claude-opus-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-sonnet-high-opus-xhigh`, defined in `harness/programbench/arms.json`).
- Mode: pair.
- Planner: `claude-sonnet-5-5`, thinking high.
- Executor: `claude-opus-5-5`, thinking xhigh.
- Bash guard: off.

## Results

- Tasks: 3 of 3 in the suite. Counted runs: 3; 1 trial per task.
- Resolved: 0 of 3 runs, 0.0% [0.0, 56.1] (95%, wilson); averaged over tasks 0.0% [0.0, 56.1].
- Mean score (share of hidden tests passed): 99.1%.
- Mean cost per run: $4.319 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 1944.7 s, mean 1754.4 s.
- Leaderboard: ranked 2 of 4 by task-average resolution rate.
- Void runs left out: 1.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 3 tasks (fewer than 20).
- 3 of 3 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_pi_claude-sonnet-5-5-high/README.md) share 3 tasks. Trial counts were 3 for the pair and 3 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 0.0% | 0.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $4.319 | $3.906 | +$0.413 [-0.279, 1.529] |

No shared judged sets.

- bash guard: pair off, single allowlist

### Against the executor alone

The pair and [baseline](../20261207_pi_claude-opus-5-5-xhigh/README.md) share 3 tasks. Trial counts were 3 for the pair and 4 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 0.0% | 66.7% | −66.7 pts [-100.0, 0.0] |
| Mean cost per task | $4.319 | $7.891 | −$3.572 [-6.206, 0.067] |

No shared judged sets.

- bash guard: pair off, single allowlist

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/programbench/results.jsonl`](../../../records/programbench/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
