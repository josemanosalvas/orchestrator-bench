# Closing result: a pair against one model alone

**A planner → executor pair solves about what its better model solves alone. It costs less when the executor is much cheaper, and with the cheap executors we checked its code is noisier.** We recommend no pair. No more pair runs are planned.

## The pair on each measure

| Measure | Result |
|---|---|
| Tasks solved | No clear change: −1.9 points against the better model alone over 20 pairs (95% interval −5.3 to 2.0). The clearest gain, +4.7 points for Opus 5.6 → Haiku 5.5 on [157 tasks](../2026-12-24-fable-opus-sonnet-157-tasks/README.md), did not repeat on [141 new ones](../2026-12-27-opus-haiku-confirmation/README.md): −1.8. |
| Cost per run | 14% less on average (8 to 19). The saving comes from a much cheaper executor: Opus → Haiku cost 29% less than Opus alone. A dearer executor costs more. |
| Patches that survive added tests | Not shown equal, for the one pair tested. Opus → Haiku gave [such a patch](../2026-12-27-opus-haiku-confirmation/README.md#do-the-patches-hold-up) in 41% of runs against 45%: −3.5 points (−8.2 to +0.7), at $0.60 against $0.78 per patch. |
| Patch that blind judges would merge | [Pairs mostly lose to their stronger model](../2026-12-29-judging-25-comparisons/README.md) and beat their weaker one. |
| Noise in the code | New here. Opus → Haiku has more noise than Opus alone on 41 of 60 tasks, and less on 5. |

The first two rows are the [average over pairs](../../../README.md#results) of December 29, 2026.

## A person checks the judges

The maintainer voted blind on 30 pairs of passing patches: three pairs against their planner alone, on ten TypeScript and JavaScript tasks of HARD-51 each.

| Pair, against its planner alone | Person: pair, same, single | Earlier judges ranked the pair first | Noise judges: pair, same, single |
|---|---:|---:|---:|
| Opus 5.5 → Sonnet 5.5 | 5, 5, 0 | 6% | 33, 4, 3 |
| Sol 6.2 → Luna 6 | 0, 8, 2 | 25% | 0, 4, 36 |
| Terra 6.1 → Luna 6 | 0, 0, 10 | 72% | 1, 3, 36 |

- **The person and the earlier judges disagree.** Where both chose a side, they agreed on 1 of 12 pairs. All 17 of the person's choices went to the smaller patch. On those pairs the judges ranked the larger patch first in 82% of judgements.
- **The person's stated reason was noise, not size.** Tests as such are welcome.
- **Judges asked about noise match the person.** We gave Opus 5.6 and Astra 6.3 a [narrower question](prompt.txt): which patch has less noise? With three of four judgements needed, they chose the person's patch on 16 of the 17 pairs and the other patch on none.

So a pair's code reads like its executor's. On these tasks Luna's is noisier than its planner's, and Sonnet 5.5's is less noisy than Opus 5.5's.

## Noise in Opus → Haiku

The same question on the 141 new tasks, 60 tasks per comparison:

| Opus → Haiku against | Less noise in the single model's patch | In the pair's | No clear answer |
|---|---:|---:|---:|
| Opus 5.6 alone | 41 tasks | 5 | 14 |
| Sonnet 5.6 alone | 45 tasks | 2 | 13 |

Sonnet alone costs about as much as the pair and solved 8.5 points less. So the pair buys solved tasks with noisier code.

## What stops

- Issues [#115](https://github.com/josemanosalvas/orchestrator-bench/issues/115), [#116](https://github.com/josemanosalvas/orchestrator-bench/issues/116) and [#117](https://github.com/josemanosalvas/orchestrator-bench/issues/117) are closed without further runs. No result of theirs could change the table above. The pair of #117, Fable 5.2 → Haiku 5.5, ran on the 157 tasks: +0.8 points against Fable alone (−2.5 to 4.2), at 12% lower cost.
- **One pair is still open.** Opus 5.6 → Sonnet 5.6 at medium solved as much as Opus alone and cost 8% less on the 157 tasks and 16% less on the 44. Nobody has judged its code: the patches are on a contributor's machine.

## Method and limits

Opus 5.6 and Astra 6.3 at high thinking saw two passing patches of a task, in both orders, without tools or names. All 600 judgements are valid, and Claude Code named Opus 5.6 for every Claude reply. A task counts for a side when at least three of its four judgements choose it.

- **One person, a quick read.** The votes took a few minutes and are not a line-by-line review.
- **Noise and size are hard to tell apart.** The person always chose the smaller patch, so the match alone does not prove that the judges see noise. On the 141 tasks the pair's patch did not win clearly even where it was the smaller one.
- **Python was not checked by a person.** The 120 comparisons of Opus → Haiku are Python tasks.
- Run time is not compared.

The [votes](votes.csv) and the [judgements](noise-judgements.csv) name the runs. The patches and the judges' reasons stay private because they quote upstream code.
