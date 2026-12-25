# Astra 6.3 on 12 SWE-rebench tasks

Astra alone and Astra → Sol solved the same nine tasks. The pair cost 27% less per attempt. Only Astra → Opus also solved Rapid-MLX #289.

## Results

Costs and resolution cover 12 tasks. Patch scores give equal weight to the eight tasks every configuration solved.

| Planner | Executor | Resolved | USD per attempt | Quality / 10 |
|---|---|---:|---:|---:|
| Astra 6.3 | Opus 5.5 | 10/12 | 1.011 | 7.78 |
| Astra 6.3 | Sol 6.2 | 9/12 | 0.694 | 7.94 |
| Astra 6.3 | Sonnet 5.5 | 9/12 | 0.631 | 7.34 |
| Astra 6.3 | Alone | 9/12 | 0.951 | 7.50 |
| Astra 6.2 | Sonnet 5.5 | 8/12 | 0.467 | 7.06 |
| Astra 6.2 | Alone | 8/12 | 0.778 | 6.88 |

MemPalace #1004 explains the difference between Astra versions. No configuration solved Meltano #9929 or PyGraphistry #1277. Each configuration had one valid attempt per task.

## Did delegation improve the code?

The four Astra 6.3 configurations shared nine successes, including MemPalace. The last column compares each pair's mean patch score with Astra alone.

| Executor | Neon | Fable | Mean / 10 | Higher / equal / lower |
|---|---:|---:|---:|---:|
| Sol 6.2 | 8.39 | 7.67 | 8.03 | 7 / 0 / 2 |
| Opus 5.5 | 7.83 | 7.67 | 7.75 | 6 / 0 / 3 |
| Sonnet 5.5 | 7.94 | 6.94 | 7.44 | 4 / 1 / 4 |
| Alone | 7.72 | 7.11 | 7.42 | — |

With Sol, test scores rose from 7.75 to 8.61 and readability scores fell from 8.47 to 8.39. Sonnet saved 34%, but the judges disagreed on quality. Nine tasks cannot establish equivalence.

## How to check the results

1. Group [runs](runs.csv) by arm and average `resolved` and `estimated_usd`. Valid attempts cost an estimated $54.38. We excluded 56 quota errors and one credential error before retrying ($1.16 extra).
2. Join [scores](scores.csv) on `task` and `arm`. Average the four ratings of `overall` per patch before rounding. Judges assigned this score separately from the criteria. Rank 1 is best.
3. For the first table, require six scored arms. For the second, require all four Astra 6.3 arms. Rapid-MLX had only one passing patch and no comparison.

## Protocol and limits

On December 11, 2026 (UTC) we drew 12 of the 44 [task IDs](../../../records/swe-rebench/results.jsonl) with `random.Random(20261212).sample(sorted(ids), 12)`. We used Pi 1.10.0, harness `a4ba57e`, extension `7c0fdb1` and [patch replay](../../guides/evaluation.md). Sonnet used medium thinking and the other models used high. We checked session errors for interruptions recorded as failures.

Gemini 4 Neon and Claude Fable 5.2 each scored two orders of anonymised passing patches using the [rubric](../../../analysis/judging/reb/rubric.py) without reference fixes. Every patch changed position. Each judge used file tools in one session per order. Earlier tasks could influence later scores. The 208 assessments cover 52 patches on nine tasks.

The runs are on the [leaderboard](../../../records/SELECTION.md#astra-pilot) with estimated rates. The scores are not, because the pilot used a different [judging protocol](../../../analysis/judging/README.md).
