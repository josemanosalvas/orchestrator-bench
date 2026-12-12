# Vague requests and sessions: claude-opus-5-5 + claude-sonnet-5-5 (pair)

Regenerate with `npm run build:leaderboard`.

## Configuration

- Scaffold: Claude Code + plan-execute skill (through T3) (arm `skill-t3`, defined in `harness/config/arms.json`).
- Mode: pair.
- Planner: `claude-opus-5-5`, thinking high.
- Executor: `claude-sonnet-5-5`, thinking medium.
- Session kind: session; scripted user: direct.
- Inferred `executor.thinking`: inferred: docs/reports/2026-11-29-fixture-study/README.md arm list (the skill delegates to claude-sonnet-5-5 at effort medium); no record or arms file states it.

## Results

- Tasks: 3 of 3 in the suite's scripted sessions (session/session). Counted runs: 6; 2 trials per task.
- Resolved: 6 of 6 runs, 100.0% [43.9, 100.0] (95%, wilson-over-tasks); averaged over tasks 100.0% [43.9, 100.0].
- Mean cost per run: $5.252 (price table sbp-2026-12-05, `harness/swebench/prices.json`).
- Wall clock per run: median 1046.1 s, mean 1153.1 s.
- Judged: 6.33 on 6 sets of long-vague-session/r4 (median across judgements per set, then mean).
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- Fewer than 5 trials per task: 2 on every task.
- 3 tasks (fewer than 20).
- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- Judged on 6 sets (fewer than 10).
- Inferred: executor.thinking.

## Against each model alone

Differences are pair minus baseline. Resolution and cost weight shared tasks equally. See [matching details](results/results.json).

### Against the planner alone

The pair and [baseline](../20261207_claude-code_claude-opus-5-5-high_session-direct/README.md) share 3 tasks. Trial counts were 6 for the pair and 6 for the baseline.

| Metric | Pair | Baseline | Difference [95%] |
|---|---:|---:|---:|
| Resolved | 100.0% | 100.0% | +0.0 pts [0.0, 0.0] |
| Mean cost per task | $5.252 | $3.030 | +$2.221 [1.897, 2.572] |
| Judged | 6.33 | 7.83 | −1.50 [-2.33, -0.83] (6, long-vague-session/r4) |

- scaffolds differ: pair Claude Code + plan-execute skill (through T3), single Claude Code (through T3)
- pair: executor.thinking inferred, not recorded (source in the entry's metadata.yaml)

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in claude-code, session with a direct user. No single-model configuration of claude-sonnet-5-5 at medium in claude-code ran in this suite.

Excluded alternatives

- 20261207_claude-code_claude-opus-5-5-high_session-direct (another model (claude-opus-5-5) in the same scaffold)

## Files

- [`metadata.yaml`](metadata.yaml): configuration, task source, grading, harness commits, price basis.
- [`results/results.json`](results/results.json): counts, run ids, per-task trials, statistics.
- Records: [`records/session/results.jsonl`](../../../records/session/results.jsonl). Definitions: [analysis/README.md](../../../analysis/README.md#statistics).
