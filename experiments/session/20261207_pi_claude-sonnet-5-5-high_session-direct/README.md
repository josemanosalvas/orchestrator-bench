# Vague requests and sessions: claude-sonnet-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-sonnet-5-5`, thinking high.
- Session kind: session; scripted user: direct.
- Bash guard: allowlist.

## Results

- Tasks: 3 of 3 in the suite's scripted sessions (session/session). Counted runs: 6; 2 trials per task.
- Resolved: 6 of 6 runs, 100.0% [43.9, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [43.9, 100.0].
- Mean cost per run: $0.493 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 325.3 s, mean 344.1 s.
- Judged: 5.50 on 6 sets of long-vague-session/r4 (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 2 on every task.
- 3 tasks (fewer than 20).
- Judged on 6 sets (fewer than 10).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/session/results.jsonl`](../../../records/session/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
