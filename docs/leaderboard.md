# Leaderboard

Only configurations that completed the full task set qualify for a rank. We rank by the mean resolution rate across tasks. Ties share a rank. For partial coverage, compare rows with the same task-set letter within a group.

Intervals are 95%. Each task has equal weight in the task average. The run share gives more weight to tasks with more trials. Costs use list prices. "Judged" counts the sets in which blind judges ranked the patches. [Pair versus each model alone](#pair-versus-each-model-alone) shows which patches they preferred.

[Selection rules](../records/SELECTION.md) · [Statistics](../analysis/README.md#statistics) · [Experiments](../experiments/README.md) · [Download JSON](../experiments/leaderboard.json)

Regenerate from published records with `npm run build:leaderboard`.

## SWE-bench Pro, HARD-51

51 tasks; task source: SWE-bench Pro V2 (66f9276). 639 counted runs from `records/swebench-pro/results.jsonl`.

Excluded rows remain in the records.

- 83 rows of other programs or tasks ([list](#not-in-the-leaderboard))
- 734 earlier grades of the same patch (the re-grade changed 107 void decisions)
- 76 infrastructure failures (no model output, zero cost, no change), replaced by a later run under the same id
- 6 real attempts under an ID already used for a real attempt
- 4 void runs

### Ranked: completed all 51 tasks (4 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | claude-sonnet-5-5 | high → medium | 51/51 | 152 | 98.0% [95.4, 100.0] | 98.0% [95.4, 100.0] | $0.694 | 44 sets, swebench-pro-hard51 | 2026-12-06 | 2–3 trials/task; unequal trials; dirty 100% |
| 2 | pi | single | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-high/README.md) | — | high | 51/51 | 150 | 96.7% [92.8, 99.3] | 96.7% [92.8, 99.3] | $0.659 | 44 sets, swebench-pro-hard51 | 2026-12-06 | 1–3 trials/task; unequal trials; dirty 100% |
| 3 | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_gpt-6-luna-max/README.md) | gpt-6-luna | high → max | 51/51 | 51 | 94.1% [84.1, 98.0] | 94.1% [84.1, 98.0] | $0.734 | 35 sets, swebench-pro-hard51 | 2026-12-06 | 1 trial/task; dirty 100% |
| 4 | pi | single | [claude-sonnet-5-5](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-medium/README.md) | — | medium | 51/51 | 153 | 73.9% [63.4, 83.7] | 73.9% [63.4, 83.7] | $0.106 | 44 sets, swebench-pro-hard51 | 2026-12-06 | 3 trials/task; dirty 100% |

### Partial coverage, not ranked (18 configurations)

| Task set | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | pi | single | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-medium/README.md) | — | medium | 15/51 | 15 | 93.3% [70.2, 98.8] | 93.3% [70.2, 98.8] | $0.469 | 14 sets, swebench-pro-thinking-screen | 2026-12-06 | 1 trial/task; 15 tasks; dirty 53% |
| A | pi | single | [claude-sonnet-5-5](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-high/README.md) | — | high | 15/51 | 15 | 86.7% [62.1, 96.3] | 86.7% [62.1, 96.3] | $0.197 | 13 sets, swebench-pro-thinking-screen | 2026-12-06 | 1 trial/task; 15 tasks; dirty 53% |
| A | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | high → high | 15/51 | 15 | 100.0% [79.6, 100.0] | 100.0% [79.6, 100.0] | $0.811 | 15 sets, swebench-pro-thinking-screen | 2026-12-06 | 1 trial/task; 15 tasks; dirty 47% |
| A | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | medium → high | 15/51 | 15 | 100.0% [79.6, 100.0] | 100.0% [79.6, 100.0] | $0.563 | 15 sets, swebench-pro-thinking-screen | 2026-12-06 | 1 trial/task; 15 tasks; dirty 47% |
| B | pi | single | [gpt-6-luna](../experiments/swebench-pro-hard51/20261207_pi_gpt-6-luna-max/README.md) | — | max | 7/51 | 7 | 85.7% [48.7, 97.4] | 85.7% [48.7, 97.4] | $0.043 | — | 2026-12-07 | 1 trial/task; 7 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi | single | [gpt-6.1-terra](../experiments/swebench-pro-hard51/20261207_pi_gpt-6.1-terra-high/README.md) | — | high | 6/51 | 6 | 83.3% [43.6, 97.0] | 83.3% [43.6, 97.0] | $0.054 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi | single | [gpt-6.2-sol](../experiments/swebench-pro-hard51/20261207_pi_gpt-6.2-sol-high/README.md) | — | high | 6/51 | 6 | 66.7% [30.0, 90.3] | 66.7% [30.0, 90.3] | $0.399 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-opus-5-5-medium_gpt-6-luna-max/README.md) | gpt-6-luna | medium → max | 6/51 | 6 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.432 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-opus-5-5-medium_gpt-6.1-terra-high/README.md) | gpt-6.1-terra | medium → high | 6/51 | 6 | 66.7% [30.0, 90.3] | 66.7% [30.0, 90.3] | $0.605 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [claude-sonnet-5-5](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-sonnet-5-5-high_gpt-6-luna-max/README.md) | gpt-6-luna | high → max | 6/51 | 6 | 83.3% [43.6, 97.0] | 83.3% [43.6, 97.0] | $0.232 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [gpt-6.1-terra](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.1-terra-high_gpt-6-luna-max/README.md) | gpt-6-luna | high → max | 6/51 | 6 | 66.7% [30.0, 90.3] | 66.7% [30.0, 90.3] | $0.109 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [gpt-6.2-sol](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.2-sol-high_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | high → high | 6/51 | 6 | 83.3% [43.6, 97.0] | 83.3% [43.6, 97.0] | $0.621 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [gpt-6.2-sol](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.2-sol-high_gpt-6-luna-max/README.md) | gpt-6-luna | high → max | 6/51 | 6 | 66.7% [30.0, 90.3] | 66.7% [30.0, 90.3] | $0.361 | — | 2026-12-07 | 1 trial/task; 6 tasks; dirty 100%; not judged; post-hoc task set |
| D | pi | single | [claude-sonnet-5-5](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-xhigh/README.md) | — | xhigh | 5/51 | 5 | 100.0% [56.6, 100.0] | 100.0% [56.6, 100.0] | $0.696 | — | 2026-12-06 | 1 trial/task; 5 tasks; dirty 80%; not judged |
| D | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-xhigh/README.md) | claude-sonnet-5-5 | high → xhigh | 5/51 | 5 | 100.0% [56.6, 100.0] | 100.0% [56.6, 100.0] | $0.885 | — | 2026-12-06 | 1 trial/task; 5 tasks; dirty 80%; not judged |
| D | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-xhigh/README.md) | claude-sonnet-5-5 | medium → xhigh | 5/51 | 5 | 80.0% [37.6, 96.4] | 80.0% [37.6, 96.4] | $0.658 | — | 2026-12-06 | 1 trial/task; 5 tasks; dirty 80%; not judged |
| E | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-max/README.md) | claude-sonnet-5-5 | high → max | 2/51 | 2 | 100.0% [34.2, 100.0] | 100.0% [34.2, 100.0] | $2.053 | — | 2026-12-06 | 1 trial/task; 2 tasks; dirty 100%; not judged |
| F | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-max/README.md) | claude-sonnet-5-5 | medium → max | 1/51 | 1 | 100.0% [20.7, 100.0] | 100.0% [20.7, 100.0] | $0.637 | — | 2026-12-06 | 1 trial/task; 1 task; dirty 100%; not judged |

