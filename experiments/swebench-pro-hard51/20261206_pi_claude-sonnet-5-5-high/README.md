# SWE-bench Pro, HARD-51: claude-sonnet-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-sonnet-high`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-sonnet-5-5`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 15 of 51 in the suite. Counted runs: 15; 1 trial per task.
- Resolved: 13 of 15 runs, 86.7% [62.1, 96.3] (95%, wilson); averaged over tasks 86.7% [62.1, 96.3].
- Mean cost per run: $0.197 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 203.9 s, mean 418.2 s.
- Judged: 4.92 on 13 sets of swebench-pro-thinking-screen (median across judgements per set, then mean).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 15 tasks (fewer than 20).
- 8 of 15 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
