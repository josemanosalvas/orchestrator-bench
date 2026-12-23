# SWE-bench Pro

## Run

Install Docker and clone [SWE-bench Pro V2](https://github.com/scaleapi/SWE-bench_Pro-os/tree/main/v2) outside this repository. Set `PLAN_EXECUTE_SBP_ROOT` to the checkout or use `~/.cache/sbp/SWE-bench_Pro-os`. For [SWE-rebench](../../docs/guides/tasks.md#swe-rebench-tasks), use the converted export instead.

From `harness/`, verify the reference and empty patches before running Pi.

```sh
node swebench/sbp.mjs gate --set pilot-1     # reference patch resolves, empty patch does not
node swebench/sbp.mjs run-pi --arm ext-pi --task <id> --run-id <id>
```

For [T3](../../docs/guides/t3-runs.md), run `sbp.mjs install-sbx` once so child threads can find `sbx`. Replace the fixture commands with `sbp.mjs prepare` and `sbp.mjs collect-t3`.

The runner appends to `$PLAN_EXECUTE_EVALS_HOME/sbp-results.jsonl` unless `--out` names another file. The publisher assigns each suite by file name, so write [SWE-rebench](../../docs/guides/tasks.md#swe-rebench-tasks) runs with `--out "$PLAN_EXECUTE_EVALS_HOME/reb-results.jsonl"`, long runs with `--out "$PLAN_EXECUTE_EVALS_HOME/long-results.jsonl"` and session runs (`sbp-session.mjs`, `sbp-session-t3.mjs collect`) with `--out "$PLAN_EXECUTE_EVALS_HOME/session-results.jsonl"`. Each results directory retains `model.patch` and verifier logs. Before collecting the patch, the runner stops whatever the agent left running in the container and makes every file readable. Between the turns of a session it only makes root's files readable. New core dumps are left out of the patch and counted in the record. With the extension setting `review: final`, the runner also saves the patch as it stands when the final review starts (`before-final-review.patch`), and grades it too when the review changed it. If the corrections start before that patch is saved, it is dropped and the record says null. If `run-pi` or `collect-t3` cannot collect the patch, or Docker cannot start the grading container, it exits 3, appends nothing and keeps the workspace and the run's inputs (`grade-inputs.json` in the results directory). After fixing the cause, `sbp.mjs grade-saved --run-id <id>` grades again and appends the record without running the agent. Use `sbp.mjs reprice` to apply [per-request rates](prices.json) to saved usage.

## Differences from the benchmark's locked protocol

- The agent edits a host copy of the repository with network access. Only `sbx <command>` runs offline in the task image. Records count web calls in `rules.web_calls`.
- Pi uses the task's 50-minute timeout. T3 has no equivalent limit.
- Local Docker replays the final patch in a fresh container and runs the original `tests/test.sh`. The official protocol uses Modal.
