# Opus 5.6 against Opus 5.5 on SWE-rebench

Opus 5.6 and Opus 5.5, each alone at high, solved about as many of the 44 tasks at about the same cost. The runs cannot tell them apart.

| Configuration | Resolved | USD per run | Timeouts |
|---|---:|---:|---:|
| Opus 5.6 high | 134/220 (60.9%) | $0.564 | 6 |
| Opus 5.5 high | 126/220 (57.3%) | $0.540 | 7 |
| Fable 5.2 medium | 142/218 (65.1%) | $0.521 | 0 |
| Fable 5.2 medium → Opus 5.5 high | 143/219 (65.3%) | $0.870 | 1 |

Opus 5.6 against each of the others, with 95% intervals over tasks:

| Against | Tasks solved, points | Cost per run |
|---|---:|---:|
| Opus 5.5 high | +3.6 [−4.1, +12.3] | +4% [−6, +17] |
| Fable 5.2 medium | −3.6 [−13.2, +5.5] | +8% [−5, +22] |
| Fable 5.2 medium → Opus 5.5 high | −4.1 [−13.6, +5.0] | −35% [−41, −29] |

Only the last cost difference is clear. [Issue #26](https://github.com/josemanosalvas/orchestrator-bench/issues/26) fixed five trials per task and the main comparison, tasks solved against Opus 5.5, before the first run. To repeat it:

```sh
npm run compare -- --a arm=base-pi-opus56-high --b arm=base-pi-r2 records/swe-rebench/results.jsonl
```

## Where they differ

The two models solved 35 of the 44 tasks equally often. Three tasks flip completely:

| Task | Opus 5.6 | Opus 5.5 | Why |
|---|---:|---:|---|
| `huggingface_hub-4056` | 5/5 | 0/5 | The fix the issue suggests raises an error with a plain progress bar. Opus 5.6 handled that case. |
| `mtplx-21` | 5/5 | 0/5 | The tests want the whitespace before a tool call kept. Opus 5.5 removed it. |
| `rapid-mlx-289` | 0/5 | 5/5 | The tests read private attributes. Opus 5.6 removed them. |

We could not read the Opus 5.5 patches behind this table. Its reasons for Opus 5.5 come from earlier runs of the same setup that failed. One of its two earlier runs on `huggingface_hub-4056` handled the case and passed.

Opus 5.6 made 7 model calls per run and Opus 5.5 made 19.5, with similar output.

## Limits

- **Different machines.** Opus 5.6 ran on machine A and the other three on C ([machines](../../../records/README.md#machines-a-b-and-c)). An earlier trial of Opus 5.5 on A resolved 27 of 44 (61.4%), level with Opus 5.6. We found no consistent machine effect, but one of a few points is possible and the intervals leave it out.
- **Memory of the real fixes.** Every fix was public before both models' training cutoffs, and Opus 5.6's cutoff is four months later. Its reasoning tries to recall the upstream code in about 85 of the 220 runs, on 30 tasks, by a loose text search that counts attempts, not successes. In all five `huggingface_hub-4056` runs it referred to the upstream fix and gave a helper the same name.
- **Few tasks.** The intervals are wide because 44 tasks are few. More trials would barely narrow them.
- **Two runs graded by hand.** On `schemathesis-3778`, trials 3 and 4 timed out and left core dumps the harness could not read, so it stopped before grading. We made the files readable and graded the saved work with `grade-saved`. The model did not run again. Both pass, with or without the dumps.
- **Scores read early.** We looked at the scores after trials 2, 3 and 4. The number of runs did not change.
- **Effort levels.** High may not mean the same amount of thinking on both models.
