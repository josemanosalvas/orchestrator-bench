# Fixtures (2026-11-29): claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Claude Code + plan-execute skill (through T3) (arm `skill-t3`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Inferred `executor.thinking`: inferred: docs/reports/2026-11-29-fixture-study/README.md arm list (the skill delegates to claude-sonnet-5-5 at effort medium); no record or arms file states it.

## Results

- Tasks: 4 of 4 in the suite. Counted runs: 11; trials per task 2 to 3 (median 3).
- Resolved: 11 of 11 runs, 100.0% [51.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [51.0, 100.0].
- Mean cost per run: $0.509 (price table 2026-11-29, `harness/config/prices.json`).
- Wall clock per run: median 39.8 s, mean 63.5 s.
- Leaderboard: ranked 1 of 5 by task-average resolution rate.
- Void runs left out: 1.
- Runs of a superseded version left out: 4.

## Limitations

- Fewer than 5 trials per task: 2 to 3 (median 3).
- Tasks have different numbers of counted runs (2 to 3), so the run-level rate weights some tasks more than others; the task-averaged rate is 100.0%.
- 4 tasks (fewer than 20).
- 11 of 11 counted runs record no harness commit (no versions.repo).
- No judge scores.
- Inferred: executor.thinking.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261129_claude-code_claude-opus-5-5-high/README.md) share 4 tasks. Trial counts were 11 for the pair and 11 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $0.519 | $0.330 | +$0.189 [0.079, 0.268] |

No shared judged sets.

- scaffolds differ: pair Claude Code + plan-execute skill (through T3), single Claude Code (through T3)
- pair: executor.thinking inferred, not recorded (source in the entry's metadata.yaml)

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in claude-code. No single-model configuration of claude-sonnet-5-5 at medium in claude-code ran in this suite.

Excluded alternatives

- 20261129_claude-code_claude-opus-5-5-high (another model (claude-opus-5-5) in the same scaffold)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/fixtures/2026-11-29/results.jsonl`](../../../records/fixtures/2026-11-29/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
