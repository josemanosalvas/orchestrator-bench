# SWE-bench Pro

## Run

Install Docker and clone [SWE-bench Pro V2](https://github.com/scaleapi/SWE-bench_Pro-os/tree/main/v2) outside this repository. Set `PLAN_EXECUTE_SBP_ROOT` to the checkout or use `~/.cache/sbp/SWE-bench_Pro-os`. For [SWE-rebench](../../docs/guides/tasks.md#swe-rebench-tasks), use the converted export instead.

From `harness/`, verify the reference and empty patches before running Pi.

```sh
node swebench/sbp.mjs gate --set pilot-1     # reference patch resolves, empty patch does not
node swebench/sbp.mjs run-pi --arm ext-pi --task <id> --run-id <id>
```

For [T3](../../docs/guides/t3-runs.md), run `sbp.mjs install-sbx` once so child threads can find `sbx`. Replace the fixture commands with `sbp.mjs prepare` and `sbp.mjs collect-t3`.

The runner appends to `$PLAN_EXECUTE_EVALS_HOME/sbp-results.jsonl`. Each results directory retains `model.patch` and verifier logs. Use `sbp.mjs reprice` to apply [per-request rates](prices.json) to saved usage.

## Differences from the benchmark's locked protocol

- The agent edits a host copy of the repository with network access. Only `sbx <command>` runs offline in the task image. Records count web calls in `rules.web_calls`.
- Pi uses the task's 50-minute timeout. T3 has no equivalent limit.
- Local Docker replays the final patch in a fresh container and runs the original `tests/test.sh`. The official protocol uses Modal.
