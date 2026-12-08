# SWE-bench Pro cells

Runs the benchmark's arms on [SWE-bench Pro V2](https://github.com/scaleapi/SWE-bench_Pro-os/tree/main/v2) tasks and grades the result with the task's own verifier.

1. The repository is copied out of the task image into a run directory, so Pi, and Antigravity through T3, edit it on the host like a fixture.
2. The agent runs code with `sbx <command>`, in a container of the same image with the run directory mounted and no network.
3. The patch is the difference between the tree at setup and the tree at the end.
4. The patch is applied to a fresh container of the task image and `tests/test.sh` runs unchanged, as in the benchmark's `patch_replay`.

## Run

Clone the benchmark outside this repository (`$PLAN_EXECUTE_SBP_ROOT`, default `~/.cache/sbp/SWE-bench_Pro-os`), then from `harness/`:

```sh
node swebench/sbp.mjs gate --set pilot-1     # reference patch resolves, empty patch does not
node swebench/sbp.mjs run-pi --arm ext-pi --task <id> --run-id <id>
```

SWE-rebench tasks are converted from a Harbor export first; [docs/guides/tasks.md](../../docs/guides/tasks.md#swe-rebench-tasks) gives the commands, and `PLAN_EXECUTE_SBP_ROOT` then names the converted copy.

T3 arms follow [the T3 runs guide](../../docs/guides/t3-runs.md), with `sbp.mjs prepare` and `sbp.mjs collect-t3` in place of `t3-cell.mjs prepare` and `collect`. Run `sbp.mjs install-sbx` once first: a T3 child gets T3's `PATH`, not the run's.

Arms are those of `config/arms.json` plus the planner/executor pairs in `arms.json` here. Costs use `prices.json` here, request by request, so long-input prices apply; `sbp.mjs reprice` recomputes them from each run's saved usage.

Records go to `sbp-results.jsonl` in the evals home; each run's `model.patch` and verifier logs stay in its results directory.

## Differences from the benchmark's locked protocol

- The agent runs on the host with network access. The protocol keeps the agent offline; here only `sbx` is offline. Web tool calls are counted in `rules.web_calls`.
- The 50-minute budget is Pi's `--timeout` (the task's `agent.timeout_sec`); T3 runs have none.
- Grading runs in local Docker, not Modal.
