# Gemini 4 Neon: medium against high thinking

On 14 SWE-rebench tasks in Antigravity, Gemini 4 Neon cost 54% less at medium thinking than at high, with no sign that it solved fewer.

| Thinking | Solved | USD per run | Median minutes |
|---|---:|---:|---:|
| Medium | 8/14 | $1.17 | 5.1 |
| High | 7/14 | $2.56 | 10.3 |

- **Cost:** −54% at medium, 95% interval −57% to −50% over tasks. It cost less on all 14.
- **Tasks solved:** +7.1 points, 95% interval 0 to +21.4. The two differ on one task.

| Task | Medium | High |
|---|---:|---:|
| `qwenpaw-3278` | missed, $0.52 | missed, $1.35 |
| `smolvm-172` | **solved**, $1.05 | **solved**, $2.04 |
| `dbt-databricks-1428` | missed, $1.00 | missed, $2.02 |
| `pygraphistry-1277` | missed, $1.68 | missed, $4.44 |
| `mempalace-1004` | **solved**, $0.77 | **solved**, $1.34 |
| `hermes-webui-1818` | **solved**, $1.47 | **solved**, $3.19 |
| `hermes-webui-330` | missed, $2.33 | missed, $5.20 |
| `fusesoc-776` | **solved**, $0.89 | **solved**, $1.34 |
| `pdm-3759` | missed, $0.91 | missed, $1.60 |
| `fromager-1124` | missed, $0.79 | missed, $1.76 |
| `reframe-3660` | **solved**, $0.93 | **solved**, $1.95 |
| `schemathesis-3778` | **solved**, $2.20 | **solved**, $5.36 |
| `toqito-1538` | **solved**, $1.15 | **solved**, $2.68 |
| `mtplx-21` | **solved**, $0.72 | missed, $1.51 |

## Runs

The medium runs were made on December 25, 2026, after the high ones, in the same Antigravity version (1.6.2) through T3 Code. The high runs come from the [orchestrator comparison](../2026-12-25-antigravity-orchestrator/README.md), which describes the tasks.

Antigravity's quota cut off two more medium runs, on `hermes-webui-330` and `pdm-3759`. They are void, cost an estimated $1.89, and were each repeated once under a new ID.

```sh
node analysis/scripts/compare-settings.mjs --a arm=ref-agy-neon-medium --b arm=ref-agy-neon records/swe-rebench/results.jsonl
```

## Limits

- **One run per task, 14 chosen tasks.** That is too few to say which level solves more, and the solve rates do not carry over to all 44 tasks.
- **Not side by side.** Medium ran later and two runs at a time, so the times are less certain than the costs.
- **Estimated prices.** Both levels are priced as Gemini 4 Neon. Antigravity does not report cache writes, so they are missing on both sides.
