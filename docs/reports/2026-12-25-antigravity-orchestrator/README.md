# Antigravity's orchestrator against Gemini 4 Neon alone

On 14 SWE-rebench tasks, Antigravity's Orchestrator (Neon) mode cost 36% more than Gemini 4 Neon alone, with no sign that it solved more. A [later report](../2026-12-28-antigravity-44-tasks/README.md) covers all 44 tasks.

| Configuration | Solved | USD per run | Median minutes |
|---|---:|---:|---:|
| Orchestrator (Neon) | 6/14 | $3.48 | 11.1 |
| Neon alone | 7/14 | $2.56 | 10.3 |

- **Cost:** +36% for the orchestrator, 95% interval +28% to +46% over tasks. It cost more on all 14.
- **Tasks solved:** −7.1 points, 95% interval −21.4 to 0. The two differ on one task.

The orchestrator model hands work to a Flash worker. Over the 14 tasks it cost $35.60 by itself, about what Neon alone cost for the whole job ($35.80). The worker added $13.15.

| Task | Orchestrator | Neon alone |
|---|---:|---:|
| `qwenpaw-3278` | missed, $1.78 | missed, $1.35 |
| `smolvm-172` | missed, $2.87 | **solved**, $2.04 |
| `dbt-databricks-1428` | missed, $2.73 | missed, $2.02 |
| `pygraphistry-1277` | missed, $6.68 | missed, $4.44 |
| `mempalace-1004` | **solved**, $1.63 | **solved**, $1.34 |
| `hermes-webui-1818` | **solved**, $4.98 | **solved**, $3.19 |
| `hermes-webui-330` | missed, $6.20 | missed, $5.20 |
| `fusesoc-776` | **solved**, $2.10 | **solved**, $1.34 |
| `pdm-3759` | missed, $2.20 | missed, $1.60 |
| `fromager-1124` | missed, $3.14 | missed, $1.76 |
| `reframe-3660` | **solved**, $2.50 | **solved**, $1.95 |
| `schemathesis-3778` | **solved**, $6.51 | **solved**, $5.36 |
| `toqito-1538` | **solved**, $3.65 | **solved**, $2.68 |
| `mtplx-21` | missed, $1.79 | missed, $1.51 |

## Runs

The tasks are the [14 whose outcome varied](../../../records/SELECTION.md#tasks-whose-outcome-varies) in earlier runs. Each configuration ran once per task on December 23–25, 2026, in Antigravity 1.6.2 through T3 Code. Neon alone ran at high thinking; the orchestrator has no thinking level.

Antigravity's quota cut off five more runs before they left a patch: both on `hermes-webui-1818` and `schemathesis-3778`, and the orchestrator's on `fromager-1124`. They are void, cost an estimated $8.68, and were each repeated once under a new ID.

The [records](../../../records/swe-rebench/results.jsonl) hold all 33 runs. This printed the comparison before the other 30 tasks were added. It now covers all 44:

```sh
node analysis/scripts/compare-settings.mjs --a arm=ref-agy-high --b arm=ref-agy-neon records/swe-rebench/results.jsonl
```

## Limits

- **One run per task, 14 tasks.** That is too few to separate the two on tasks solved.
- **Chosen tasks.** They were picked because Claude configurations sometimes solved and sometimes missed them. The solve rates do not carry over to all 44 tasks.
- **Estimated prices.** The orchestrator is priced as Neon and its worker as Gemini Flash. Antigravity does not report cache writes, so they are missing on both sides.
- **Antigravity only.** Its prompts and choice of worker are not public and can change. The leaderboard ranks Pi runs only and lists these, unranked, with the [14 varying tasks](../../leaderboard.md#swe-rebench-post-hoc-varying-subset-14-tasks).
