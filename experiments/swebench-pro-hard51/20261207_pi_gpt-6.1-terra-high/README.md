# SWE-bench Pro, HARD-51: gpt-6.1-terra

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Pi, plan-execute extension loaded with its loop off (arm `base-pi-terra`, defined in `harness/swebench/arms.json`).
- Mode: single.
- Model: `gpt-6.1-terra`, thinking high.
- Bash guard: allowlist.

## Results

- Tasks: 6 of 51 in the suite. Counted runs: 6; 1 trial per task.
- Resolved: 5 of 6 runs, 83.3% [43.6, 97.0] (95%, wilson); averaged over tasks 83.3% [43.6, 97.0].
- Mean cost per run: $0.054 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 134.6 s, mean 380.7 s.
- Leaderboard: unranked (task set E). Compare only within this task set.

## Limitations

- Fewer than 5 trials per task: 1 on every task.
- 6 tasks (fewer than 20).
- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- No judge scores.
- Task set chosen from earlier results: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/swebench-pro/results.jsonl`](../../../records/swebench-pro/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
