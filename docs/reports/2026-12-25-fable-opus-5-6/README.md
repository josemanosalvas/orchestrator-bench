# Fable 5.2 planning for Opus 5.6 on SWE-rebench

Fable 5.2 planning for Opus 5.6 cost 45% more than Opus 5.6 alone. Whether it solves more of the 44 tasks is unclear. It solved about as many as Fable 5.2 alone, which cost 36% less than the pair.

| Configuration | Resolved | USD per run | Timeouts |
|---|---:|---:|---:|
| Fable 5.2 medium → Opus 5.6 high | 143/220 (65.0%) | $0.819 | 2 |
| Opus 5.6 high | 134/220 (60.9%) | $0.564 | 6 |
| Fable 5.2 medium | 142/218 (65.1%) | $0.521 | 0 |

The pair against each model alone, with 95% intervals over tasks:

| Against | Tasks solved, points | Cost per run |
|---|---:|---:|
| Opus 5.6 high (main comparison) | +4.1 [−5.0, +14.1] | +45% [+31, +62] |
| Fable 5.2 medium | +0.5 [−2.7, +3.6] | +57% [+38, +80] |

[Issue #51](https://github.com/josemanosalvas/orchestrator-bench/issues/51) fixed the runs, the main comparison and this rule before the first run: an interval within ±5 points counts as no difference of 5 points or more. The comparison with Fable meets it. The one with Opus does not.

No run of the pair is void, so counting voids as failures changes nothing in the main comparison. To repeat it:

```sh
npm run compare -- --a arm=ext-pi-fable-medium-opus56-high --b arm=base-pi-opus56-high records/swe-rebench/results.jsonl
```

## The pair follows its planner

The pair and Opus alone solved 33 of the 44 tasks equally often. On the four tasks with the largest gaps, the pair did as Fable alone does:

| Task | Pair | Opus 5.6 | Fable 5.2 |
|---|---:|---:|---:|
| `hermes-webui-330` | 5/5 | 0/5 | 5/5 |
| `rapid-mlx-289` | 5/5 | 0/5 | 5/5 |
| `fromager-1124` | 5/5 | 0/5 | 4/5 |
| `huggingface_hub-4056` | 0/5 | 5/5 | 0/5 |

Fable's part of an average run cost $0.40 and Opus's $0.42.

## Runs

All 220 runs were made on machine B on December 24 and 25, 2026, with extension `37b14ef` and Pi 1.7.0, in [this order](order.tsv). Five were started again under the same ID, as the plan allows for infrastructure failures: a reboot cut off three, and a provider limit refused two before any output. No score was read before the last run ended.

## Limits

- **Different machines.** The pair ran on machine B, Opus alone on A and Fable alone on C ([machines](../../../records/README.md#machines-a-b-and-c)). Opus 5.5 differed by four points between two machines, so a few points here may come from the machine.
- **A pair chosen by a screen.** One earlier run per task, not published, picked this pair. Pairs picked that way tend to score lower when run again. None of those runs count here.
- **Public fixes.** All 44 fixes were public before the models' training cutoffs.
- **Few tasks.** With 44 tasks the intervals are wide, and more trials would barely narrow them.
