# Astra 6.3 with Luna on 12 SWE-rebench tasks

Luna solved eight of the nine tasks that Astra alone, Astra with Sol and Astra with Sonnet solved in the [December 13 pilot](../2026-12-13-astra-pilot/README.md). All three also solved MemPalace #1004. Only Astra with Opus solved Rapid-MLX #289. Every configuration missed Meltano #9929 and PyGraphistry #1277.

| Executor | Solved | USD per attempt | USD per solve | Mean seconds |
|---|---:|---:|---:|---:|
| Luna 6 max | 8/12 | 0.447 | 0.671 | 650 |
| Sonnet 5.5 medium | 9/12 | 0.631 | 0.841 | 294 |
| Sol 6.2 high | 9/12 | 0.694 | 0.926 | 243 |
| Astra alone | 9/12 | 0.951 | 1.268 | 361 |
| Opus 5.5 high | 10/12 | 1.011 | 1.214 | 355 |

Luna cost 36% less per attempt than Sol and took 2.7 times as long on average. Astra accounted for 93% of the pair's estimated $5.37 total. The eight additional graded attempts cost $4.48. Seven interrupted sessions recorded another $3.47 before stopping without a grade. We retried those seven and excluded the partial sessions from both tables.

## Earlier four-task comparison with Terra

We initially chose four short tasks that all four original Astra 6.3 configurations solved. This selection favours those configurations. The four Luna attempts below also count toward the 12 above.

Luna and Terra both solved cpp-linter-hooks #206, Fromager #1106 and PyPA Build #1027. Both missed MemPalace #1004. Luna cost 30% less per attempt than Sol on these tasks. Counting the failed attempt, Luna cost $0.295 per solve and Sol cost $0.315.

| Executor | Study | Solved | Mean USD per attempt | Mean seconds |
|---|---|---:|---:|---:|
| Luna 6 max | Follow-up | 3/4 | 0.221 | 250 |
| Terra 6.1 high | Follow-up | 3/4 | 0.263 | 126 |
| Sol 6.2 high | Pilot | 4/4 | 0.315 | 124 |
| Sonnet 5.5 medium | Pilot | 4/4 | 0.332 | 83 |
| Astra alone | Pilot | 4/4 | 0.506 | 156 |
| Opus 5.5 high | Pilot | 4/4 | 0.516 | 99 |

Astra accounted for 95% of the Luna pair's cost and 78% of the Terra pair's cost. These eight attempts cost an estimated $1.94 in total.

## Why both missed MemPalace #1004

Both Astra plans required exact folder matches, and both patches implemented that rule. The verifier expected `frontend-app/main.ts` to route to `frontend` because the hyphen separates tokens. Both patches returned `general`. Each passed the other 37 tests. Changing executors left the same planning error in place.

## Method

On December 19 we used Pi 1.10.0, harness `daf60c8`, extension `7c0fdb1`, [these settings](arms.json) and [Docker patch replay](../../guides/evaluation.md). Astra used high reasoning throughout. We verified each handoff, checked session errors and counted one completed attempt per task and executor. We did not judge patch quality. These exploratory results stay outside the leaderboard.

Combine the [follow-up runs](runs.csv) and [pilot runs](../2026-12-13-astra-pilot/runs.csv). Select Astra 6.3 arms and use all 12 task IDs for the first table, excluding Terra. For the second table, restrict every arm to the four task IDs Terra attempted. Group by arm and divide total `estimated_usd` by attempts or solves, including failed attempts in the cost either way. Costs sum Pi's planner and executor estimates. Concurrent runs and different dates limit timing comparisons. One trial per task gives little evidence about repeatability.
