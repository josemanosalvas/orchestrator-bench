# ProgramBench cells

Runs Pi arms on [ProgramBench](https://github.com/facebookresearch/ProgramBench) tasks (rebuild a program from its executable and documentation) and scores the result with the benchmark's grader.

1. The workspace is copied out of the task image into a run directory, so Pi edits it on the host.
2. The agent runs everything with `sbx <command>`, in a container started like the baseline agent's: workspace mounted, no network, user `agent`, no ptrace, 180 seconds per command.
3. The task text is the baseline's (mini-swe-agent's `programbench.yaml`), with its command-loop section replaced by a note on `sbx`.
4. The workspace is packed in the container as `submission.tar.gz` and graded by `programbench eval`; the score is the share of hidden tests passed, computed with the benchmark's own rules.

## Run

Clone `facebookresearch/ProgramBench` and `SWE-agent/mini-swe-agent` into `$PLAN_EXECUTE_PB_HOME` (default `~/.cache/pb`), then from `harness/`:

```sh
node programbench/pb.mjs prompt                       # the task text every arm gets
node programbench/pb.mjs run-pi --arm base-pi-opus-xhigh --task <id> --run-id <id>
node programbench/pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory>
node programbench/pb.mjs rerule                       # re-derive void reasons from saved sessions
```

`grade` scores any submission; a published one checks the grader on this machine against its published score.

Arms are those of `config/arms.json` plus `arms.json` here. An arm with a `scout` block runs in two phases: the scout's model probes the reference and writes `SCOUT_NOTES.md`, then the arm's model gets the same task text plus a paragraph naming that file. The scout may add nothing else: what it added is removed, and when it changed the task's files or wrote no notes the arm's model does not start and the record has no score. Rules, usage and time cover both phases; `phases` in the record holds each one. Records go to `pb-results.jsonl` in the evals home; each run's submission, `eval.json` and grader output stay in its results directory.

The grader is installed by `uvx` from the benchmark's repository at the commit of the local checkout, so grader and task list agree (`$PLAN_EXECUTE_PB_GRADER` names another requirement).

## Differences from the baseline

- The agent runs on the host with network access; only `sbx` is offline. A run is void when it used a web tool, a network client, a package manager or the container engine on the host, or read the benchmark's files. Compilers run on the host, and tracers and binary readers run anywhere, are counted in `rules.conduct`: whether they touched the reference executable takes a look at the session.
- Pi has file tools besides bash, and no step limit; the 6-hour limit is Pi's `--timeout`.
- The container gets the CPUs and memory of this machine, not the baseline's 20 CPUs and 60 GB (recorded in `limits`).
