# Fixtures (2026-11-29): claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi + plan-execute extension (loop on) (arm `ext-pi`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 4 of 4 in the suite. Counted runs: 12; 3 trials per task.
- Resolved: 12 of 12 runs, 100.0% [51.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [51.0, 100.0].
- Mean cost per run: $0.174 (price table 2026-11-29, `harness/config/prices.json`).
- Wall clock per run: median 41.2 s, mean 50.7 s.
- Leaderboard: ranked 1 of 5 by task-average resolution rate.
- Runs of a superseded version left out: 24.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 4 tasks (fewer than 20).
- 12 of 12 counted runs record no harness commit (no versions.repo).
- No judge scores.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261203_pi_claude-opus-5-5-high/README.md) share 4 tasks. Trial counts were 12 for the pair and 12 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 91.7% | +8.3 pts [0.0, 25.0] |
| Mean cost per task | $0.174 | $0.141 | +$0.034 [-0.028, 0.132] |

No shared judged sets.

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in pi. No single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/fixtures/2026-11-29/results.jsonl`](../../../records/fixtures/2026-11-29/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
