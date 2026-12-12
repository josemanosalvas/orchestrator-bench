# Run SWE-bench Pro tasks

The runner copies the repository from a [SWE-bench Pro V2](https://github.com/scaleapi/SWE-bench_Pro-os/tree/main/v2) image to the host. Pi or Antigravity edits that copy. The agent runs `sbx <command>` in an offline container with the working directory mounted.

The grader applies the final diff to a fresh container and runs the original `tests/test.sh` (`patch_replay`).

## Run

Clone the benchmark outside this repository (`$PLAN_EXECUTE_SBP_ROOT`, default `~/.cache/sbp/SWE-bench_Pro-os`), then from `harness/`:

```sh
node swebench/sbp.mjs gate --set pilot-1     # reference patch resolves, empty patch does not
node swebench/sbp.mjs run-pi --arm ext-pi --task <id> --run-id <id>
```

For [SWE-rebench](../../docs/guides/tasks.md#swe-rebench-tasks), convert the Harbor export and point `PLAN_EXECUTE_SBP_ROOT` at the converted copy.

For [T3 runs](../../docs/guides/t3-runs.md), run `sbp.mjs install-sbx` once because children inherit T3's `PATH`. Use `sbp.mjs prepare` and `sbp.mjs collect-t3` in place of the fixture commands.

The runner combines `config/arms.json` with this directory's `arms.json`. It applies `prices.json` per request to account for long inputs. Use `sbp.mjs reprice` to recalculate costs from saved usage.

Records go to `$PLAN_EXECUTE_EVALS_HOME/sbp-results.jsonl`. Each run keeps `model.patch` and verifier logs in its results directory.

## Differences from the benchmark's locked protocol

- The agent runs on the host with network access. The protocol keeps the agent offline; here only `sbx` is offline. Web tool calls are counted in `rules.web_calls`.
- The 50-minute budget is Pi's `--timeout` (the task's `agent.timeout_sec`); T3 runs have none.
- Grading runs in local Docker, not Modal.
