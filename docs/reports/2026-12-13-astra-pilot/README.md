# Astra 6.3 on 12 SWE-rebench tasks

December 13, 2026 · Exploratory pilot

Astra 6.3 alone and Astra 6.3 paired with Sol resolved the same nine tasks. The Sol pair cost 27% less per attempt on average. On those nine tasks, the judges gave the pair a higher overall score on seven and a lower score on two. Opus was the only executor to resolve an additional task, Rapid-MLX #289.

## Results

Resolution and mean estimated cost cover all 12 tasks. The last column compares patch quality on the **eight tasks all six configurations resolved**. Each task has equal weight.

| Planner | Executor | Resolved | USD per attempt | Quality / 10 |
|---|---|---:|---:|---:|
| Astra 6.3 | Opus 5.5 | 10/12 | 1.011 | 7.78 |
| Astra 6.3 | Sol 6.2 | 9/12 | 0.694 | 7.94 |
| Astra 6.3 | Sonnet 5.5 | 9/12 | 0.631 | 7.34 |
| Astra 6.3 | Alone | 9/12 | 0.951 | 7.50 |
| Astra 6.2 | Sonnet 5.5 | 8/12 | 0.467 | 7.06 |
| Astra 6.2 | Alone | 8/12 | 0.778 | 6.88 |

MemPalace #1004 accounts for the entire resolution difference between Astra versions, both alone and with Sonnet. Neither version resolved Meltano #9929 or PyGraphistry #1277 in any configuration. With one valid attempt per task and configuration, these differences could change on a repeat.

## Did delegation improve the code?

Restricting the comparison to Astra 6.3 adds MemPalace, giving **nine shared successes**. Each judge scored each patch twice with different candidate orders. The mean uses all four overall scores per patch before rounding. The last column counts tasks where that mean was higher than, equal to or lower than Astra 6.3 alone.

| Executor | Neon | Fable | Mean / 10 | Higher / equal / lower |
|---|---:|---:|---:|---:|
| Sol 6.2 | 8.39 | 7.67 | 8.03 | 7 / 0 / 2 |
| Opus 5.5 | 7.83 | 7.67 | 7.75 | 6 / 0 / 3 |
| Sonnet 5.5 | 7.94 | 6.94 | 7.44 | 4 / 1 / 4 |
| Alone | 7.72 | 7.11 | 7.42 | — |

Both judges scored Sol above solo on average. The largest improvement among the five criteria was in tests (8.61 versus 7.75). Readability was slightly lower (8.39 versus 8.47). Sonnet cost 34% less than solo, but the judges disagreed on the direction of the quality difference. The small sample cannot establish equivalent quality.

## How to check the results

- [Runs](runs.csv) contains one row per task and arm. Average the binary `resolved` column and `estimated_usd` separately by arm. The model IDs are in execution order. Pi's reported token costs are estimates, independent of subscription charges. Valid runs totalled $54.38. The 56 quota errors and one credential error excluded before retrying added an estimated $1.16.
- [Scores](scores.csv) contains 208 assessments of 52 patches. Join on `task` and `arm`. For the first table, keep tasks with six distinct scored arms. For the second, keep all four Astra 6.3 arms on all nine scored tasks. Use `overall` directly. Judges assigned it separately from the five criterion scores. Rank 1 is best within a set. The lone passing patch on Rapid-MLX had no passing comparator and was excluded from judging.

## Protocol and limits

We sampled 12 tasks with Python's `random.Random(20261212).sample(sorted(ids), 12)` from the 44 distinct task IDs in the [SWE-rebench records](../../../records/swe-rebench/results.jsonl). We used Pi 1.10.0, harness commit `a4ba57e` and pi-orchestrator-mode commit `7c0fdb1`. Solo models and planners ran at high thinking, as did Opus and Sol. Sonnet ran at medium. The [patch replay grader](../../guides/evaluation.md) ran each task's tests in a fresh container. We checked session errors because the harness recorded interrupted attempts as ordinary failures.

Gemini 4 Neon and Claude Fable 5.2 used high reasoning and the [SWE-rebench rubric](../../../analysis/judging/reb/rubric.py). Each received the task and anonymized passing patches without a reference fix. The second shuffle moved every candidate to a different position. Each judge reviewed nine sets in one session per order and used file tools to read sets and write scores. The [original protocol](../../../analysis/judging/README.md) isolates each set in a fresh session without tools. Batching allows earlier sets to influence later judgements. The 208 assessments are repeated observations of nine tasks.

This pilot is separate from the leaderboard. The CSVs omit task text, patches, transcripts and judge explanations.
