# Long tasks: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Claude Code + plan-execute skill (through T3) (arm `skill-t3`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Inferred `executor.thinking`: inferred: docs/reports/2026-11-29-fixture-study/README.md arm list (the skill delegates to claude-sonnet-5-5 at effort medium); no record or arms file states it.

## Results

- Tasks: 6 of 6 in the suite. Counted runs: 18; 3 trials per task.
- Resolved: 18 of 18 runs, 100.0% [61.0, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [61.0, 100.0].
- Mean cost per run: $1.325 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 353.1 s, mean 396.8 s.
- Judged: 7.08 on 18 sets of long-vague-session/r2 (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 6 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 3 on every task.
- 6 tasks (fewer than 20).
- 5 of 18 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- Inferred: executor.thinking.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_claude-code_claude-opus-5-5-high/README.md) share 6 tasks. Trial counts were 18 for the pair and 18 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $1.325 | $1.091 | +$0.234 [-0.038, 0.443] |
| Judged | 7.08 | 8.08 | −1.00 [-1.53, -0.47] (18, long-vague-session/r2) |

- scaffolds differ: pair Claude Code + plan-execute skill (through T3), single Claude Code (through T3)
- pair: executor.thinking inferred, not recorded (source in the entry's metadata.yaml)
- harness checkout with uncommitted changes: pair 28% of runs, single 33%

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in claude-code. No single-model configuration of claude-sonnet-5-5 at medium in claude-code ran in this suite.

Excluded alternatives

- 20261207_claude-code_claude-opus-5-5-high (another model (claude-opus-5-5) in the same scaffold)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/long/results.jsonl`](../../../records/long/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
