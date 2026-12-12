# Long tasks: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi`, defined in `harness/config/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 6 of 6 in the suite. Counted runs: 24; 4 trials per task.
- Resolved: 24 of 24 runs, 100.0% [61.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [61.0, 100.0].
- Mean cost per run: $0.748 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 352.8 s, mean 482.6 s.
- Judged: 8.19 on 18 sets of long-vague-session/r1 (median across judgements per set, then mean). Also: 7.94 on 18 sets of long-vague-session/r2.
- Leaderboard: ranked 1 of 6 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 4 on every task.
- 6 tasks (fewer than 20).
- 24 of 24 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/long/results.jsonl`](../../../records/long/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
