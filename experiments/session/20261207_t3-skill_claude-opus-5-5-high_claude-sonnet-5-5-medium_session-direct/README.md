# Vague requests and sessions: claude-opus-5-5 high → claude-sonnet-5-5 medium

Claude Code + plan-execute skill (through T3) · [`skill-t3`](../../../harness/config/arms.json) · pair

- Session kind: session; scripted user: direct.
- Inferred from usage: executor.thinking. See [sources](metadata.yaml).

## Results

- Coverage: 3/3 tasks in scripted sessions, 2 trials per task.
- Resolved: 6 of 6 runs, 100.0% [43.9, 100.0] (95% interval).
- Mean cost per run: $5.252.
- Time per run: median 1046.1 s, mean 1153.1 s.
- Judged: 6 sets (long-vague-session/r4).
- Leaderboard: ranked 1 of 5 by task-average resolution rate.

## Limitations

- 6 of 6 counted runs ran from a harness checkout with uncommitted changes (versions.repo.dirty).
- Judged on 6 sets (fewer than 10).

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 3 shared tasks | Pair | [Baseline](../20261207_claude-code_claude-opus-5-5-high_session-direct/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 6 | 6 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-56.1, 56.1] |
| Mean cost per task | $5.252 | $3.031 | +$2.221 [1.897, 2.572] |

Judges prefer the pair in 16.7% [0.0, 50.0] of judgements (6 sets on 3 tasks, long-vague-session/r4).

- scaffolds differ: pair Claude Code + plan-execute skill (through T3), single Claude Code (through T3)
- pair: executor.thinking inferred, not recorded (source in the entry's metadata.yaml)

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in claude-code, session with a direct user. No single-model configuration of claude-sonnet-5-5 at medium in claude-code ran in this suite.

Excluded alternatives

- 20261207_claude-code_claude-opus-5-5-high_session-direct (another model (claude-opus-5-5) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/session/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
