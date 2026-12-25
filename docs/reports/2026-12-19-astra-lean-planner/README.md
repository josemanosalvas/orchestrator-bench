# A planner that reads less, on SWE-rebench

Asking the planner to make at most eight tool calls before its first handoff cut the cost of three pairs by 38% to 54%. We saw no clear loss in tasks solved. Blind judges then ranked its patches below the default prompt's for all three pairs ([Patch quality](#patch-quality)).

| Pair | Tasks | Solved, lean | Solved, default | USD per attempt, lean | Default | Change (95% interval) |
|---|---:|---:|---:|---:|---:|---:|
| Fable 5.2 medium → Sonnet 5.5 high | 32 | 18 | 19 | 0.404 | 0.649 | −38% (−46 to −29) |
| Opus 5.5 high → Sonnet 5.5 medium | 32 | 14 | 14 | 0.285 | 0.624 | −54% (−62 to −45) |
| Astra 6.3 high → Sol 6.2 high | 12 | 9 | 9 | 0.399 | 0.694 | −43% |

The Claude pairs ran once per task and prompt. The Astra pair ran three times per task with the lean prompt and once with the default. One attempt per task cannot rule out a small loss.

## The Claude pairs on 32 tasks

We first tried the prompt with Astra on 12 tasks. We then ran the Claude pairs on the other 32 of the suite's 44 tasks. Before those runs we fixed the test: the 95% interval of the cost change had to lie below zero, and the lean prompt could solve at most two fewer tasks. Both pairs passed. The lean prompt cost less on 28 of 32 tasks with Fable and 31 of 32 with Opus.

| Pair and prompt | Planner, first plan | Planner, review | Executor | Median tool calls before handoff | Attempts over eight |
|---|---:|---:|---:|---:|---:|
| Fable → Sonnet, default | 0.485 | 0.009 | 0.156 | 8.5 | 16 |
| Fable → Sonnet, lean | 0.261 | 0.016 | 0.127 | 4 | 1 |
| Opus → Sonnet, default | 0.435 | 0.019 | 0.170 | 15 | 25 |
| Opus → Sonnet, lean | 0.160 | 0.010 | 0.115 | 6.5 | 10 |

The default attempts ran a day before the lean ones. As a same-day control, we ran Opus → Sonnet with the default prompt and the planner's shell allowlist off. It solved 16 tasks at $0.536, so the lean prompt cost 47% less than that too (40% to 53%) and solved two fewer. That setting passed the same test against the default, at 14% less (3% to 24%).

## With the shell allowlist off

The runs above kept the planner's shell allowlist on, but the extension ships with it off. We ran Fable → Sonnet once more on the 32 tasks with [the extension change that adopts this prompt](https://github.com/josemanosalvas/pi-orchestrator-mode/pull/5) and its default settings, under the same test. It passed.

| Prompt and allowlist | Solved | USD per attempt | Change from default (95% interval) | Median tool calls before handoff | Attempts over eight |
|---|---:|---:|---:|---:|---:|
| Default, on | 19 | 0.649 | | 8.5 | 16 |
| Lean, on | 18 | 0.404 | −38% (−46 to −29) | 4 | 1 |
| Lean, off | 19 | 0.428 | −34% (−40 to −27) | 3 | 0 |

The two lean settings do not differ clearly in cost (+6% with the allowlist off, −3% to +17%). We did not run the default prompt with Fable and the allowlist off, nor the lean prompt with the other two pairs and the allowlist off.

## The Neon setup

Before the lean prompt, we tested a setup modelled on Antigravity's Orchestrator mode on the same 32 tasks. It takes that mode's prompts, tool names, tool descriptions and handoff messages, and turns the planner's shell allowlist off. The test was the same and also fixed before the runs. The setup passed narrowly with Opus and failed on cost with Fable.

| Pair | Solved, Neon | Solved, default | USD per attempt, Neon | Default | Change (95% interval) |
|---|---:|---:|---:|---:|---:|
| Opus → Sonnet | 16 | 14 | 0.544 | 0.624 | −13% (−24 to −0.4) |
| Fable → Sonnet | 18 | 19 | 0.654 | 0.649 | +1% (−15 to +16) |

