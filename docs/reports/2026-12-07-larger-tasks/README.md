# Does a plan-execute pair beat one model working alone?

On HARD-51, Opus with Sonnet resolved 149 of 152 runs. Opus alone resolved 145 of 150, scored higher on patch quality and cost slightly less. On SWE-rebench, the pair solved four fewer tasks.

These tables cover December 5–7, 2026 in Pi 1.7.0, except [two rows from Claude Code](#claude-code-with-a-personal-setup). They incorporate the [December 8 corrections](#errata-2026-12-08). See the [original calculations](../../../records/SELECTION.md#per-table) and [current leaderboard](../../leaderboard.md).

## Set-up

A → B means A plans and B executes. Single models use Pi with the loop off. Opus uses high thinking and Sonnet medium unless stated otherwise. Costs are estimates in USD. Blind judges score passing patches from 0 to 10.

| Name | Model | USD per million tokens, input / output |
|---|---|---|
| Fable | `claude-fable-5-2` | 8 / 40 |
| Opus | `claude-opus-5-5` | 4 / 20 |
| Sonnet | `claude-sonnet-5-5` | 2 / 10 |
| Haiku | `claude-haiku-5-5` | 0.1 / 0.5 |
| Astra | `gpt-6.2-astra` | 8 / 40 |
| Sol | `gpt-6.2-sol` | 2 / 10 |
| Terra | `gpt-6.1-terra` | 1 / 5 |
| Luna | `gpt-6-luna` | 0.1 / 0.5 |

## SWE-bench Pro, 51 hard tasks

We scheduled three trials per [task](../../../tasks/sets/hard-51.json), except one for Opus → Luna. The table shows mean cost per valid run.

| Arm | Resolved, of valid runs | Cost | Judged |
|---|---|---|---|
| Opus alone | 145 of 150 | $0.659 | 7.88 |
| Opus → Sonnet | 149 of 152 | $0.694 | 6.93 |
| Opus → Luna max | 48 of 51 | $0.734 | 7.49 |
| Sonnet alone | 113 of 153 | $0.105 | 4.47 |

Three judges scored 44 sets, including Luna in 35. Opus alone outscored Opus → Sonnet on 32 tasks and scored lower on nine.

## SWE-rebench, 44 newer tasks

| Arm | Resolved | Cost | Judged |
|---|---|---|---|
| Opus alone | 27 of 44 | $0.54 | 7.86 |
| Opus → Sonnet | 23 of 44 | $0.60 | 7.69 |
| Sonnet alone | 19 of 44 | $0.06 | 4.64 |

The three configurations shared 18 successes. Only Opus alone solved four additional tasks. The pair had no unique successes.

## Why

Opus accounted for 70–72% of the pair's SWE cost. With Opus alone, reading and exploring took 63% of SWE-rebench cost, writing code 16%, and building and testing 16%. On ProgramBench the shares were 60%, 23% and 16%, based on tool calls.

The planner reviewed the executor's work in 13 of 152 HARD-51 runs and none of 44 SWE-rebench runs. Mandatory review remains untested.

## Thinking levels

On 15 HARD-51 tasks, lowering Opus from high to medium saved 36%. The table uses first attempts. Judges saw 14 passing Opus medium patches and 13 Sonnet high patches.

| Arm | Judged | Cost |
|---|---|---|
| Opus high alone | 8.07 | $0.73 |
| Opus high → Sonnet high | 6.72 | $0.81 |
| Opus high → Sonnet medium | 6.70 | $0.80 |
| Opus medium alone | 6.30 | $0.47 |
| Opus medium → Sonnet high | 5.72 | $0.56 |
| Sonnet high alone | 4.90 | $0.20 |

## Other model mixes

We ran each configuration once on [six tasks selected from earlier results](../../../tasks/sets/hard51-mix-6.json). No pair beat its stronger member alone.

| Arm | Resolved, of 6 | Cost |
|---|---|---|
| Luna max alone | 6 | $0.04 |
| Opus medium alone | 6 | $0.34 |
| Opus medium → Luna max | 6 | $0.43 |
| Terra alone | 5 | $0.05 |
| Sonnet high → Luna max | 5 | $0.23 |
| Sol → Sonnet high | 5 | $0.62 |
| Terra → Luna max | 4 | $0.11 |
| Sonnet high alone | 4 | $0.13 |
| Sol → Luna max | 4 | $0.36 |
| Sol alone | 4 | $0.40 |
| Opus medium → Terra | 4 | $0.61 |

## Fable as planner

All three original configurations missed [these 17 tasks](../../../tasks/sets/swe-rebench-hard17.json) on their first attempt. Only subsequent runs count. Commas separate repetitions.

| Arm | Resolved, of 17 | Cost |
|---|---|---|
| Fable medium → Sonnet high | 4, 3 | $0.61 |
| Fable medium → Opus high | 4 | $0.86 |
| Fable low alone | 3 | $0.33 |
| Fable medium alone | 1, 2 | $0.49 |
| Opus → Sonnet, second run | 2 | $0.58 |
| Opus alone, second run | 1 | $0.42 |

Fable medium pairs solved 11 of 51 attempts versus 3 of 34 for Fable medium alone. Nine of the pair successes came from three tasks Fable also solved alone. Repeats on the same task are correlated. Five later trials per task did not repeat the gain of Fable medium → Opus high: [22.4% against 21.2%](../../leaderboard.md#pair-versus-each-model-alone) for Fable medium alone, a difference of +1.2 points [−5.9, 9.4].

Fable high ran only on earlier failures. It solved 3 of 16 alone ($1.63 per run) and 2 of 13 with Sonnet ($1.81). These subsets differ.

## Long tasks, vague requests, sessions

All 126 long runs and 102 session runs passed, 48 of them in Claude Code. One long run needed a regrade after its verifier failed to start.

| Six long mechanical tasks | Cost | Judged | Median time | Spent on Opus |
|---|---|---|---|---|
| Opus high → Sonnet high | $0.79 | 8.21 | 440 s | $0.49 |
| Opus high alone | $0.75 | 8.14 | 517 s | $0.75 |
| Opus medium alone | $0.54 | 7.68 | | $0.54 |
| Sonnet high alone | $0.25 | 7.11 | 272 s | |

In the next table the pair is also Opus high → Sonnet high. On vague requests its scripted user asked for a plan first.

| Setting | Pair cost | Opus cost | Pair score | Opus score |
|---|---:|---:|---:|---:|
| Vague requests, Opus asked directly | $0.55 | $0.51 | 7.73 | 7.77 |
| Vague requests, Opus asked to plan first | $0.55 | $0.41 | 7.73 | 7.12 |
| Eight messages | $4.62 | $2.91 | 7.33 | 8.67 |

On long tasks the pair spent 34% less on Opus than Opus alone. On vague requests it spent 23% less than Opus asked directly and 4% less than Opus asked to plan first. In eight-message Pi sessions the pair spent $3.19 on Opus alone, more than the entire single-model run.

### Claude Code with a personal setup

Read these rows only against each other. With the [plan-execute skill](https://github.com/josemanosalvas/pi-orchestrator-mode/tree/9b342041524670d26cb3615ff3e68d3ad05209d6/skills/plan-execute), Opus high planned and Sonnet high executed.

| Setting | Skill cost | Opus cost | Skill score | Opus score |
|---|---:|---:|---:|---:|
| Long tasks | $1.32 | $1.09 | 7.08 | 8.04 |
| Eight messages | $5.25 | $3.03 | 6.33 | 7.83 |

## Choosing the model per task

An [Opus selector](../../../analysis/model-selector-routing/README.md) kept 26 of 27 SWE-rebench successes at 25% lower cost. On the 18 shared tasks the patch score fell from 7.86 to 5.85. Astra, Fable and selectors given a plan did no better. Planning alone cost $0.43 against $0.54 for the full Opus run.

## ProgramBench

Each cell shows tests passed and cost. Opus used xhigh and Sonnet high. We disabled the planner's bash guard so it could run the reference executable.

| Task (tests) | Opus alone | Sonnet alone | Opus → Sonnet | Sonnet → Opus |
|---|---|---|---|---|
| tty-clock (281) | 281, $2.59 | 262, $2.93 | 280, $4.24 | 277, $2.65 |
| dupl (373) | 370, $6.13 | 370, $7.92 | 370, $4.49 | 371, $7.91 |
| code-minimap (313) | 313, $6.97 | 310, $0.86 | 312, $2.67 | 311, $2.39 |

Opus made 20 of 32 edits on dupl before delegation. Its share of the pair's cost was 82.1% on dupl, 85.1% on code-minimap and 91.4% on tty-clock. The first Sonnet → Opus attempt on dupl was void after the planner deleted the reference and searched the host for a copy.

A 20-minute Haiku scout at max helped Opus pass 373 of 373 tests on dupl ($9.62) and 312 of 313 on code-minimap ($6.99). Opus still ran the dupl reference 91 times, compared with 53 and 181 alone.

## Limits

Most configurations ran once per task. Two solo Opus runs on dupl passed the same 370 tests but cost $6.13 and $22.11. Small cost differences here are inconclusive.

The original report attributed matching lines to memory on 25 HARD-51 tasks and two of 132 SWE-rebench runs. The public records contain hashes, so neither the matches nor their cause can be verified. The published ProgramBench baseline costs ($3.50, $3.50 and $5.52) come from the upstream study.

## Errata (2026-12-08)

- The thinking screen originally mixed three repetitions for Opus high with first attempts for other configurations. First attempts alone cost $0.7316 for Opus and $0.8019 for the pair. The original pair average was $0.7864.
- The six mix tasks were not Sonnet's six most frequent failures. It failed them 1, 2, 2, 2, 2 and 3 times.
- The selector saving interval reproduces as 14.2–38.4%, previously reported as 14–39%. The $0.43 estimate uses the pair's planner phase. The selector code does not identify the plan source.

### Judge coverage

The original description overstated panel consistency. The [judge records](../../../records/README.md#judging) show the following completed judgements. Long and session scores average all completed judgements, so sets with more judges carry more weight.

| Panel | Opus | Sol | Neon |
|---|---:|---:|---:|
| HARD-51 | 88 | 88 | 88 |
| Long r1 | 18 | 10 | 0 |
| Long r2 | 18 | 0 | 6 |
| Vague r3 | 18 | 6 | 2 |
| Sessions r4 | 6 | 0 | 0 |

Opus and Neon scored SWE-rebench and the thinking screen.

## Errata (2026-12-08, second check)

The [retry audit](../../../records/SELECTION.md#reruns-under-one-run-id) replaced the last attempt with the first real attempt for seven HARD-51 IDs. Opus → Sonnet fell from 150 to 149 successes. Under the report's rounding convention, Opus went from $0.67 to $0.66 and the pair from $0.71 to $0.70. Judge scores were unaffected.

The 17 SWE-rebench repeats followed failures. Including them in the full suite would bias the comparison. These corrected differences use a paired bootstrap over shared tasks.

| Tasks | Pair | Baseline | Resolution difference in points [95%] |
|---|---|---|---|
| 44 | Opus → Sonnet | Opus | −9.1 [−18.2, −2.3] |
| 44 | Opus → Sonnet | Sonnet | +9.1 [0.0, 20.4] |
| 17 | Fable medium → Opus high | Opus, second run | +17.6 [−5.9, 41.2] |
| 17 | Fable medium → Opus high | Fable medium | +14.7 [2.9, 29.4] |
| 17 | Fable medium → Sonnet high | Fable medium | +11.8 [2.9, 23.5] |
| 17 | Opus → Sonnet, second run | Opus, second run | +5.9 [−11.8, 23.5] |

Across all 44 tasks the pair cost $0.060 more per task than Opus alone (95% interval −$0.015 to $0.123).

## Errata (2026-12-23)

- The two Claude Code rows stood in the same table as the Pi rows. They now have [their own](#claude-code-with-a-personal-setup), which also states the executor's effort.
- The vague-requests row compared a pair asked to plan first with Opus asked directly, without saying so. Both Opus figures are now shown, and the savings on Opus, given as 20–35%, are recomputed.
- The 17-task Fable result now points to the later five-trial runs.
