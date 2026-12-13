# Choosing a model from the task description

On SWE-rebench, routing tasks to Opus or Sonnet kept 26 of Opus's 27 successes and cut estimated cost by 25% (95% interval 14–38%). Patch scores fell from 7.86 to 5.85. On HARD-51, selectors achieved an AUC of 0.43 to 0.55.

[`selector.py`](selector.py) asks Pi for the cheaper model's chance of success and a model choice. Each call sees the prompt without tools or repository access. [Analysis](analyze.py) scores choices against existing runs.

## Reproduce the analysis

1. Point `SWEBENCH_PRO_TASKS` and `SWE_REBENCH_TASKS` at local task directories. Set `PLAN_EXECUTE_EVALS_HOME` to the directory containing `sbp-results.jsonl` and `reb-results.jsonl`.
2. Use [build_prompts.mjs](build_prompts.mjs) to regenerate the text files needed for prompt lengths. Set `REB_TASKS_TSV` and `HARD51_ORDER` if the lists are outside the default paths. Keep task text out of Git.
3. Set `SELECTOR_CALLS` to `results/calls.jsonl` and `SELECTOR_JUDGED` to `results/judged-reb.json`. Run `analyze.py` with `reb` or `hard51` to print the policy table and write the curve.

The [published results](results/) contain 966 calls, scores and routing curves. Calls retain parsed probabilities, choices, usage, cost and timing. A hash and length replace each free-text answer. The [task lists](prompts/) cover 44 SWE-rebench and 51 HARD-51 prompts, plus 44 and 50 plan variants respectively.
