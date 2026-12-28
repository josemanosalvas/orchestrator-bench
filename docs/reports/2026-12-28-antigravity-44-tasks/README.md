# Antigravity's orchestrator against Gemini 4 Neon alone on 44 SWE-rebench tasks

Antigravity's Orchestrator (Neon) mode cost 37% more than Gemini 4 Neon alone and solved no more tasks.

| Configuration | Solved | USD per run | Median minutes |
|---|---:|---:|---:|
| Orchestrator (Neon) | 27/44 | $3.03 | 11.1 |
| Neon alone | 28/44 | $2.20 | 8.9 |

- **Cost:** +37% for the orchestrator, 95% interval +29% to +46% over tasks. It cost more on 43 of the 44.
- **Tasks solved:** −2.3 points, 95% interval −6.8 to 0. The two differ on one task, `smolvm-172`, which only Neon alone solved.

The orchestrator model hands work to a Flash worker. By itself it cost $96.89, about as much as Neon alone for the whole job ($97.01). The worker added $36.31.

## The 30 new tasks

[Issue #85](https://github.com/josemanosalvas/orchestrator-bench/issues/85) added 30 tasks to the [14 run earlier](../2026-12-25-antigravity-orchestrator/README.md). On these 30 alone, both solved the same 21. The orchestrator cost 38% more (+27% to +50%): $2.81 against $2.04 per run.

| Task | Orchestrator | Neon alone |
|---|---:|---:|
| `copier-2646` | **solved**, $3.24 | **solved**, $4.02 |
| `pygeoapi-2338` | **solved**, $1.82 | **solved**, $1.46 |
| `huggingface_hub-4056` | **solved**, $2.35 | **solved**, $1.36 |
| `hermes-webui-2056` | missed, $2.22 | missed, $1.42 |
| `pennylane-9298` | **solved**, $2.91 | **solved**, $1.91 |
| `pyinfra-1679` | missed, $2.50 | missed, $1.92 |
| `build-1027` | **solved**, $2.83 | **solved**, $1.77 |
| `rapid-mlx-289` | **solved**, $2.90 | **solved**, $2.63 |
| `schemathesis-3933` | **solved**, $6.19 | **solved**, $5.08 |
| `sqlglot-7479` | **solved**, $3.55 | **solved**, $3.51 |
| `vera-662` | **solved**, $3.78 | **solved**, $2.51 |
| `lsdb-1349` | **solved**, $3.85 | **solved**, $2.44 |
| `azure-search-openai-demo-3025` | missed, $3.14 | missed, $2.24 |
| `cpp-linter-hooks-206` | **solved**, $1.09 | **solved**, $0.71 |
| `pygraphistry-1107` | **solved**, $2.13 | **solved**, $1.43 |
| `docsight-437` | missed, $2.30 | missed, $1.68 |
| `keras-22642` | **solved**, $1.46 | **solved**, $0.90 |
| `datamodel-code-generator-3070` | missed, $3.74 | missed, $2.73 |
| `datamodel-code-generator-3071` | missed, $2.05 | missed, $1.53 |
| `line-bot-sdk-python-981` | **solved**, $2.05 | **solved**, $1.57 |
| `meltano-9929` | missed, $1.78 | missed, $1.30 |
| `meltano-9950` | **solved**, $3.27 | **solved**, $2.73 |
| `wtforms-892` | missed, $2.44 | missed, $1.39 |
| `pipecat-4283` | **solved**, $3.91 | **solved**, $1.76 |
| `scim2-models-139` | missed, $3.08 | missed, $2.48 |
| `fromager-1106` | **solved**, $1.30 | **solved**, $0.82 |
| `rapid-mlx-227` | **solved**, $2.22 | **solved**, $1.41 |
| `rapid-mlx-341` | **solved**, $2.00 | **solved**, $1.41 |
| `spack-52244` | **solved**, $4.67 | **solved**, $3.16 |
| `sqlglot-7457` | **solved**, $3.66 | **solved**, $1.93 |

## Runs

Each configuration ran once per task in Antigravity 1.6.2 through T3 Code. Neon alone ran at high thinking; the orchestrator has no thinking level. Both ran each task on the same machine: the first 14 on December 23–25, 2026, the other 30 on a second machine on December 25–27.

All 60 new runs finished and count. They cost an estimated $145.66.

- **Early look:** the plan said to read no scores before the last run. Those of the first 24 runs were read on December 26. The remaining runs did not change.
- **Repeated pair:** both runs on `copier-2646` were discarded and repeated because they lost the container they test in. No score had been read. The discarded runs are not in the records.
- **Web searches:** six runs on four tasks searched the web, 55 times in all: both on `sqlglot-7457` and `sqlglot-7479`, and the orchestrator's on `schemathesis-3933` and `rapid-mlx-227`. The queries were for documentation, a sample app and tokenizer IDs, not for the fix.

This prints the comparison. `ref-agy-high` is the orchestrator; the "high" in its name has no effect.

```sh
node analysis/scripts/compare-settings.mjs --a arm=ref-agy-high --b arm=ref-agy-neon records/swe-rebench/results.jsonl
```

## Limits

- **One run per task.** A small difference in tasks solved would not show.
- **Estimated prices.** The orchestrator is priced as Neon and its worker as Gemini Flash. Antigravity does not report cache writes, so they are missing on both sides.
- **Antigravity only.** Its prompts and choice of worker are not public and can change. The leaderboard ranks Pi runs only and shows these in the [comparison of pairs with single models](https://josemanosalvas.github.io/orchestrator-bench/#compare).
