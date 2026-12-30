# Orchestrator-Bench

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/overview-dark.svg">
  <img src="assets/overview-light.svg" alt="The benchmark grades each attempt, records patch scores and cost, and ranks configurations by task resolution.">
</picture>

## Run an experiment

- [Offline example](guides/quickstart.md)
- [SWE-bench Pro](../harness/swebench/README.md), [SWE-rebench](guides/tasks.md#swe-rebench-tasks) and [ProgramBench](../harness/programbench/README.md)
- [T3 runs](guides/t3-runs.md)
- [Add a configuration](guides/configurations.md) or [task source](guides/tasks.md#adding-a-task-source)

## Interpret results

- [Leaderboard](leaderboard.md), [results page](https://josemanosalvas.github.io/orchestrator-bench/) and [limitations](limitations.md)
- [Grading](guides/evaluation.md), [blind judging](../analysis/judging/README.md) and [statistics](../analysis/README.md)
- [Record schemas and verification](../records/README.md), [selection rules](../records/SELECTION.md) and [experiment files](../experiments/README.md)

## Studies

- [The tests pass. Is the code ready to merge?](reports/2026-12-30-judging-agent-code/README.md) (what the runs show about judging agents' code)
- [Closing result: a pair against one model alone](reports/2026-12-29-closing-result/README.md) (30 blind votes by a person, 600 judgements on noise)
- [Are the SWE-rebench tests fair?](reports/2026-12-29-hidden-tests/README.md) (two models' opinion on 122 tasks)
- [Judging 25 more comparisons](reports/2026-12-29-judging-25-comparisons/README.md) (3,102 judgements)
- [Antigravity's orchestrator against Gemini 4 Neon alone on 44 SWE-rebench tasks](reports/2026-12-28-antigravity-44-tasks/README.md)
- [Confirmation: Opus 5.6 planning for Haiku 5.5 on 141 new SWE-rebench tasks](reports/2026-12-27-opus-haiku-confirmation/README.md) (846 runs)
- [Astra, Sol and Luna on SWE-rebench](reports/2026-12-26-openai-shortlist/README.md) (340 runs and a comparison with eight published Claude and OpenAI pairs)
- [Screen: Opus 5.6 planning for Luna 6 on SWE-rebench](reports/2026-12-26-opus-luna-6/README.md) (68 runs)
- [Screen: Astra 6.3 planning for Haiku 5.5 on SWE-rebench](reports/2026-12-26-astra-haiku-5-5/README.md) (68 runs)
- [Astra 6.3 planning for Sol 6.2 on SWE-rebench](reports/2026-12-25-astra-sol/README.md) (5 trials per task)
- [Opus 5.6 planning for Haiku 5.5 on SWE-rebench](reports/2026-12-25-opus-haiku-5-5/README.md)
- [Astra 6.3 on 44 SWE-rebench tasks](reports/2026-12-25-astra-6-3-screen/README.md) (1 run per task)
- [Opus 5.6 planning for Sonnet 5.6 on SWE-rebench](reports/2026-12-25-opus-sonnet-5-6/README.md)
- [Fable 5.2 planning for Opus 5.6 on SWE-rebench](reports/2026-12-25-fable-opus-5-6/README.md)
- [Gemini 4 Neon: medium against high thinking](reports/2026-12-25-neon-medium/README.md)
- [Antigravity's orchestrator against Gemini 4 Neon alone on 14 SWE-rebench tasks](reports/2026-12-25-antigravity-orchestrator/README.md)
- [Fable 5.2 and Opus 5.6 planning for Sonnet 5.6 and Haiku 5.5 on 157 SWE-rebench tasks](reports/2026-12-24-fable-opus-sonnet-157-tasks/README.md) (2,821 runs, no ranks)
- [Five OpenAI-only configurations on all of HARD-51](reports/2026-12-24-openai-hard51/README.md)
- [Reasoning effort in Opus 5.6 pairs: stopped early](reports/2026-12-24-opus-5-6-effort-grid/README.md)
- [Opus 5.6 against Opus 5.5 on SWE-rebench](reports/2026-12-22-opus-5-6/README.md)
- [Seven planted mistakes in the long tasks' graders](reports/2026-12-21-long-grader-check/README.md)
- [A planner that reads less, with Fable, Opus and Astra on SWE-rebench](reports/2026-12-19-astra-lean-planner/README.md)
- [Astra 6.3 with Luna on 12 SWE-rebench tasks and Terra on four](reports/2026-12-19-astra-executors/README.md)
- [Astra 6.3 on 12 SWE-rebench tasks](reports/2026-12-13-astra-pilot/README.md)
- [Single models and pairs on larger tasks](reports/2026-12-07-larger-tasks/README.md)
- [Where the planner's cost goes](../analysis/planner-cost/README.md)
- [Choosing a model from the task description](../analysis/model-selector-routing/README.md)
- [Four small fixtures](reports/2026-11-29-fixture-study/README.md)
