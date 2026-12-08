# Does a plan-execute pair beat one model working alone?

Runs of 2026-12-05 to 2026-12-07 in Pi 1.7.0, on [SWE-bench Pro](../../../harness/swebench/README.md), SWE-rebench and [ProgramBench](../../../harness/programbench/README.md) tasks. "A → B" means A plans and B executes with the extension; "A alone" is the same harness with the loop off.

## Answer

No pair was reliably better or cheaper than its planner working alone. Neither was choosing the model per task, nor a cheap model that explores first.

1. **Use the strongest model alone.** Judged quality of the pair was equal or lower in every experiment, at about the same total cost.
2. **To spend less, lower the thinking level before adding a second model.** Opus alone at medium cost 36% less than at high. The pair cost 8% more.
3. **Use a pair only when the planner's quota is what runs out.** On single tasks the pair spent 20–35% less on the planner's model. In multi-message sessions it spent more.

One result points the other way and is not settled: on the 17 hardest tasks, pairs planned by Fable resolved more than Fable alone ([below](#fable-as-planner)).

## Why

The executor's share is too small for a cheaper executor to pay for the hand-off. The planner took 70–72% of Opus → Sonnet's cost on the SWE tasks and 82–91% on ProgramBench. In single-model runs, about 60% of the cost went to reading and probing, 20% to writing code and 16% to building and testing (Opus alone: 63/16/16 on SWE-rebench, 60/23/16 on ProgramBench; each model call classed by its tool calls).

The planner came back to review the executor's work in 13 of 152 pair runs on SWE-bench Pro and none of 44 on SWE-rebench, so the pair measured here plans once and executes unsupervised.

## Set-up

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

- Thinking is high for Opus and medium for Sonnet unless a level is named.
- "Resolved" means the task's own tests pass. Costs are estimates at the list prices above, per task.
- "Judged" is a 0–10 score for the patch from blind judges (Opus, and Sol or Antigravity's Neon), on tasks that every compared arm resolved.

## SWE-bench Pro, 51 hard tasks

Three runs per arm, except Opus → Luna with one. The tasks are [`hard-51.json`](../../../tasks/sets/hard-51.json).

| Arm | Resolved, of valid runs | Cost | Judged |
|---|---|---|---|
| Opus alone | 145 of 150 | $0.67 | 7.88 |
| Opus → Sonnet | 150 of 152 | $0.71 | 6.93 |
| Opus → Luna max | 48 of 51 | $0.73 | 7.49 |
| Sonnet alone | 113 of 153 | $0.10 | 4.47 |

Judged on 44 tasks by three judges (35 tasks for Opus → Luna). Opus alone scored above Opus → Sonnet on 32 tasks and below on 9.

On 25 of the 51 tasks a model wrote comment lines of the reference fix word for word without having read them in the run, so these tasks were partly known to the models.

## SWE-rebench, 44 newer tasks

One run per arm. Two of 132 runs showed lines from memory.

| Arm | Resolved | Cost | Judged |
|---|---|---|---|
| Opus alone | 27 of 44 | $0.54 | 7.86 |
| Opus → Sonnet | 23 of 44 | $0.60 | 7.69 |
| Sonnet alone | 19 of 44 | $0.06 | 4.64 |

Judged on the 18 tasks all three resolved. Four tasks were resolved by Opus alone only, none by the pair only.

## Thinking levels

15 of the 51 hard tasks, one run per arm, two judges.

| Arm | Judged | Cost |
|---|---|---|
| Opus high alone | 8.07 | $0.73 |
| Opus high → Sonnet high | 6.72 | $0.81 |
| Opus high → Sonnet medium | 6.70 | $0.79 |
| Opus medium alone | 6.30 | $0.47 |
| Opus medium → Sonnet high | 5.72 | $0.56 |
| Sonnet high alone | 4.90 | $0.20 |

## Other model mixes

Six of the 51 hard tasks on which Sonnet alone failed most, one run per arm.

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

No pair resolved more than the better of its two models alone.

## Fable as planner

The 17 SWE-rebench tasks that none of the three arms above resolved. Counts are per run.

| Arm | Resolved, of 17 | Cost |
|---|---|---|
| Fable medium → Sonnet high | 4, 3 | $0.61 |
| Fable medium → Opus high | 4 | $0.86 |
| Fable low alone | 3 | $0.33 |
| Fable medium alone | 1, 2 | $0.49 |
| Opus → Sonnet, second run | 2 | $0.58 |
| Opus alone, second run | 1 | $0.42 |

Pairs planned by Fable resolved 11 of 51 runs against 3 of 34 for Fable medium alone (Fisher p = 0.15; runs of one task are not independent). Nine of the pairs' 11 came from three tasks that Fable alone also resolved in some run, so the pairs were steadier rather than able to do more. Fable alone at low resolved 3 at about half the pair's cost. Fable at high, run only on the tasks its medium arm failed, cost three times as much: alone 3 of 16 at $1.63, with Sonnet 2 of 13 at $1.81.

## Long tasks, vague requests, sessions

Every run passed.

| Six long mechanical tasks | Cost | Judged | Median time | Spent on Opus |
|---|---|---|---|---|
| Opus high → Sonnet high | $0.79 | 8.21 | 440 s | $0.49 |
| Opus high alone | $0.75 | 8.14 | 517 s | $0.75 |
| Opus medium alone | $0.54 | 7.68 | | $0.54 |
| Sonnet high alone | $0.25 | 7.11 | 272 s | |

- **Vague requests:** the pair cost $0.55 and Opus alone $0.51, judged 7.73 and 7.77.
- **Sessions of eight messages:** the pair cost $4.62, of which $3.19 on Opus, and was judged 7.33. Opus alone cost $2.91 and was judged 8.67.
- **The skill in T3 Code** against Opus alone in Claude Code: $1.32 against $1.09 on the long tasks, judged 7.08 against 8.04; $5.25 against $3.03 in sessions, judged 6.33 against 7.83.

## Choosing the model per task

A selector model read only the task text and chose Opus alone or Sonnet alone; scored offline against the records above.

- On SWE-rebench an Opus selector kept 26 of Opus's 27 resolved tasks at 25% lower cost (95% interval 14–39%). Judged quality on the 18 judged tasks fell from 7.86 to 5.85, because the saving comes from sending tasks both models resolve to Sonnet.
- On the 51 hard tasks every selector was at chance.
- Astra and Fable as selectors ranked tasks no better than Opus. Neither did a selector given Opus's plan, and that plan alone costs $0.43 of the $0.54 Opus needs for the whole task.

## ProgramBench

Three tasks, one run per cell: tests passed and cost. Opus at xhigh, Sonnet at high, the planner's bash guard off because it must run the reference program.

| Task (tests) | Opus alone | Sonnet alone | Opus → Sonnet | Sonnet → Opus |
|---|---|---|---|---|
| tty-clock (281) | 281, $2.59 | 262, $2.93 | 280, $4.24 | 277, $2.65 |
| dupl (373) | 370, $6.13 | 370, $7.92 | 370, $4.49 | 371, $7.91 |
| code-minimap (313) | 313, $6.97 | 310, $0.86 | 312, $2.67 | 311, $2.39 |

- A second run of Opus alone on dupl passed the same 370 tests for $22.11, so the cost differences in this table are within run-to-run variation.
- Planners wrote much of the code before handing off (20 of 32 edits on dupl for Opus → Sonnet), and the planner took 82–91% of that pair's cost.
- The first Sonnet → Opus run on dupl is void: the planner deleted the reference executable, then searched the host for a copy.
- The published Opus xhigh runs of these tasks pass every test at $3.50, $3.50 and $5.52.

**A cheap model that explores first.** Haiku at max probed the reference for 20 minutes and left notes; Opus then did the task. Cost did not fall: dupl 373 of 373 at $9.62, code-minimap 312 of 313 at $6.99. With the notes Opus still ran the reference 91 times on dupl, against 53 and 181 in its two runs alone.

## Limits

- Most cells have one run. On ProgramBench one cell's cost varied 3.6 times between two runs, so nothing below a factor of about two is shown there.
- The planner was not made to review the executor's work; a pair with a required final review is untested.
- The records behind these numbers are not published here.