- Set A: 15 tasks.
- Set B: 7 tasks; all within set A; post-hoc: 6 of these 7 are the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).
- Set C: 6 tasks; all within set A; post-hoc: exactly the six tasks of the mixed-model screen, chosen from the outcomes of Opus alone at high and Sonnet alone at medium (`tasks/sets/hard51-mix-6.json`).
- Set D: 5 tasks; all within set A.
- Set E: 2 tasks; all within set A.
- Set F: 1 task; all within set A.

## SWE-rebench

44 tasks; task source: SWE-rebench. 1009 counted runs from `records/swe-rebench/results.jsonl`.

Only the first run per configuration and task counts by default. Separate sections cover later runs on the selected tasks. For plans published in advance, every scheduled trial counts across all 44 tasks (`ext-pi-fable-medium-opus-high-r2`, `base-pi-fable-medium-r2`, `base-pi-r2`: 5 trials, planned in https://github.com/josemanosalvas/orchestrator-bench/issues/2; `base-pi-opus56-high`: 5 trials, planned in https://github.com/josemanosalvas/orchestrator-bench/issues/26).

Excluded rows remain in the records.

- 3 earlier grades of the same patch (the re-grade changed 3 void decisions)
- 153 infrastructure failures (no model output, zero cost, no change), replaced by a later run under the same id
- 203 runs made on a post-hoc subset after it was chosen, counted in `swe-rebench-hard17` instead
- 3 void runs
- 3 run ids with no real attempt

### Ranked: completed all 44 tasks (6 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi-plan-execute | pair | [claude-fable-5-2](../experiments/swe-rebench/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | claude-opus-5-5 | medium → high | 44/44 | 219 | 65.0% [51.4, 78.2] | 65.3% [51.6, 78.4] | $0.870 | — | 2026-12-10 | 4–5 trials/task; unequal trials; not judged |
| 2 | pi | single | [claude-fable-5-2](../experiments/swe-rebench/20261210_pi_claude-fable-5-2-medium/README.md) | — | medium | 44/44 | 218 | 64.5% [50.9, 77.7] | 65.1% [51.4, 78.1] | $0.521 | — | 2026-12-10 | 4–5 trials/task; unequal trials; not judged |
| 3 | pi | single | [claude-opus-5-6](../experiments/swe-rebench/20261222_pi_claude-opus-5-6-high/README.md) | — | high | 44/44 | 220 | 60.9% [46.8, 74.5] | 60.9% [46.8, 74.5] | $0.564 | — | 2026-12-22 | not judged |
| 4 | pi | single | [claude-opus-5-5](../experiments/swe-rebench/20261210_pi_claude-opus-5-5-high/README.md) | — | high | 44/44 | 264 | 58.0% [43.9, 71.6] | 58.0% [43.9, 71.6] | $0.540 | 18 sets, swe-rebench | 2026-12-10 | 2 batches; dirty 11% |
| 5 | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swe-rebench/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | claude-sonnet-5-5 | high → medium | 44/44 | 44 | 52.3% [37.9, 66.2] | 52.3% [37.9, 66.2] | $0.597 | 18 sets, swe-rebench | 2026-12-06 | 1 trial/task; dirty 70% |
| 6 | pi | single | [claude-sonnet-5-5](../experiments/swe-rebench/20261206_pi_claude-sonnet-5-5-medium/README.md) | — | medium | 44/44 | 44 | 43.2% [29.7, 57.8] | 43.2% [29.7, 57.8] | $0.058 | 18 sets, swe-rebench | 2026-12-06 | 1 trial/task; dirty 68% |

## SWE-rebench, post-hoc hard subset (17 tasks)

17 tasks; task source: SWE-rebench. 538 counted runs from `records/swe-rebench/results.jsonl`.

We selected the 17 tasks that none of the three 44-task configurations resolved on its first run (`tasks/sets/swe-rebench-hard17.json`). Only subsequent runs count. These results apply to the selected tasks alone.

Excluded rows remain in the records.

- 3 earlier grades of the same patch (the re-grade changed 2 void decisions)
- 153 infrastructure failures (no model output, zero cost, no change), replaced by a later run under the same id
- 51 runs whose outcomes chose this subset (run 1 of `base-pi`, `ext-pi`, `base-pi-sonnet` on these tasks)
- 5 void runs
- 3 run ids with no real attempt

### Post-hoc subset, not ranked (11 configurations)

| Task set | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | pi | single | [claude-fable-5-2](../experiments/swe-rebench-hard17/20261207_pi_claude-fable-5-2-low/README.md) | — | low | 17/17 | 17 | 17.6% [6.2, 41.0] | 17.6% [6.2, 41.0] | $0.332 | — | 2026-12-07 | 1 trial/task; 17 tasks; dirty 100%; not judged; post-hoc task set |
| A | pi-plan-execute | pair | [claude-fable-5-2](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-fable-5-2-medium_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | medium → high | 17/17 | 34 | 20.6% [2.9, 41.2] | 20.6% [2.9, 41.2] | $0.609 | — | 2026-12-07 | 2 trials/task; 17 tasks; dirty 100%; not judged; post-hoc task set |
| A | pi-plan-execute | pair | [claude-opus-5-5](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | claude-sonnet-5-5 | high → medium | 17/17 | 17 | 11.8% [3.3, 34.3] | 11.8% [3.3, 34.3] | $0.578 | — | 2026-12-07 | 1 trial/task; 17 tasks; dirty 100%; not judged; post-hoc task set |
| A | pi | single | [claude-fable-5-2](../experiments/swe-rebench-hard17/20261210_pi_claude-fable-5-2-medium/README.md) | — | medium | 17/17 | 118 | 17.6% [5.0, 31.9] | 17.8% [5.1, 32.8] | $0.456 | — | 2026-12-10 | unequal trials; 17 tasks; 2 batches; dirty 29%; not judged; post-hoc task set |
| A | pi | single | [claude-opus-5-5](../experiments/swe-rebench-hard17/20261210_pi_claude-opus-5-5-high/README.md) | — | high | 17/17 | 102 | 2.0% [0.0, 4.9] | 2.0% [0.0, 4.9] | $0.471 | — | 2026-12-10 | 17 tasks; 2 batches; dirty 17%; not judged; post-hoc task set |
| A | pi-plan-execute | pair | [claude-fable-5-2](../experiments/swe-rebench-hard17/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | claude-opus-5-5 | medium → high | 17/17 | 101 | 22.5% [6.9, 41.2] | 22.8% [6.9, 42.0] | $0.820 | — | 2026-12-10 | unequal trials; 17 tasks; 2 batches · prompt wording differs; dirty 17%; not judged; post-hoc task set |
| A | pi | single | [gpt-6.3-astra](../experiments/swe-rebench-hard17/20261221_pi_gpt-6.3-astra-high/README.md) | — | high | 17/17 | 17 | 17.6% [6.2, 41.0] | 17.6% [6.2, 41.0] | $0.850 | — | 2026-12-21 | 1 trial/task; 17 tasks; not judged; post-hoc task set |
| A | pi-plan-execute | pair | [gpt-6.3-astra](../experiments/swe-rebench-hard17/20261221_pi-plan-execute_gpt-6.3-astra-high_gpt-6.2-sol-high/README.md) | gpt-6.2-sol | high → high | 17/17 | 18 | 23.5% [5.9, 47.1] | 27.8% [5.9, 50.0] | $0.584 | — | 2026-12-21 | 1–2 trials/task; unequal trials; 17 tasks; not judged; post-hoc task set |
| A | pi | single | [claude-opus-5-6](../experiments/swe-rebench-hard17/20261222_pi_claude-opus-5-6-high/README.md) | — | high | 17/17 | 85 | 12.9% [0.0, 30.6] | 12.9% [0.0, 30.6] | $0.554 | — | 2026-12-22 | 17 tasks; not judged; post-hoc task set |
| B | pi | single | [claude-fable-5-2](../experiments/swe-rebench-hard17/20261207_pi_claude-fable-5-2-high/README.md) | — | high | 16/17 | 16 | 18.8% [6.6, 43.0] | 18.8% [6.6, 43.0] | $1.628 | — | 2026-12-07 | 1 trial/task; 16 tasks; dirty 100%; not judged; post-hoc task set |
| C | pi-plan-execute | pair | [claude-fable-5-2](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-fable-5-2-high_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | high → high | 13/17 | 13 | 15.4% [4.3, 42.2] | 15.4% [4.3, 42.2] | $1.811 | — | 2026-12-07 | 1 trial/task; 13 tasks; dirty 100%; not judged; post-hoc task set |

- Set A: 17 tasks.
- Set B: 16 tasks; all within set A; post-hoc: the tasks on which base-pi-fable-medium did not resolve its run 1.
- Set C: 13 tasks; all within set A; post-hoc: the tasks on which ext-pi-fable-medium-sonnet-high did not resolve its run 1.

## SWE-rebench, post-hoc varying subset (14 tasks)

14 tasks; task source: SWE-rebench. 70 counted runs from `records/swe-rebench/results.jsonl`.

We selected the 14 tasks that the planned runs of issue #2 resolved at least once and failed at least once (`tasks/sets/swe-rebench-varying14.json`). Only subsequent runs count. These results apply to the selected tasks alone.

Excluded rows remain in the records.

- 3 earlier grades of the same patch
- 153 infrastructure failures (no model output, zero cost, no change), replaced by a later run under the same id
- 210 runs whose outcomes chose this subset (runs 1–5 of `ext-pi-fable-medium-opus-high-r2`, `base-pi-fable-medium-r2`, `base-pi-r2` on these tasks)
- 125 runs made on these tasks before the subset was chosen
- 3 run ids with no real attempt

### Post-hoc subset, not ranked (1 configuration)

| Task set | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | pi | single | [claude-opus-5-6](../experiments/swe-rebench-varying14/20261222_pi_claude-opus-5-6-high/README.md) | — | high | 14/14 | 70 | 48.6% [25.7, 72.9] | 48.6% [25.7, 72.9] | $0.665 | — | 2026-12-22 | 14 tasks; not judged; post-hoc task set |

- Set A: 14 tasks.

## Long tasks

6 tasks; task source: orchestrator-bench long tasks (this repository, tasks/long/) (f0284fb). 90 counted runs from `records/long/results.jsonl`.

Excluded rows remain in the records.

- 37 rows of other programs or tasks ([list](#not-in-the-leaderboard))

### Ranked: completed all 6 tasks (4 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi | single | [claude-opus-5-5](../experiments/long/20261207_pi_claude-opus-5-5-high/README.md) | — | high | 6/6 | 24 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.748 | 18 sets, long-vague-session/r1 | 2026-12-07 | 4 trials/task; 6 tasks; dirty 100% |
| 1 | pi | single | [claude-opus-5-5](../experiments/long/20261207_pi_claude-opus-5-5-medium/README.md) | — | medium | 6/6 | 18 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.538 | 18 sets, long-vague-session/r1 | 2026-12-07 | 3 trials/task; 6 tasks; dirty 100% |
| 1 | pi | single | [claude-sonnet-5-5](../experiments/long/20261207_pi_claude-sonnet-5-5-high/README.md) | — | high | 6/6 | 24 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.244 | 18 sets, long-vague-session/r1 | 2026-12-07 | 4 trials/task; 6 tasks; dirty 100% |
| 1 | pi-plan-execute | pair | [claude-opus-5-5](../experiments/long/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | high → high | 6/6 | 24 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.789 | 18 sets, long-vague-session/r1 | 2026-12-07 | 4 trials/task; 6 tasks; dirty 100% |

## Vague requests and sessions

9 tasks; task source: orchestrator-bench vague requests and scripted sessions (this repository, tasks/session/) (f0284fb). 90 counted runs from `records/session/results.jsonl`.

Excluded rows remain in the records.

- 12 rows of other programs or tasks ([list](#not-in-the-leaderboard))

Ranked separately by session kind: vague requests (6 tasks) and scripted sessions (3 tasks); the task lists do not overlap.

### Vague requests, ranked: completed all 6 tasks (4 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi (vague, direct) | single | [claude-opus-5-5](../experiments/session/20261207_pi_claude-opus-5-5-high_vague-direct/README.md) | — | high | 6/6 | 18 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.508 | 18 sets, long-vague-session/r3 | 2026-12-07 | 3 trials/task; 6 tasks; dirty 61% |
| 1 | pi (vague, plan-first) | single | [claude-opus-5-5](../experiments/session/20261207_pi_claude-opus-5-5-high_vague-plan-first/README.md) | — | high | 6/6 | 18 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.409 | 18 sets, long-vague-session/r3 | 2026-12-07 | 3 trials/task; 6 tasks; dirty 61% |
| 1 | pi (vague, plan-first) | single | [claude-sonnet-5-5](../experiments/session/20261207_pi_claude-sonnet-5-5-high_vague-plan-first/README.md) | — | high | 6/6 | 18 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.133 | 18 sets, long-vague-session/r3 | 2026-12-07 | 3 trials/task; 6 tasks; dirty 61% |
| 1 | pi-plan-execute (vague, plan-first) | pair | [claude-opus-5-5](../experiments/session/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high_vague-plan-first/README.md) | claude-sonnet-5-5 | high → high | 6/6 | 18 | 100.0% [61.0, 100.0] | 100.0% [61.0, 100.0] | $0.551 | 18 sets, long-vague-session/r3 | 2026-12-07 | 3 trials/task; 6 tasks; dirty 61% |

### Scripted sessions, ranked: completed all 3 tasks (3 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi (session, direct) | single | [claude-opus-5-5](../experiments/session/20261207_pi_claude-opus-5-5-high_session-direct/README.md) | — | high | 3/3 | 6 | 100.0% [43.9, 100.0] | 100.0% [43.9, 100.0] | $2.906 | 6 sets, long-vague-session/r4 | 2026-12-07 | 2 trials/task; 3 tasks; judged 6 sets |
| 1 | pi (session, direct) | single | [claude-sonnet-5-5](../experiments/session/20261207_pi_claude-sonnet-5-5-high_session-direct/README.md) | — | high | 3/3 | 6 | 100.0% [43.9, 100.0] | 100.0% [43.9, 100.0] | $0.493 | 6 sets, long-vague-session/r4 | 2026-12-07 | 2 trials/task; 3 tasks; judged 6 sets |
| 1 | pi-plan-execute (session, direct) | pair | [claude-opus-5-5](../experiments/session/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high_session-direct/README.md) | claude-sonnet-5-5 | high → high | 3/3 | 6 | 100.0% [43.9, 100.0] | 100.0% [43.9, 100.0] | $4.624 | 6 sets, long-vague-session/r4 | 2026-12-07 | 2 trials/task; 3 tasks; judged 6 sets |

## ProgramBench

3 tasks; task source: ProgramBench (895f659). 15 counted runs from `records/programbench/results.jsonl`.

Excluded rows remain in the records.

- 2 earlier grades of the same patch (the re-grade changed 2 void decisions)
- 1 void run

### Ranked: completed all 3 tasks (4 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi | single | [claude-opus-5-5](../experiments/programbench/20261207_pi_claude-opus-5-5-xhigh/README.md) | — | xhigh | 3/3 | 4 | 66.7% [0.0, 100.0] | 50.0% [0.0, 100.0] | $9.448 | — | 2026-12-07 | 1–2 trials/task; unequal trials; 3 tasks; dirty 100%; not judged |
| 2 | pi | single | [claude-sonnet-5-5](../experiments/programbench/20261207_pi_claude-sonnet-5-5-high/README.md) | — | high | 3/3 | 3 | 0.0% [0.0, 56.1] | 0.0% [0.0, 56.1] | $3.906 | — | 2026-12-07 | 1 trial/task; 3 tasks; dirty 100%; not judged |
| 2 | pi-plan-execute | pair | [claude-opus-5-5](../experiments/programbench/20261207_pi-plan-execute_claude-opus-5-5-xhigh_claude-sonnet-5-5-high/README.md) | claude-sonnet-5-5 | xhigh → high | 3/3 | 3 | 0.0% [0.0, 56.1] | 0.0% [0.0, 56.1] | $3.801 | — | 2026-12-07 | 1 trial/task; 3 tasks; dirty 100%; not judged |
| 2 | pi-plan-execute | pair | [claude-sonnet-5-5](../experiments/programbench/20261207_pi-plan-execute_claude-sonnet-5-5-high_claude-opus-5-5-xhigh/README.md) | claude-opus-5-5 | high → xhigh | 3/3 | 3 | 0.0% [0.0, 56.1] | 0.0% [0.0, 56.1] | $4.319 | — | 2026-12-07 | 1 trial/task; 3 tasks; dirty 100%; not judged |

### Partial coverage, not ranked (1 configuration)

| Task set | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A | pi + scout | single | [claude-opus-5-5](../experiments/programbench/20261207_pi_claude-opus-5-5-xhigh_scout-claude-haiku-5-5-max/README.md) | — | xhigh | 2/3 | 2 | 50.0% [9.5, 90.5] | 50.0% [9.5, 90.5] | $8.305 | — | 2026-12-07 | 1 trial/task; 2 tasks; dirty 100%; not judged |

- Set A: 2 tasks.

## Fixtures (2026-11-29)

4 tasks; task source: orchestrator-bench fixtures (this repository, tasks/fixtures/). 24 counted runs from `records/fixtures/2026-11-29/results.jsonl`.

Excluded rows remain in the records.

- 40 rows of other programs or tasks ([list](#not-in-the-leaderboard))
- 36 runs of superseded versions

### Ranked: completed all 4 tasks (2 configurations)

| # | Scaffold | Mode | Planner | Executor | Thinking | Tasks | Runs | % resolved, task average [95%] | % resolved, runs [95%] | Mean cost per run | Judged | Date | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pi-plan-execute | pair | [claude-opus-5-5](../experiments/fixtures/20261203_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | claude-sonnet-5-5 | high → medium | 4/4 | 12 | 100.0% [51.0, 100.0] | 100.0% [51.0, 100.0] | $0.174 | — | 2026-12-03 | 3 trials/task; 4 tasks; 12 runs no commit; not judged |
| 2 | pi | single | [claude-opus-5-5](../experiments/fixtures/20261203_pi_claude-opus-5-5-high/README.md) | — | high | 4/4 | 12 | 91.7% [75.0, 100.0] | 91.7% [75.0, 100.0] | $0.141 | — | 2026-12-03 | 3 trials/task; 4 tasks; 12 runs no commit; not judged |

## Pair versus each model alone

Each baseline runs one member of the pair at the same thinking level in the matching scaffold. Coverage shows completed tasks for each side. Rows with full coverage come first.

Differences subtract the baseline from the pair. Resolution and cost weight shared tasks equally. Judge preference is the share of judgements that rank the patch of the pair above the baseline, averaged over the sets of each task, then over shared tasks: 50% is no preference. The paired bootstrap resamples tasks. Notes flag differences in run conditions.

| Coverage | Comparisons | Matching baselines | Resolution intervals excluding zero |
|---|---:|---:|---:|
| Partial | 25 | 23 | 0 |
| Post-hoc subsets | 12 | 8 | 3 |

Across all rows, 7 comparisons have no matching baseline.

| Suite | Pair | Against | Baseline | Coverage (pair / single) | Common tasks | Runs (pair / single) | Resolved, pair vs single | Δ resolved [95%] | Δ cost per task [95%] | Judges prefer the pair [95%] (sets, unit) | Excludes zero (judges: 50%) | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-high/README.md) | 51/51 / 51/51 | 51 | 152 / 150 | 98.0% vs 96.7% | +1.3 pts [-2.0, 4.6] | +$0.037 [-0.013, 0.081] | 23.5% [13.6, 34.1] (44 sets, swebench-pro-hard51) | judges | shell allowlist: on for the pair's planner, never for a single model; judged also on 44 sets of swebench-pro-hard51-noref (pair preferred 21.6%), 15 sets of swebench-pro-thinking-screen (pair preferred 13.3%) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | executor alone | pi: [claude-sonnet-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-medium/README.md) | 51/51 / 51/51 | 51 | 152 / 153 | 98.0% vs 73.9% | +24.2 pts [15.0, 34.0] | +$0.588 [0.506, 0.673] | 92.0% [85.6, 97.3] (44 sets, swebench-pro-hard51) | resolved, cost, judges | shell allowlist: on for the pair's planner, never for a single model; judged also on 44 sets of swebench-pro-hard51-noref (pair preferred 93.2%) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_gpt-6-luna-max/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-high/README.md) | 51/51 / 51/51 | 51 | 51 / 150 | 94.1% vs 96.7% | −2.6 pts [-9.2, 2.6] | +$0.077 [-0.021, 0.188] | 31.0% [18.6, 43.8] (35 sets, swebench-pro-hard51) | judges | shell allowlist: on for the pair's planner, never for a single model; judged also on 35 sets of swebench-pro-hard51-noref (pair preferred 28.6%) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_gpt-6-luna-max/README.md) | executor alone | pi: [gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi_gpt-6-luna-max/README.md) | 51/51 / 7/51 | 7 | 7 / 7 | 100.0% vs 85.7% | +14.3 pts [0.0, 42.9] | +$0.626 [0.407, 0.877] | — | cost | shell allowlist: on for the pair's planner, never for a single model |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-high/README.md) | 15/51 / 51/51 | 15 | 15 / 45 | 100.0% vs 100.0% | +0.0 pts [-20.4, 20.4] | +$0.093 [0.001, 0.207] | 16.7% [3.3, 31.7] (15 sets, swebench-pro-thinking-screen) | cost, judges | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 47% of runs, single 100% |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high/README.md) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-high/README.md) | 15/51 / 15/51 | 15 | 15 / 15 | 100.0% vs 86.7% | +13.3 pts [0.0, 33.3] | +$0.614 [0.457, 0.789] | 84.6% [69.2, 96.2] (13 sets, swebench-pro-thinking-screen) | cost, judges | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 47% of runs, single 53% |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-high/README.md) | planner alone | pi: [claude-opus-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-medium/README.md) | 15/51 / 15/51 | 15 | 15 / 15 | 100.0% vs 93.3% | +6.7 pts [0.0, 20.0] | +$0.094 [0.021, 0.172] | 35.7% [17.9, 55.4] (14 sets, swebench-pro-thinking-screen) | cost | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 47% of runs, single 53% |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-high/README.md) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-high/README.md) | 15/51 / 15/51 | 15 | 15 / 15 | 100.0% vs 86.7% | +13.3 pts [0.0, 33.3] | +$0.366 [0.284, 0.463] | 61.5% [40.4, 82.7] (13 sets, swebench-pro-thinking-screen) | cost | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 47% of runs, single 53% |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-opus-5-5-medium_gpt-6-luna-max/README.md) | planner alone | pi: [claude-opus-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-medium/README.md) | 6/51 / 15/51 | 6 | 6 / 6 | 100.0% vs 100.0% | +0.0 pts [-39.0, 39.0] | +$0.095 [-0.046, 0.256] | — | none | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 100% of runs, single 53%; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-opus-5-5-medium_gpt-6-luna-max/README.md) | executor alone | pi: [gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi_gpt-6-luna-max/README.md) | 6/51 / 7/51 | 6 | 6 / 6 | 100.0% vs 100.0% | +0.0 pts [-39.0, 39.0] | +$0.390 [0.264, 0.513] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → gpt-6.1-terra high](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-opus-5-5-medium_gpt-6.1-terra-high/README.md) | planner alone | pi: [claude-opus-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-medium/README.md) | 6/51 / 15/51 | 6 | 6 / 6 | 66.7% vs 100.0% | −33.3 pts [-66.7, 0.0] | +$0.269 [-0.024, 0.677] | — | none | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 100% of runs, single 53%; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → gpt-6.1-terra high](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-opus-5-5-medium_gpt-6.1-terra-high/README.md) | executor alone | pi: [gpt-6.1-terra high](../experiments/swebench-pro-hard51/20261207_pi_gpt-6.1-terra-high/README.md) | 6/51 / 6/51 | 6 | 6 / 6 | 66.7% vs 83.3% | −16.7 pts [-66.7, 33.3] | +$0.552 [0.250, 1.027] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-sonnet-5-5 high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-sonnet-5-5-high_gpt-6-luna-max/README.md) | planner alone | pi: [claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-high/README.md) | 6/51 / 15/51 | 6 | 6 / 6 | 83.3% vs 66.7% | +16.7 pts [0.0, 50.0] | +$0.102 [0.060, 0.148] | — | cost | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 100% of runs, single 53%; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-sonnet-5-5 high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_claude-sonnet-5-5-high_gpt-6-luna-max/README.md) | executor alone | pi: [gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi_gpt-6-luna-max/README.md) | 6/51 / 7/51 | 6 | 6 / 6 | 83.3% vs 100.0% | −16.7 pts [-50.0, 0.0] | +$0.190 [0.117, 0.288] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [gpt-6.1-terra high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.1-terra-high_gpt-6-luna-max/README.md) | planner alone | pi: [gpt-6.1-terra high](../experiments/swebench-pro-hard51/20261207_pi_gpt-6.1-terra-high/README.md) | 6/51 / 6/51 | 6 | 6 / 6 | 66.7% vs 83.3% | −16.7 pts [-50.0, 0.0] | +$0.055 [0.020, 0.094] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [gpt-6.1-terra high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.1-terra-high_gpt-6-luna-max/README.md) | executor alone | pi: [gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi_gpt-6-luna-max/README.md) | 6/51 / 7/51 | 6 | 6 / 6 | 66.7% vs 100.0% | −33.3 pts [-66.7, 0.0] | +$0.066 [0.021, 0.125] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [gpt-6.2-sol high → claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.2-sol-high_claude-sonnet-5-5-high/README.md) | planner alone | pi: [gpt-6.2-sol high](../experiments/swebench-pro-hard51/20261207_pi_gpt-6.2-sol-high/README.md) | 6/51 / 6/51 | 6 | 6 / 6 | 83.3% vs 66.7% | +16.7 pts [0.0, 50.0] | +$0.222 [0.102, 0.379] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [gpt-6.2-sol high → claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.2-sol-high_claude-sonnet-5-5-high/README.md) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-high/README.md) | 6/51 / 15/51 | 6 | 6 / 6 | 83.3% vs 66.7% | +16.7 pts [0.0, 50.0] | +$0.491 [0.330, 0.692] | — | cost | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 100% of runs, single 53%; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [gpt-6.2-sol high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.2-sol-high_gpt-6-luna-max/README.md) | planner alone | pi: [gpt-6.2-sol high](../experiments/swebench-pro-hard51/20261207_pi_gpt-6.2-sol-high/README.md) | 6/51 / 6/51 | 6 | 6 / 6 | 66.7% vs 66.7% | +0.0 pts [-39.0, 39.0] | −$0.037 [-0.151, 0.061] | — | none | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [gpt-6.2-sol high → gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi-plan-execute_gpt-6.2-sol-high_gpt-6-luna-max/README.md) | executor alone | pi: [gpt-6-luna max](../experiments/swebench-pro-hard51/20261207_pi_gpt-6-luna-max/README.md) | 6/51 / 7/51 | 6 | 6 / 6 | 66.7% vs 100.0% | −33.3 pts [-66.7, 0.0] | +$0.319 [0.201, 0.436] | — | cost | shell allowlist: on for the pair's planner, never for a single model; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 xhigh](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-xhigh/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-high/README.md) | 5/51 / 51/51 | 5 | 5 / 15 | 100.0% vs 100.0% | +0.0 pts [-43.4, 43.4] | +$0.091 [-0.015, 0.220] | — | none | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 80% of runs, single 100% |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 xhigh](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-xhigh/README.md) | executor alone | pi: [claude-sonnet-5-5 xhigh](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-xhigh/README.md) | 5/51 / 5/51 | 5 | 5 / 5 | 100.0% vs 100.0% | +0.0 pts [-43.4, 43.4] | +$0.189 [-0.098, 0.431] | — | none | shell allowlist: on for the pair's planner, never for a single model |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → claude-sonnet-5-5 xhigh](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-xhigh/README.md) | planner alone | pi: [claude-opus-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-medium/README.md) | 5/51 / 15/51 | 5 | 5 / 5 | 80.0% vs 100.0% | −20.0 pts [-60.0, 0.0] | +$0.199 [0.087, 0.334] | — | cost | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 80% of runs, single 53% |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → claude-sonnet-5-5 xhigh](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-xhigh/README.md) | executor alone | pi: [claude-sonnet-5-5 xhigh](../experiments/swebench-pro-hard51/20261206_pi_claude-sonnet-5-5-xhigh/README.md) | 5/51 / 5/51 | 5 | 5 / 5 | 80.0% vs 100.0% | −20.0 pts [-60.0, 0.0] | −$0.038 [-0.331, 0.133] | — | none | shell allowlist: on for the pair's planner, never for a single model |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 max](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-max/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-high/README.md) | 2/51 / 51/51 | 2 | 2 / 6 | 100.0% vs 100.0% | +0.0 pts [-65.8, 65.8] | +$1.026 [0.498, 1.555] | — | cost | shell allowlist: on for the pair's planner, never for a single model |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 max](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-max/README.md) | executor alone | none: no single-model configuration of claude-sonnet-5-5 at max in pi ran in this suite; not substituted: `20261206_pi_claude-sonnet-5-5-medium`, `20261206_pi_claude-sonnet-5-5-high`, `20261206_pi_claude-sonnet-5-5-xhigh` | 2/51 / — | — | — | — | — | — | — | — | — |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → claude-sonnet-5-5 max](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-max/README.md) | planner alone | pi: [claude-opus-5-5 medium](../experiments/swebench-pro-hard51/20261206_pi_claude-opus-5-5-medium/README.md) | 1/51 / 15/51 | 1 | 1 / 1 | 100.0% vs 100.0% | +0.0 pts [no interval] | +$0.397 [no interval] | — | none | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 100% of runs, single 53%; fewer than two common tasks: no interval; common tasks are the post-hoc hard51-mix-6 set, chosen from outcomes of base-pi and base-pi-sonnet (neither side) |
| swebench-pro-hard51 | pi-plan-execute: [claude-opus-5-5 medium → claude-sonnet-5-5 max](../experiments/swebench-pro-hard51/20261206_pi-plan-execute_claude-opus-5-5-medium_claude-sonnet-5-5-max/README.md) | executor alone | none: no single-model configuration of claude-sonnet-5-5 at max in pi ran in this suite; not substituted: `20261206_pi_claude-sonnet-5-5-medium`, `20261206_pi_claude-sonnet-5-5-high`, `20261206_pi_claude-sonnet-5-5-xhigh` | 1/51 / — | — | — | — | — | — | — | — | — |
| swe-rebench | pi-plan-execute: [claude-fable-5-2 medium → claude-opus-5-5 high](../experiments/swe-rebench/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | planner alone | pi: [claude-fable-5-2 medium](../experiments/swe-rebench/20261210_pi_claude-fable-5-2-medium/README.md) | 44/44 / 44/44 | 44 | 219 / 218 | 65.0% vs 64.5% | +0.5 pts [-2.7, 3.6] | +$0.350 [0.285, 0.416] | — | cost | shell allowlist: on for the pair's planner, never for a single model |
| swe-rebench | pi-plan-execute: [claude-fable-5-2 medium → claude-opus-5-5 high](../experiments/swe-rebench/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | executor alone | pi: [claude-opus-5-5 high](../experiments/swe-rebench/20261210_pi_claude-opus-5-5-high/README.md) | 44/44 / 44/44 | 44 | 219 / 220 | 65.0% vs 57.3% | +7.7 pts [0.5, 16.8] | +$0.331 [0.272, 0.387] | — | resolved, cost | shell allowlist: on for the pair's planner, never for a single model; baseline: only the 220 runs of base-pi-r2, of the entry's 264, from the pair's planned run (swe-rebench-r2) |
| swe-rebench | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/swe-rebench/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swe-rebench/20261210_pi_claude-opus-5-5-high/README.md) | 44/44 / 44/44 | 44 | 44 / 44 | 52.3% vs 61.4% | −9.1 pts [-18.2, -2.3] | +$0.060 [-0.015, 0.123] | 38.9% [22.2, 56.9] (18 sets, swe-rebench) | resolved | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 70% of runs, single 68%; baseline: only the 44 runs of base-pi, of the entry's 264, from outside any planned run, as the pair is |
| swe-rebench | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/swe-rebench/20261206_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | executor alone | pi: [claude-sonnet-5-5 medium](../experiments/swe-rebench/20261206_pi_claude-sonnet-5-5-medium/README.md) | 44/44 / 44/44 | 44 | 44 / 44 | 52.3% vs 43.2% | +9.1 pts [0.0, 20.5] | +$0.539 [0.437, 0.655] | 97.2% [91.7, 100.0] (18 sets, swe-rebench) | cost, judges | shell allowlist: on for the pair's planner, never for a single model; harness checkout with uncommitted changes: pair 70% of runs, single 68% |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 medium → claude-sonnet-5-5 high](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-fable-5-2-medium_claude-sonnet-5-5-high/README.md) | planner alone | pi: [claude-fable-5-2 medium](../experiments/swe-rebench-hard17/20261210_pi_claude-fable-5-2-medium/README.md) | 17/17 / 17/17 | 17 | 34 / 34 | 20.6% vs 8.8% | +11.8 pts [2.9, 23.5] | +$0.121 [-0.009, 0.226] | — | resolved | shell allowlist: on for the pair's planner, never for a single model; baseline: only the 34 runs of base-pi-fable-medium, of the entry's 118, from outside any planned run, as the pair is |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 medium → claude-sonnet-5-5 high](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-fable-5-2-medium_claude-sonnet-5-5-high/README.md) | executor alone | none: no single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite | 17/17 / — | — | — | — | — | — | — | — | — |
| swe-rebench-hard17 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi_claude-opus-5-5-high/README.md) | 17/17 / 17/17 | 17 | 17 / 17 | 11.8% vs 5.9% | +5.9 pts [-11.8, 23.5] | +$0.160 [0.069, 0.282] | — | cost | shell allowlist: on for the pair's planner, never for a single model; baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is |
| swe-rebench-hard17 | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | executor alone | none: no single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite | 17/17 / — | — | — | — | — | — | — | — | — |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 medium → claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | planner alone | pi: [claude-fable-5-2 medium](../experiments/swe-rebench-hard17/20261210_pi_claude-fable-5-2-medium/README.md) | 17/17 / 17/17 | 17 | 17 / 34 | 23.5% vs 8.8% | +14.7 pts [2.9, 29.4] | +$0.369 [0.286, 0.454] | — | resolved, cost | shell allowlist: on for the pair's planner, never for a single model; pair: only the 17 runs of ext-pi-fable-medium-opus-high, of the entry's 101; baseline: only the 34 runs of base-pi-fable-medium, of the entry's 118, from outside any planned run, as the pair is |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 medium → claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | executor alone | pi: [claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi_claude-opus-5-5-high/README.md) | 17/17 / 17/17 | 17 | 17 / 17 | 23.5% vs 5.9% | +17.6 pts [-5.9, 41.2] | +$0.439 [0.301, 0.632] | — | cost | shell allowlist: on for the pair's planner, never for a single model; pair: only the 17 runs of ext-pi-fable-medium-opus-high, of the entry's 101; baseline: only the 17 runs of base-pi, of the entry's 102, from outside any planned run, as the pair is |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 medium → claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | planner alone | pi: [claude-fable-5-2 medium](../experiments/swe-rebench-hard17/20261210_pi_claude-fable-5-2-medium/README.md) | 17/17 / 17/17 | 17 | 84 / 84 | 22.4% vs 21.2% | +1.2 pts [-5.9, 9.4] | +$0.371 [0.306, 0.436] | — | cost | shell allowlist: on for the pair's planner, never for a single model; pair: only the 84 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 101; baseline: only the 84 runs of base-pi-fable-medium-r2, of the entry's 118, from the pair's planned run (swe-rebench-r2) |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 medium → claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi-plan-execute_claude-fable-5-2-medium_claude-opus-5-5-high/README.md) | executor alone | pi: [claude-opus-5-5 high](../experiments/swe-rebench-hard17/20261210_pi_claude-opus-5-5-high/README.md) | 17/17 / 17/17 | 17 | 84 / 85 | 22.4% vs 1.2% | +21.2 pts [5.9, 40.0] | +$0.334 [0.267, 0.403] | — | resolved, cost | shell allowlist: on for the pair's planner, never for a single model; pair: only the 84 runs of ext-pi-fable-medium-opus-high-r2, of the entry's 101; baseline: only the 85 runs of base-pi-r2, of the entry's 102, from the pair's planned run (swe-rebench-r2) |
| swe-rebench-hard17 | pi-plan-execute: [gpt-6.3-astra high → gpt-6.2-sol high](../experiments/swe-rebench-hard17/20261221_pi-plan-execute_gpt-6.3-astra-high_gpt-6.2-sol-high/README.md) | planner alone | pi: [gpt-6.3-astra high](../experiments/swe-rebench-hard17/20261221_pi_gpt-6.3-astra-high/README.md) | 17/17 / 17/17 | 17 | 18 / 17 | 23.5% vs 17.6% | +5.9 pts [0.0, 17.6] | −$0.266 [-0.368, -0.171] | — | cost | shell allowlist: on for the pair's planner, never for a single model |
| swe-rebench-hard17 | pi-plan-execute: [gpt-6.3-astra high → gpt-6.2-sol high](../experiments/swe-rebench-hard17/20261221_pi-plan-execute_gpt-6.3-astra-high_gpt-6.2-sol-high/README.md) | executor alone | none: no single-model configuration of gpt-6.2-sol at high in pi ran in this suite | 17/17 / — | — | — | — | — | — | — | — | — |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 high → claude-sonnet-5-5 high](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-fable-5-2-high_claude-sonnet-5-5-high/README.md) | planner alone | pi: [claude-fable-5-2 high](../experiments/swe-rebench-hard17/20261207_pi_claude-fable-5-2-high/README.md) | 13/17 / 16/17 | 13 | 13 / 13 | 15.4% vs 7.7% | +7.7 pts [0.0, 23.1] | +$0.476 [0.234, 0.799] | — | cost | shell allowlist: on for the pair's planner, never for a single model; single ran only the tasks on which base-pi-fable-medium did not resolve its run 1; pair ran only the tasks on which ext-pi-fable-medium-sonnet-high did not resolve its run 1 |
| swe-rebench-hard17 | pi-plan-execute: [claude-fable-5-2 high → claude-sonnet-5-5 high](../experiments/swe-rebench-hard17/20261207_pi-plan-execute_claude-fable-5-2-high_claude-sonnet-5-5-high/README.md) | executor alone | none: no single-model configuration of claude-sonnet-5-5 at high in pi ran in this suite | 13/17 / — | — | — | — | — | — | — | — | — |
| long | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/long/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/long/20261207_pi_claude-opus-5-5-high/README.md) | 6/6 / 6/6 | 6 | 24 / 24 | 100.0% vs 100.0% | +0.0 pts [-39.0, 39.0] | +$0.041 [-0.046, 0.113] | 47.2% [27.8, 72.2] (18 sets on 6 tasks, long-vague-session/r1) | none | shell allowlist: on for the pair's planner, never for a single model; judged also on 18 sets of long-vague-session/r2 (pair preferred 44.4%) |
| long | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/long/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high/README.md) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/long/20261207_pi_claude-sonnet-5-5-high/README.md) | 6/6 / 6/6 | 6 | 24 / 24 | 100.0% vs 100.0% | +0.0 pts [-39.0, 39.0] | +$0.545 [0.321, 0.863] | 83.3% [66.7, 97.2] (18 sets on 6 tasks, long-vague-session/r1) | cost, judges | shell allowlist: on for the pair's planner, never for a single model |
| session | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/session/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high_vague-plan-first/README.md) (vague, plan-first) | planner alone | pi: [claude-opus-5-5 high](../experiments/session/20261207_pi_claude-opus-5-5-high_vague-plan-first/README.md) | 6/6 / 6/6 | 6 | 18 / 18 | 100.0% vs 100.0% | +0.0 pts [-39.0, 39.0] | +$0.142 [0.027, 0.297] | 53.7% [24.1, 83.3] (18 sets on 6 tasks, long-vague-session/r3) | cost | shell allowlist: on for the pair's planner, never for a single model |
| session | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/session/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high_vague-plan-first/README.md) (vague, plan-first) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/session/20261207_pi_claude-sonnet-5-5-high_vague-plan-first/README.md) | 6/6 / 6/6 | 6 | 18 / 18 | 100.0% vs 100.0% | +0.0 pts [-39.0, 39.0] | +$0.418 [0.262, 0.624] | 72.2% [61.1, 86.1] (18 sets on 6 tasks, long-vague-session/r3) | cost, judges | shell allowlist: on for the pair's planner, never for a single model |
| session | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/session/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high_session-direct/README.md) (session, direct) | planner alone | pi: [claude-opus-5-5 high](../experiments/session/20261207_pi_claude-opus-5-5-high_session-direct/README.md) | 3/3 / 3/3 | 3 | 6 / 6 | 100.0% vs 100.0% | +0.0 pts [-56.1, 56.1] | +$1.718 [0.167, 2.839] | 0.0% [0.0, 56.1] (6 sets on 3 tasks, long-vague-session/r4) | cost | shell allowlist: on for the pair's planner, never for a single model |
| session | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 high](../experiments/session/20261207_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-high_session-direct/README.md) (session, direct) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/session/20261207_pi_claude-sonnet-5-5-high_session-direct/README.md) | 3/3 / 3/3 | 3 | 6 / 6 | 100.0% vs 100.0% | +0.0 pts [-56.1, 56.1] | +$4.130 [2.926, 5.036] | 83.3% [50.0, 100.0] (6 sets on 3 tasks, long-vague-session/r4) | cost | shell allowlist: on for the pair's planner, never for a single model |
| programbench | pi-plan-execute: [claude-opus-5-5 xhigh → claude-sonnet-5-5 high](../experiments/programbench/20261207_pi-plan-execute_claude-opus-5-5-xhigh_claude-sonnet-5-5-high/README.md) | planner alone | pi: [claude-opus-5-5 xhigh](../experiments/programbench/20261207_pi_claude-opus-5-5-xhigh/README.md) | 3/3 / 3/3 | 3 | 3 / 4 | 0.0% vs 66.7% | −66.7 pts [-100.0, 0.0] | −$4.090 [-9.628, 1.653] | — | none | — |
| programbench | pi-plan-execute: [claude-opus-5-5 xhigh → claude-sonnet-5-5 high](../experiments/programbench/20261207_pi-plan-execute_claude-opus-5-5-xhigh_claude-sonnet-5-5-high/README.md) | executor alone | pi: [claude-sonnet-5-5 high](../experiments/programbench/20261207_pi_claude-sonnet-5-5-high/README.md) | 3/3 / 3/3 | 3 | 3 / 3 | 0.0% vs 0.0% | +0.0 pts [-56.1, 56.1] | −$0.105 [-3.433, 1.810] | — | none | — |
| programbench | pi-plan-execute: [claude-sonnet-5-5 high → claude-opus-5-5 xhigh](../experiments/programbench/20261207_pi-plan-execute_claude-sonnet-5-5-high_claude-opus-5-5-xhigh/README.md) | planner alone | pi: [claude-sonnet-5-5 high](../experiments/programbench/20261207_pi_claude-sonnet-5-5-high/README.md) | 3/3 / 3/3 | 3 | 3 / 3 | 0.0% vs 0.0% | +0.0 pts [-56.1, 56.1] | +$0.413 [-0.279, 1.529] | — | none | — |
| programbench | pi-plan-execute: [claude-sonnet-5-5 high → claude-opus-5-5 xhigh](../experiments/programbench/20261207_pi-plan-execute_claude-sonnet-5-5-high_claude-opus-5-5-xhigh/README.md) | executor alone | pi: [claude-opus-5-5 xhigh](../experiments/programbench/20261207_pi_claude-opus-5-5-xhigh/README.md) | 3/3 / 3/3 | 3 | 3 / 4 | 0.0% vs 66.7% | −66.7 pts [-100.0, 0.0] | −$3.572 [-6.206, 0.067] | — | none | — |
| fixtures | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/fixtures/20261203_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | planner alone | pi: [claude-opus-5-5 high](../experiments/fixtures/20261203_pi_claude-opus-5-5-high/README.md) | 4/4 / 4/4 | 4 | 12 / 12 | 100.0% vs 91.7% | +8.3 pts [0.0, 25.0] | +$0.034 [-0.028, 0.132] | — | none | shell allowlist: on for the pair's planner, never for a single model |
| fixtures | pi-plan-execute: [claude-opus-5-5 high → claude-sonnet-5-5 medium](../experiments/fixtures/20261203_pi-plan-execute_claude-opus-5-5-high_claude-sonnet-5-5-medium/README.md) | executor alone | none: no single-model configuration of claude-sonnet-5-5 at medium in pi ran in this suite | 4/4 / — | — | — | — | — | — | — | — | — |

