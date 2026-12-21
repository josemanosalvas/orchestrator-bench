# Fixtures (2026-11-29): claude-opus-5-5 high → claude-sonnet-5-5 medium

Claude Code + plan-execute skill (through T3) · [`skill-t3`](../../../harness/config/arms.json) · pair

- Inferred from usage: executor.thinking. See [sources](metadata.yaml).

## Results

- Coverage: 4/4 tasks, 2 to 3 trials (median 3) per task.
- Resolved: 11 of 11 runs, 100.0% [51.0, 100.0] (95% interval).
- Mean cost per run: $0.509.
- Time per run: median 39.8 s, mean 63.5 s.
- Leaderboard: ranked 1 of 5 by task-average resolution rate.
- Void runs left out: 1.
- Runs of a superseded version left out: 4.

## Limitations

- 11 of 11 counted runs record no harness commit (no versions.repo).
- No judge scores.

## Single-model comparisons

Differences are pair minus baseline. Each shared task has equal weight for resolution and cost.

### Against the planner alone

| 4 shared tasks | Pair | [Baseline](../20261129_claude-code_claude-opus-5-5-high/README.md) | Difference [95%] |
|---|---:|---:|---:|
| Trials | 11 | 11 | — |
| Resolved | 100.0% | 100.0% | +0.0 pts [-49.0, 49.0] |
| Mean cost per task | $0.519 | $0.329 | +$0.189 [0.079, 0.268] |

No shared judged sets.

- scaffolds differ: pair Claude Code + plan-execute skill (through T3), single Claude Code (through T3)
- pair: executor.thinking inferred, not recorded (source in the entry's metadata.yaml)

### Against the executor alone

No match for claude-sonnet-5-5 at medium, alone, in claude-code. No single-model configuration of claude-sonnet-5-5 at medium in claude-code ran in this suite.

Excluded alternatives

- 20261129_claude-code_claude-opus-5-5-high (another model (claude-opus-5-5) in the same scaffold)

[Configuration and prices](metadata.yaml) · [Run details](results/results.json) · [Records](../../../records/fixtures/2026-11-29/results.jsonl) · [Methods](../../../analysis/README.md#statistics) · [Flags](../../../docs/leaderboard.md#flags)
