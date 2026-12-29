# Judging 25 more comparisons

On December 29, 2026, two blind judges ranked the patches of 25 comparisons that had no judge result: a pair against one of its two models working alone, on every task both solved. **Both judges clearly preferred the pair in 7, the single model in 7, and 11 are unclear.** Pairs mostly beat the weaker of their two models and lose to the stronger.

**The two judges disagree about Opus 5.6.** Read each judge's column, not only the average.

## Results

Each figure is how often judges ranked the pair's patch first, with its 95% interval; 50% is no preference. We call a preference clear when both judges' intervals exclude 50% on the same side.

| Pair | Against, alone | Tasks | Opus 5.6 judge | Astra 6.3 judge | Clear preference |
|---|---|---|---|---|---|
| Fable 5.2 → Opus 5.6 | Opus 5.6 | 26 | 8% [0, 19] | 15% [4, 31] | single model |
| Opus 5.6 → Luna 6 | Opus 5.6 | 27 | 7% [0, 19] | 30% [15, 46] | single model |
| Opus 5.6 → Luna 6 | Luna 6 | 20 | 98% [92, 100] | 78% [60, 92] | pair |
| Opus 5.6 → Astra 6.3 | Opus 5.6 | 27 | 15% [4, 26] | 52% [35, 69] | — |
| Opus 5.6 → Astra 6.3 | Astra 6.3 | 27 | 72% [56, 87] | 46% [30, 63] | — |
| Fable 5.2 → Astra 6.3 | Astra 6.3 | 23 | 24% [9, 41] | 13% [2, 26] | single model |
| Opus 5.6 → Haiku 5.5 | Haiku 5.5 | 25 | 100% [100, 100] | 94% [84, 100] | pair |
| Astra 6.3 → Sol 6.2 | Sol 6.2 | 27 | 19% [7, 31] | 22% [9, 37] | single model |
| Astra 6.3 → Sonnet 5.6 | Astra 6.3 | 25 | 42% [24, 60] | 38% [22, 56] | — |
| Astra 6.3 → Fable 5.2 | Astra 6.3 | 23 | 39% [20, 59] | 33% [15, 50] | — |
| Astra 6.3 → Opus 5.6 | Astra 6.3 | 24 | 60% [42, 79] | 54% [35, 73] | — |
| Astra 6.3 → Opus 5.6 | Opus 5.6 | 23 | 15% [2, 30] | 59% [39, 76] | — |
| Astra 6.3 → Haiku 5.5 | Astra 6.3 | 25 | 14% [4, 26] | 20% [6, 36] | single model |
| Astra 6.3 → Haiku 5.5 | Haiku 5.5 | 23 | 89% [76, 100] | 100% [100, 100] | pair |
| Astra 6.3 → Luna 6 | Astra 6.3 | 23 | 11% [2, 22] | 20% [4, 35] | single model |
| Astra 6.3 → Luna 6 | Luna 6 | 19 | 87% [74, 97] | 100% [100, 100] | pair |
| Astra 6.3 → Astra 6.3 | Astra 6.3 | 23 | 24% [9, 41] | 35% [17, 54] | — |
| Luna 6 → Sol 6.2, low | Sol 6.2, low | 22 | 34% [16, 52] | 23% [7, 41] | — |
| Astra 6.3 → Sol 6.2, low | Sol 6.2, low | 23 | 48% [28, 67] | 35% [17, 54] | — |
| Antigravity's orchestrator | Gemini 4 Neon | 27 | 63% [44, 80] | 72% [56, 87] | — |
| Opus 5.5 → Luna 6 | Luna 6 | 41 | 80% [68, 91] | 46% [32, 61] | — |
| Sol 6.2 → Luna 6 | Sol 6.2 | 43 | 24% [13, 37] | 34% [21, 47] | single model |
| Sol 6.2 → Luna 6 | Luna 6 | 39 | 87% [77, 97] | 100% [100, 100] | pair |
| Terra 6.1 → Luna 6 | Terra 6.1 | 40 | 66% [52, 80] | 69% [55, 81] | pair |
| Terra 6.1 → Luna 6 | Luna 6 | 37 | 76% [62, 88] | 82% [70, 92] | pair |

The first 20 rows are SWE-rebench, the last five HARD-51. Each run configuration, with its thinking level, is in the [leaderboard](../../leaderboard.md#pair-versus-each-model-alone), which shows the average of both judges.

## One more comparison

The same day, the same two judges ranked Fable 5.2 medium → Sonnet 5.6 medium against Fable 5.2 medium alone. They show no clear preference.

| Pair | Against, alone | Tasks | Opus 5.6 judge | Astra 6.3 judge | Clear preference |
|---|---|---|---|---|---|
| Fable 5.2 → Sonnet 5.6 | Fable 5.2 | 18 | 61% [39, 81] | 58% [36, 81] | — |

The pair ran once per task. These are the 18 tasks on which we hold a passing patch of both sides; a contributor's runs of Fable 5.2 alone would add ten. The leaderboard takes this pair's solve rate and cost against that contributor's batch, and its judge preference from our own batch of the same configuration. All 72 judgements are valid and are in [`swe-rebench-fable-sonnet56`](../../../records/judging/swe-rebench-fable-sonnet56.jsonl).

## Do judges favour their own model?

Against Opus 5.6 alone (four pairs), the Opus judge preferred the patch of Opus alone in 89% of judgements and the Astra judge in 62%: 26 points more, 95% interval 18 to 35. Two of the four pairs account for most of it, those that combine Opus with Astra. Against Astra 6.3 alone (eight pairs), the Astra judge preferred the patch of Astra alone in 67% and the Opus judge in 63%, which is no clear difference.

This fits favouritism. It also fits two judges with different tastes, since the gap appears even where Opus 5.6 wrote both patches. [Earlier panels](../2026-12-27-opus-haiku-confirmation/README.md) did not show it: on 60 tasks, Opus 5.6 preferred Opus alone to Opus → Haiku in 85% of judgements and Astra in 87%.

Gemini 4 Neon, which wrote none of these patches, is judging a random order of the sets in which a Claude model wrote one patch and an OpenAI model the other. Its result will be added here.

## Method

The [method](../../../analysis/judging/README.md) is that of the earlier `pair/` panels: Opus 5.6 and Astra 6.3 at high thinking, one patch per side, both orders, no tools, no reference fix. Of 2,728 judgements 2,727 are valid; Astra gave three unreadable replies to the other. No judge used a tool, and Claude Code named Opus 5.6 for every Claude reply. Codex does not name the model that answered.

- Judges see passing patches only, so a preference says nothing about how often a side solves a task.
- No human has checked these judges.
- 14 more comparisons on SWE-rebench wait for patches that are on a contributor's machine.

The judgements are [`swe-rebench-pairs`](../../../records/judging/swe-rebench-pairs.jsonl) and [`swebench-pro-hard51-pairs`](../../../records/judging/swebench-pro-hard51-pairs.jsonl).
