# Run ProgramBench tasks

Pi rebuilds a program from its executable and documentation. The runner uses mini-swe-agent's `programbench.yaml` prompt with the command loop replaced by instructions for `sbx`.

Pi edits a host copy of the workspace. Each `sbx <command>` runs as `agent` in an offline container with the workspace mounted, ptrace disabled and a 180-second timeout.

The runner packs `submission.tar.gz` inside the container. [ProgramBench](https://github.com/facebookresearch/ProgramBench) scores the fraction of hidden tests passed.

## Run

Clone `facebookresearch/ProgramBench` and `SWE-agent/mini-swe-agent` into `$PLAN_EXECUTE_PB_HOME` (default `~/.cache/pb`), then from `harness/`:

```sh
node programbench/pb.mjs prompt                       # the task text every arm gets
node programbench/pb.mjs run-pi --arm base-pi-opus-xhigh --task <id> --run-id <id>
node programbench/pb.mjs grade --task <id> --submission <submission.tar.gz> --dir <directory>
node programbench/pb.mjs rerule                       # re-derive void reasons from saved sessions
```

Use `grade` on a published submission to compare local and published scores. `uvx` installs the grader at the local ProgramBench commit. Set `PLAN_EXECUTE_PB_GRADER` to override the requirement.

## Scout runs

The runner combines `config/arms.json` with this directory's `arms.json`. If an arm defines a `scout`, that model probes the reference first. The next model receives the task and a pointer to `SCOUT_NOTES.md`.

The runner removes any other files the scout adds. If the scout changes task files or leaves no notes, the run ends without a score.

The record covers both phases and lists each under `phases`. Records go to `$PLAN_EXECUTE_EVALS_HOME/pb-results.jsonl`. Each results directory contains the submission, `eval.json` and grader output.

## Differences from the baseline

- Only `sbx` runs offline. Host use of web tools, network clients, package managers or the container engine voids the run. Reading benchmark files also voids it.
- `rules.conduct` counts host compiler calls and all tracer and binary reader calls. Inspect the session to check whether they touched the reference executable.
- Pi has file tools besides bash, and no step limit; the 6-hour limit is Pi's `--timeout`.
- The container gets the CPUs and memory of this machine, not the baseline's 20 CPUs and 60 GB (recorded in `limits`).
