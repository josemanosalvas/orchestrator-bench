# Where the planner's cost goes

Reading the repository before the first handoff takes 50–84% of planner cost in every configuration with at least 12 runs. For Astra, reasoning is about 5% of planner cost, so a lower effort level has little to save.

| Planner → executor | Runs | Planner USD per run | Reading | Writing the plan | Review | Runs with a review |
|---|---:|---:|---:|---:|---:|---:|
| Astra 6.3 high → Sol 6.2 high | 12 | 0.505 | 64% | 17% | 20% | 42% |
| Astra 6.3 high → Luna 6 max | 12 | 0.415 | 63% | 22% | 16% | 33% |
| Astra 6.3 high → Sonnet 5.5 medium | 12 | 0.376 | 76% | 21% | 2% | 8% |
| Astra 6.3 high → Opus 5.5 high | 12 | 0.365 | 76% | 24% | 0% | 0% |
| Opus 5.5 high → Luna 6 max, HARD-51 | 51 | 0.709 | 50% | 15% | 35% | 39% |
| Opus 5.5 high → Sonnet 5.5 medium, HARD-51 | 148 | 0.486 | 73% | 22% | 5% | 9% |
| Opus 5.5 high → Sonnet 5.5 medium, SWE-rebench | 44 | 0.433 | 84% | 16% | 0% | 0% |
| Fable 5.2 medium → Sonnet 5.5 high, 17 hard tasks | 34 | 0.462 | 61% | 33% | 7% | 9% |

Planner cost by token type, pooled over every run of each planner:

| Planner | Runs | First-time input | Cached input | Output | Reasoning, within output |
|---|---:|---:|---:|---:|---:|
| Astra 6.3 high | 52 | 62% | 12% | 26% | 5% |
| Opus 5.5 high | 330 | 44% | 11% | 45% | 24% |
| Fable 5.2 medium | 51 | 53% | 3% | 44% | 15% |

[All 29 configurations](results/phases.csv) cover 521 runs: the counted Pi pair runs of the [leaderboard](../../docs/leaderboard.md) and the Astra runs of the [December 13](../../docs/reports/2026-12-13-astra-pilot/README.md) and [December 19](../../docs/reports/2026-12-19-astra-executors/README.md) reports. Ten HARD-51 runs lacked matching telemetry. The pair runs of [issue #2](https://github.com/josemanosalvas/orchestrator-bench/issues/2) came later and are not covered: their telemetry stays with the contributor. T3 skill and Antigravity pairs record no per-call telemetry. Reasoning counts are the ones Pi reports.

## Reproduce

Only the maintainer holds the per-call telemetry. Pass each directory of saved runs with `--runs`.

```sh
node analysis/planner-cost/counted.mjs > counted.json
python3 analysis/planner-cost/analyze.py --counted counted.json --runs <runs> \
  --csv astra-pilot=docs/reports/2026-12-13-astra-pilot/runs.csv \
  --csv astra-pilot=docs/reports/2026-12-19-astra-executors/runs.csv \
  --out analysis/planner-cost/results/phases.csv
```

[analyze.py](analyze.py) defines the phases and keeps a run only when its telemetry adds up to the recorded cost.
