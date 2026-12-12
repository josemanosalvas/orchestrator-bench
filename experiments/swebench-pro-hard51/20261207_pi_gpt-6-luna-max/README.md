# SWE-bench Pro, HARD-51: gpt-6-luna

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-luna-max`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `gpt-6-luna`, thinking max.
- Bash guard: allowlist.

## Results

- Tasks: 7 of 51 in the suite. Counted runs: 7; 1 trial per task.
- Resolved: 6 of 7 runs, 85.7% [48.7, 97.4] (95%, wilson); averaged over tasks 85.7% [48.7, 97.4].
- Mean cost per run: $0.043 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 691.5 s, mean 995.2 s.
- Leaderboard: unranked (task set C). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 7 tasks (fewer than 20).
- 7 of 7 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- Task set chosen from earlier results: 6 of these 7 are the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
