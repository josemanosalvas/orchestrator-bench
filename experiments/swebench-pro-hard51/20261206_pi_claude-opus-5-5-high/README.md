# SWE-bench Pro, HARD-51: claude-opus-5-5 high

Pi, plan-execute extension loaded with its loop off · [`base-pi`](../../../harness/config/arms.json) · single

- Bash guard: allowlist.

## Results

- Coverage: 51/51 tasks, 1 to 3 trials (median 3) per task.
- Resolved: 145 of 150 runs, 96.7% [92.8, 99.3] (95% interval).
- Task average: 96.7% [92.8, 99.4].
- Mean cost per run: $0.659.
- Time per run: median 316.7 s, mean 435.5 s.
- Patch scores: 7.88 (44 sets, swebench-pro-hard51), 8.13 (15 sets, swebench-pro-thinking-screen), 7.67 (44 sets, swebench-pro-hard51-noref).
- Leaderboard: ranked 2 of 4 by task-average resolution rate.
- Void runs left out: 3.
- Retried infrastructure failures: 26.
- Excluded repeat attempts: `sbp-h51-element-web-5dfde12c-base-pi-r3`, `sbp-h51-qutebrowser-3e21c821-base-pi-r3`, `sbp-h51-webclients-e65cc5f3-base-pi-r3`.

## Limitations

- 150 of 150 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/swebench-pro/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
