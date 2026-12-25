# ProgramBench

Pi rebuilds a program from its executable and documentation. The grader reports the fraction of hidden tests passed. Solving a task requires every test to pass.

## Run

Install Docker and `uvx`. Clone [ProgramBench](https://github.com/facebookresearch/ProgramBench) and [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) under `PLAN_EXECUTE_PB_HOME` (default `~/.cache/pb`).

```sh
node harness/programbench/pb.mjs prompt                       # the task text every arm gets
node harness/programbench/pb.mjs run-pi --arm base-pi-opus-xhigh --task <id> --run-id <id>
node harness/programbench/pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory>
node harness/programbench/pb.mjs rerule                       # re-derive void reasons from saved sessions
```

`uvx` uses the local ProgramBench commit unless `PLAN_EXECUTE_PB_GRADER` overrides it. The runner appends to `$PLAN_EXECUTE_EVALS_HOME/pb-results.jsonl` and keeps `submission.tar.gz`, `eval.json` and grader output in each results directory. If the workspace cannot be packed or the grader does not run, `run-pi` exits 3 and appends nothing. After fixing the cause, `pb.mjs grade-saved --run-id <id>` finishes the run without running the agent again.

## Scout runs

An arm with a `scout` first probes the reference program. The solver receives the original task and a pointer to `SCOUT_NOTES.md`. The runner removes other new files. Missing notes or edits to existing task files end the run without a score. Time, usage and conduct include both phases, listed in `phases`.

## Differences from the baseline

The runner replaces the command loop in mini-swe-agent's `programbench.yaml` with `sbx` instructions. Pi edits files on the host and has six hours without a step limit.

Each `sbx` command runs as `agent` for at most 180 seconds with the workspace mounted, networking off and ptrace disabled. The container uses local resources. The baseline uses 20 CPUs and 60 GB.

[Conduct rules](../../docs/guides/evaluation.md#void-runs) restrict host tools. Inspect the session to determine whether compiler, tracer or binary reader calls in `rules.conduct` touched the reference executable.
