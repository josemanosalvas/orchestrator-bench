# SWE-bench Pro, HARD-51: claude-opus-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-opus-medium`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-opus-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 15 of 51 in the suite. Counted runs: 15; 1 trial per task.
- Resolved: 14 of 15 runs, 93.3% [70.2, 98.8] (95%, wilson); averaged over tasks 93.3% [70.2, 98.8].
- Mean cost per run: $0.469 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 401.9 s, mean 559.2 s.
- Judged: 6.32 on 14 sets of swebench-pro-thinking-screen (median across judgements per set, then mean).
- Leaderboard: unranked (task set A). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 15 tasks (fewer than 20).
- 8 of 15 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