With Opus, the default prompt did as well once its allowlist was off: 16 solved at $0.536. The lean prompt cost less than the Neon setup with both pairs, by 48% with Opus (37% to 57%) and 38% with Fable (30% to 45%).

We chose these tests after trying the setup on the 12 pilot tasks with four pairs. There it cost 9% to 16% less than the default, and solved from one task fewer to two more. [runs-pilot.csv](runs-pilot.csv) lists the 216 valid attempts on those tasks: the default prompt, the setup (`neon`), its prompts alone (`neon-prompt`) and the default prompt with the allowlist off (`default-shell-free`).

We do not publish the setup's prompts or code, because the wording is Antigravity's. These runs cannot be repeated from this repository.

## Against each planner alone

The tables above compare prompts. This one compares each pair with its planner working alone on the same tasks.

| Pair | Prompt | Tasks | Solved, pair | Planner alone | USD per attempt, pair | Planner alone | Change (95% interval) |
|---|---|---:|---:|---:|---:|---:|---:|
| Opus 5.5 high → Sonnet 5.5 medium | Lean prompt | 32 | 14 | 17 | 0.285 | 0.541 | **−47% (−56 to −36)** |
| Opus 5.5 high → Sonnet 5.5 medium | Default prompt | 32 | 14 | 17 | 0.624 | 0.541 | **+15% (+1 to +31)** |
| Opus 5.5 high → Sonnet 5.5 medium | Neon setup | 32 | 16 | 17 | 0.544 | 0.541 | +1% (−16 to +17) |
| Fable 5.2 medium → Sonnet 5.5 high | Lean prompt | 32 | 18 | 19 | 0.404 | 0.592 | **−32% (−44 to −15)** |
| Fable 5.2 medium → Sonnet 5.5 high | Default prompt | 32 | 19 | 19 | 0.649 | 0.592 | +10% (−7 to +30) |
| Fable 5.2 medium → Sonnet 5.5 high | Neon setup | 32 | 18 | 19 | 0.654 | 0.592 | +10% (−7 to +32) |
| Astra 6.3 high → Sol 6.2 high | Lean prompt | 12 | 9 | 9 | 0.399 | 0.951 | **−58% (−67 to −48)** |
| Astra 6.3 high → Sol 6.2 high | Default prompt | 12 | 9 | 9 | 0.694 | 0.951 | **−27% (−43 to −10)** |

With the lean prompt, all three pairs cost less than their planner alone. With the default prompt only the Astra pair did, and the Opus pair cost more. No difference in tasks solved is clear. The largest is three tasks of 32 with Opus, with an interval of −22 to +3 points.

The single-model runs are not all of the same date:

- **Opus alone** is the first trial of the [published runs](../../../records/swe-rebench/results.jsonl) of December 6, on Pi 1.7.0. The Opus pair with the default prompt cost 8% more here than in its own published runs (−1% to +19%), so part of its +15% may come from the Pi version.
- **Fable alone** is 32 new runs of December 21, on Pi 1.10.0 and the harness the pairs used. One reached the 50-minute session limit. Its patch passes the tests, but we had fixed beforehand that such a run counts as unsolved.
- **Astra alone** is the [December 13 pilot](../2026-12-13-astra-pilot/README.md).

## Patch quality

Three judges ranked the patches without seeing which setting wrote them: Astra 6.3, Opus 5.5 and Gemini 4 Neon, each at high reasoning. For each pair we took the tasks that the planner alone and the pair under every prompt had solved. A judge saw the task and one patch per setting under neutral labels, in two orders, and ranked them with no scores. All 228 judgements were valid.

Each figure is how often the judges ranked the first patch above the second, averaged over tasks. 50% is no preference. Bold marks a 95% interval that excludes it.

| Judges rank | Opus 5.5 high → Sonnet 5.5 medium, 13 tasks | Fable 5.2 medium → Sonnet 5.5 high, 16 tasks | Astra 6.3 high → Sol 6.2 high, 9 tasks |
|---|---:|---:|---:|
| Lean prompt over planner alone | **15% (3 to 31)** | 36% (13 to 60) | 35% (17 to 54) |
| Default prompt over planner alone | 28% (8 to 54) | 59% (40 to 78) | 61% (37 to 83) |
| Neon setup over planner alone | 37% (18 to 56) | 61% (42 to 79) | not run |
| Lean prompt over default prompt | **17% (3 to 35)** | **10% (0 to 24)** | **31% (15 to 48)** |
| Lean prompt over Neon setup | **17% (4 to 33)** | **15% (2 to 30)** | not run |
| Neon setup over default prompt | 62% (40 to 81) | 45% (28 to 62) | not run |

