# SWE-bench Pro, HARD-51: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi-opus-sonnet-max`, defined in `harness/swebench/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking max.
- Bash guard: allowlist.

## Results

- Tasks: 2 of 51 in the suite. Counted runs: 2; 1 trial per task.
- Resolved: 2 of 2 runs, 100.0% [34.2, 100.0] (95%, wilson); averaged over tasks 100.0% [34.2, 100.0].
- Mean cost per run: $2.053 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 759.2 s, mean 759.2 s.
- Leaderboard: unranked (task set G). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 2 tasks (fewer than 20).
- 2 of 2 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261206_pi_claude-opus-5-5-high/README.md) share 2 tasks. Trial counts were 2 for the pair and 6 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $2.053 | $1.027 | +$1.026 [0.498, 1.555] |

No shared judged sets.

### Against the executor alone

No match for claude-sonnet-5-5 at max, alone, in pi. No single-model configuration of claude-sonnet-5-5 at max in pi ran in this suite.

Excluded alternatives

- 20261206_pi_claude-sonnet-5-5-medium (same model at medium, not max)
- 20261206_pi_claude-sonnet-5-5-high (same model at high, not max)
- 20261206_pi_claude-sonnet-5-5-xhigh (same model at xhigh, not max)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
