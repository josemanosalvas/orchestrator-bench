# SWE-bench Pro, HARD-51: claude-sonnet-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-sonnet-xhigh`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-sonnet-5-5`, thinking xhigh.
- Bash guard: allowlist.

## Results

- Tasks: 5 of 51 in the suite. Counted runs: 5; 1 trial per task.
- Resolved: 5 of 5 runs, 100.0% [56.5, 100.0] (95%, wilson); averaged over tasks 100.0% [56.5, 100.0].
- Mean cost per run: $0.696 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 708.8 s, mean 837.4 s.
- Leaderboard: unranked (task set F). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 5 tasks (fewer than 20).
- 4 of 5 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
