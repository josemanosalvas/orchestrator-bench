# Long tasks: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Claude Code (through T3) (arm `base-cc`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.

## Results

- Tasks: 6 of 6 in the suite. Counted runs: 18; 3 trials per task.
- Resolved: 18 of 18 runs, 100.0% [61.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [61.0, 100.0].
- Mean cost per run: $1.091 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 295.9 s, mean 354.8 s.
- Judged: 8.08 on 18 sets of long-vague-session/r2 (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 6 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 6 tasks (fewer than 20).
- 6 of 18 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/long/results.jsonl`](../../../records/long/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
