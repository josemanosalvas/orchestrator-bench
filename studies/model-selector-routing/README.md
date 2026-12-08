# Model-selector routing

This study asks whether a model that reads only a task's text can tell which tasks need the strong model. Each selector model (`selector.py`) receives the task text exactly as the agents were sent it. It has no repository, no tools and no session. It answers with the probability that the cheap arm resolves the task, and with a pick: cheap or strong. `analyze.py` then scores the routed policy against the existing run records: resolved rate, cost and judged quality.

The code was moved from the private archive. Only the path handling changed: hard-coded paths are now the environment variables listed in each file's header.

- `selector.py`: one call per (set, task, selector model, repeat) through Pi. The selector's prompts (`SYSTEM` and `SYSTEM_PLAN`) are in this file.
- `build_prompts.mjs`: writes `prompts/<set>/<short>.txt`, the task text from `harness/swebench/tasks.mjs` `taskPrompt`. These text files are upstream task statements, so they are not committed. Rebuild them from the public task checkouts (`SWEBENCH_PRO_TASKS`, `SWE_REBENCH_TASKS`).
- `prompts/<set>.tsv`: the task list of each set, as short name and instance id only. The sets are `reb` (44), `hard51` (51), `plan-reb` (44) and `plan-hard51` (50).
- `analyze.py [reb|hard51]`: prints the policy table and writes `curve-<set>.csv`.

## Results (`results/`)

All of these files are written by `harness/scripts/publish-records.mjs`. Each has a manifest.

- `calls.jsonl`: 966 calls (`orchestrator-bench/selector-call@1`), covering the parsed `p_cheap`, `p_strong` and `pick`, plus usage, cost and timing. The selector's free-text answer is replaced by its sha256 and length, because it paraphrases the task text.
- `curve-reb.csv`, `curve-hard51.csv`, `curve-plan-reb.csv`: the routing curves, copied unchanged.
- `judged-reb.json`: the council scores that `analyze.py` reads for SWE-rebench, copied unchanged.

To rerun the analysis on the published files, set:

```sh
SELECTOR_CALLS=results/calls.jsonl SELECTOR_JUDGED=results/judged-reb.json PLAN_EXECUTE_EVALS_HOME=<directory with sbp-/reb-results.jsonl>
```

`analyze.py` also reads the length of every task text from `prompts/<set>/<short>.txt`, so run `build_prompts.mjs` first. It uses only the parsed fields of each call (`p_cheap`, `pick`), not the answer text.

On SWE-rebench, the routed policy kept 26 of 27 resolved tasks at a 25% saving, and judged quality fell from 7.86 to 5.85. On HARD-51, the AUC was 0.43–0.55. The saving's 95% interval reproduces as 14–38% (see `records/SELECTION.md`).