## Not in the leaderboard

- Pilot tasks outside HARD-51: 69 rows, 33 run IDs, 3 tasks ([swebench-pro](../records/swebench-pro/results.jsonl)).
- Fixture arms without definitions: 36 rows, 36 run IDs, 4 tasks ([fixtures/2026-11-29-h2h](../records/fixtures/2026-11-29-h2h/results.jsonl)).
- Claude Code, with and without the plan-execute skill: 77 rows, 76 run IDs, 13 tasks ([fixtures/2026-11-29](../records/fixtures/2026-11-29/results.jsonl), [long](../records/long/results.jsonl), [session](../records/session/results.jsonl)).
- Antigravity (3 rows are also pilot rows): 29 rows, 28 run IDs, 14 tasks ([fixtures/2026-11-29](../records/fixtures/2026-11-29/results.jsonl), [swebench-pro](../records/swebench-pro/results.jsonl)).

## Flags

- Trial and task counts flag fewer than 5 trials per task or fewer than 20 tasks. With uneven trials, the run rate weights some tasks more heavily.
- `N batches` pools runs of one configuration made at different times. Each comparison above uses one batch and names it in its notes. `prompt wording differs` means the batches of a pair ran differently worded planner or executor prompts.
- `dirty N%` gives the share of runs with uncommitted harness changes. `runs no commit` counts missing revisions.
- `price assumed` uses rates from another model.
- Judging flags mark missing scores or fewer than 10 judged sets.
- `model/level mismatch` marks a difference from the arm definition. `inferred field` marks a missing setting recovered from records.
- `post-hoc task set` means earlier outcomes determined the subset.
