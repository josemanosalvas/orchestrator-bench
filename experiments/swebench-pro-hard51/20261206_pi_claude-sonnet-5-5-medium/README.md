# SWE-bench Pro, HARD-51: claude-sonnet-5-5

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-sonnet`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `claude-sonnet-5-5`, thinking medium.
- Bash guard: allowlist.

## Results

- Tasks: 51 of 51 in the suite. Counted runs: 153; 3 trials per task.
- Resolved: 113 of 153 runs, 73.9% [64.0, 83.0] (95%, task-bootstrap); averaged over tasks 73.9% [63.4, 83.7].
- Mean cost per run: $0.105 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 57.2 s, mean 107.1 s.
- Judged: 4.47 on 44 sets of swebench-pro-hard51 (median across judgements per set, then mean). Also: 4.63 on 44 sets of swebench-pro-hard51-noref.
- Leaderboard: ranked 4 of 4 by task-average resolution rate.
- Infrastructure failures replaced by a later run under the same id (no model output, zero cost, no change): 25.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 153 of 153 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
