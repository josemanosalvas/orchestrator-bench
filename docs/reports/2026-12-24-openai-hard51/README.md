# Five OpenAI-only configurations on all of HARD-51

Sol, Terra and Luna alone, and Sol and Terra planning for Luna, now have a run on each of the 51 tasks. Neither pair solved more tasks than its planner alone. Sol → Luna cost a third less than Sol alone.

| Configuration | Resolved | USD per run | Median minutes |
|---|---:|---:|---:|
| Sol 6.2 high | 46/51 (90.2%) | $0.338 | 7.2 |
| Sol 6.2 high → Luna 6 max | 44/51 (86.3%) | $0.229 | 12.9 |
| Terra 6.1 high | 43/51 (84.3%) | $0.055 | 2.5 |
| Luna 6 max | 42/51 (82.4%) | $0.037 | 10.7 |
| Terra 6.1 high → Luna 6 max | 41/51 (80.4%) | $0.080 | 12.0 |

Each pair against its two models alone, with 95% intervals over tasks:

| Pair | Against | Tasks solved, points | USD per run |
|---|---|---:|---:|
| Sol → Luna | Sol alone | −3.9 [−11.8, +3.9] | −0.109 [−0.136, −0.081] |
| Sol → Luna | Luna alone | +3.9 [−7.8, +15.7] | +0.192 [+0.164, +0.224] |
| Terra → Luna | Terra alone | −3.9 [−11.8, +3.9] | +0.024 [+0.016, +0.034] |
| Terra → Luna | Luna alone | −2.0 [−13.7, +9.8] | +0.043 [+0.032, +0.054] |

The cost differences are clear. The differences in tasks solved are not.

Luna alone now also serves as the full baseline for Opus 5.5 high → Luna on the [leaderboard](../../leaderboard.md#pair-versus-each-model-alone).

## Runs

[Issue #41](https://github.com/josemanosalvas/orchestrator-bench/issues/41) fixed the 224 missing runs and [their order](order.tsv) before the first one started. All five configurations were finished whatever they scored, and no score was read until the runs had ended. Two changes were posted there on the way:

- A provider limit cut off three runs. They are void, and each was repeated once.
- The queue went from three runs at a time to six.

## Limits

- **One run per task.** Gaps of a few tasks between configurations mean little.
- **Two batches.** 6 or 7 of each configuration's runs are from December 5–7. Those tasks were picked from earlier results of Opus and Sonnet, and the five resolved 23 of 31 there against 193 of 224 on the rest.
- **Another machine.** The new runs are from machine B with rootless Podman, two weeks after the Claude configurations. Every task's reference patch passed there before its first run. For two images, Podman had to ignore file owners it could not map.
- **Shared machine.** Other programs ran on it at the same time. No new run reached the 50-minute limit.
- **Memory of the real fixes.** The fixes are public, so the models may have seen them.
