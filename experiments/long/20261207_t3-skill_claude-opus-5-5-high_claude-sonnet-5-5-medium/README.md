# Long tasks: claude-opus-5-5 high → claude-sonnet-5-5 medium

Claude Code + plan-execute skill (through T3) · [`skill-t3`](../../../harness/config/arms.json) · pair

- Inferred from usage: executor.thinking. See [sources](metadata.yaml).

## Results

- Coverage: 6/6 tasks, 3 trials per task.
- Resolved: 18 of 18 runs, 100.0% [61.0, 100.0] (95% interval).
- Mean cost per run: $1.325.
- Time per run: median 353.1 s, mean 396.8 s.
- Judged: 18 sets (long-vague-session/r2).
- Leaderboard: ranked 1 of 6 by task-average resolution rate.

## Limitations

- 5 of 18 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 6 shared tasks | Pair | [Baseline](../20261207_claude-code_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 18 | 18 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-39.0, 39.0] |
| Mean cost per task | $1.325 | $1.091 | +$0.233 [-0.038, 0.443] |

Judges prefer the pair in 19.4% [2.8, 41.7] of judgements (18 sets on 6 tasks, long-vague-session/r2).

- scaffolds differ: pair Claude Code + plan-execute skill (through T3), single Claude Code (through T3)
- pair: executor.thinking inferred, not recorded (source in the entry's metadata.yaml)
- harness checkout with uncommitted changes: pair 28% of runs, single 33%

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in claude-code. No single-model configuration of claude-sonnet-5-5 at medium in claude-code ran in this suite.

Excluded alternatives

- 20261207_claude-code_claude-opus-5-5-high (another model (claude-opus-5-5) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/long/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
