# Fixtures (2026-11-29): claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Claude Code (through T3) (arm `base-cc`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.

## Results

- Tasks: 4 of 4 in the suite. Counted runs: 11; trials per task 2 to 3 (median 3).
- Resolved: 11 of 11 runs, 100.0% [51.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [51.0, 100.0].
- Mean cost per run: $0.326 (price table 2026-11-29, `harness/config/prices.json`).
- Wall clock per run: median 27.8 s, mean 46.2 s.
- Leaderboard: ranked 1 of 5 by task-average resolution rate.
- Void runs left out: 1.

## Limitations

- Fewer than 5 trials per task: 2 to 3 (median 3).
- Tasks have different numbers of counted runs (2 to 3), so the run-level rate weights some tasks more than others; the task-averaged rate is 100.0%.
- 4 tasks (fewer than 20).
- 11 of 11 counted runs record no harness commit (no versions.repo).
- No judge scores.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/fixtures/2026-11-29/results.jsonl`](../../../records/fixtures/2026-11-29/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