- **Lean against the default prompt.** The lean patches ranked lower for all three pairs. With Fable the default patch was ahead on 14 of 16 tasks.
- **Lean against the planner alone.** The lean patches ranked lower with Opus. With Fable and Astra the interval includes 50%.
- **The default prompt and the Neon setup against the planner alone.** No difference is clear for any pair.

With the Claude pairs the lean patches are smaller. Their median is 79 added lines with Opus, against 135 with the default prompt and 187 for Opus alone, and 90 with Fable, against 133 and 124. The judges' reasons most often name cases the patch does not handle and thinner tests. The Astra pair's lean patches are not smaller, at 109 lines against 95.

So the lean prompt's saving comes with patches that reviewers would rank lower, and the tasks' tests do not show it. The extension has since [adopted this prompt](https://github.com/josemanosalvas/pi-orchestrator-mode/pull/5) as its default. We did not judge patches made with that version.

What limits these figures:

- **Tasks.** A pair has 9 to 16 judged tasks, and only tasks that every setting solved. The panel says nothing about the tasks a setting failed.
- **Judges.** Opus and Astra ranked patches that their own model planned or wrote. For lean against default the three judges agree with the Claude pairs, at 6% to 19% each. With the Astra pair they split: Neon preferred the lean patch in 61% of its judgements, Astra in 22% and Opus in 11%. Astra replied with a median of 35 reasoning tokens.
- **Order.** No judge favoured a label position. Each judge kept its first choice across the two orders in 31 to 34 of the 38 sets.
- **Dates.** The Opus-alone patches are from December 6 and Pi 1.7.0.
- **Other panels.** This panel's rubric and judges differ from the [earlier ones](../../../analysis/judging/README.md), so its figures do not compare with the leaderboard's.

The [study command](../../../analysis/README.md#planner-prompt-study) recomputes both tables, and each judge's share, from the run lists and the [judging records](../../../records/judging/swe-rebench-settings.jsonl).

## The 17 hard tasks

Reading less seemed most likely to hurt on the [17 hard tasks](../../../tasks/sets/swe-rebench-hard17.json). Fifteen are among the 32 above. We ran the lean prompt once more on all 17 and compared that run with the published default-prompt runs, two per task.

| Pair | Solved, lean | Solved, default | USD per attempt, lean | Default | Change (95% interval) |
|---|---:|---:|---:|---:|---:|
| Fable → Sonnet | 4 | 3.5 | 0.354 | 0.609 | −42% (−49 to −35) |
| Opus → Sonnet | 2 | 1.0 | 0.273 | 0.569 | −52% (−61 to −41) |

The published runs used Pi 1.7.0. On the 15 shared tasks, against the default attempts made on the same Pi version the day before, both lean attempts together cost 33% less with Fable (4 solved against 3) and 45% less with Opus (1.5 against 1).

## Astra 6.3 with Sol on 12 tasks

In 36 clean attempts, three per task, every task ended as it had under the default prompt in the [December 13 pilot](../2026-12-13-astra-pilot/README.md).

| Planner prompt | Attempts | Solved | USD per attempt | Planner, first plan | Planner, review | Executor | Attempts with a hand-back |
|---|---:|---:|---:|---:|---:|---:|---:|
| Default, pilot | 12 | 9 | 0.694 | 0.406 | 0.099 | 0.190 | 5 |
| Lean, first attempt | 12 | 9 | 0.366 | 0.132 | 0.054 | 0.181 | 2 |
| Lean, second attempt | 12 | 9 | 0.420 | 0.136 | 0.108 | 0.176 | 4 |
| Lean, third attempt | 12 | 9 | 0.411 | 0.143 | 0.083 | 0.185 | 3 |

The three lean attempts average $0.399, and each of the 12 tasks cost less on average than in the pilot.

The saving came from the first plan, which cost a third as much. Sol's cost did not rise, and it handed back in 9 of 36 attempts against 5 of 12. Astra made a median of eight tool calls before the first handoff, down from 25.5, and exceeded eight once, with nine.

## The prompt

The [lean prompt](planner-lean.md) is the extension's default planner prompt with two sections changed. "How much to plan" caps reading at eight tool calls before the first handoff. "A lean plan" replaces "A full plan": the planner settles the decisions and lists under **Yours to settle:** the details it leaves to the executor. The executor prompt is the default.

The idea came from the [planner cost breakdown](../../../analysis/planner-cost/README.md): reading before the first handoff took 64% of Astra's cost in this pair.

## MemPalace #1004 with the default prompt

The [December 19 report](../2026-12-19-astra-executors/README.md) saw three misses on this task. We repeated Astra high with Sol high five times and it solved all five, at $0.29 to $0.33 per attempt.

The plans differ. All six Astra high with Sol plans, the pilot's included, matched a room name as a delimited token inside a folder name. The three plans behind the misses (Luna, Terra and Astra medium with Sol) required an exact folder name. The planner's prompt was identical in all nine runs. We do not know why the plans split this way.

## Method

From December 19 to 21 we used Pi 1.10.0, harness `ffb17dc` with a clean tree, extension `7c0fdb1`, these settings for [Astra](arms.json) and [Claude](arms-claude.json), and [Docker patch replay](../../guides/evaluation.md). The default Claude attempts used the runner's `ext-pi` and `ext-pi-fable-medium-sonnet-high` arms. The planner's shell allowlist was on except in the control, the Neon setup and `fable-sonnet-pr5`. The last used the extension at `1785c6a` and its built-in prompts. The Neon setup used the same models and levels, with unpublished builds of the extension (`7401219`) and the harness (`52b9ec9`) that add its messages and tool names. Astra and Sol both used high reasoning. For every counted attempt we checked the models and levels, the prompt hash, the handoff, the replay and the session for errors. The [leaderboard](../../leaderboard.md#swe-rebench) counts the Claude runs with the default prompt ([which ones](../../../records/SELECTION.md#planner-prompt-study)). The other settings stay outside it.

Nineteen Claude attempts failed the read-only check because the harness classed at least one of the planner's shell commands as able to change files: three with the default prompt, four in the control, twelve with the Neon setup and none with the lean prompt. With the Neon setup, most were scratch scripts the planner wrote to try things out, and none of those is in a graded patch. All nineteen count. No attempt by a Claude pair timed out or hit a usage limit. The 290 pair attempts cost $142.65, and the 32 Fable-alone attempts $18.95.

Intervals resample tasks 10,000 times. The six tests on the 32 tasks are not corrected for multiple comparisons. With a Bonferroni correction, the three lean results still pass on cost, and neither the Neon setup nor the control does. The [comparison command](../../../analysis/README.md#compare-two-settings) recomputes the Claude comparisons from [runs-claude.csv](runs-claude.csv); the 17-task table also needs the [published records](../../../records/swe-rebench/results.jsonl). Its intervals can differ from these by a point.

We judged patch quality on December 21, after every run above. The panel's candidates, judges and measure, and the Fable-alone runs, were fixed in writing before the first of those runs. The judges ran as fresh threads in T3 Code with [these scripts](../../../analysis/judging/settings/), and a reply counted only if the judge had used no tool. Astra returned 11 replies that did not parse, and each passed on a retry. We did not price the judging.

The Codex usage limit ended 14 further attempts: cpp-linter-hooks #206 on the second attempt, all 12 of the first try at a third, and one rerun. The harness voided them and we reran each task until it finished. The voided attempts cost $0.52 and appear in no table. The 36 counted lean attempts cost $14.37 and the five MemPalace repeats $1.56.

The run lists for [Astra](runs.csv) and [Claude](runs-claude.csv) split each attempt's estimated cost into the planner's first plan, its reviews and the executor. The Fable-alone attempts are in the Claude list as pair `fable`, setting `alone`, with those columns empty. The default Astra row comes from the pilot's 12 Astra 6.3 with Sol runs, made December 11 and 12 with harness `a4ba57e` and not repeated here. Astra's lean attempts ran three at a time, so their times are not comparable with the pilot's. The default prompt has one attempt per task here, so its own run-to-run variation is not measured.
