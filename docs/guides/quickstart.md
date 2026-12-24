# Run a task offline

## What you need

Install Git and Node.js 22.13.0 or later. For Pi, use Node.js 22.19.0 or later. Neither example needs credentials.

```sh
git clone https://github.com/josemanosalvas/orchestrator-bench.git
cd orchestrator-bench
npm test
```

Tests that need the extension skip until you install it.

## Grade a sample solution

Keep run data outside the repository. The harness defaults to `~/.cache/workspaces`. This example uses a temporary directory.

```sh
export PLAN_EXECUTE_EVALS_HOME=$(mktemp -d)
node harness/scripts/simulate.mjs --fixture bytefmt --solution perfect --summary
```

The summary shows which checks passed. Try a failing solution from [bytefmt](../../tasks/fixtures/bytefmt/solutions/) by changing `--solution`.

The `PLAN_EXECUTE_` prefix dates from when this harness was the `evals/` folder of [pi-orchestrator-mode](https://github.com/josemanosalvas/pi-orchestrator-mode).

## Run Pi with scripted replies

Install the [version tested in CI](../../CONTRIBUTING.md#updating-the-pinned-extension-commit).

```sh
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout 37b14ef674ab4097395ce799070de183e6bf632c
npm ci --prefix ../pi-orchestrator-mode
export PI_ORCHESTRATOR_MODE_DIR=$PWD/../pi-orchestrator-mode
npm test
```

Run the same fixture with the plan-execute loop enabled.

```sh
node harness/scripts/run-pi-cell.mjs --arm ext-pi --fixture bytefmt --run-id smoke-1 \
  --faux harness/test/pi-faux/bytefmt-ext-pi.json --timeout 60 \
  --pi "$PI_ORCHESTRATOR_MODE_DIR/node_modules/.bin/pi"
```

Look for `smoke-1: PASS` and a new line in `$PLAN_EXECUTE_EVALS_HOME/results.jsonl`. To disable the loop, use `--arm base-pi` with `harness/test/pi-faux/bytefmt-base-pi.json`.

## Use real models

Real runs incur charges. Set up model credentials and put `rg` and `fd` on your path. For fixtures, remove `--faux` and its filename. For Docker tasks, follow the [SWE-bench](../../harness/swebench/README.md), [SWE-rebench](tasks.md#swe-rebench-tasks) or [ProgramBench](../../harness/programbench/README.md) instructions.

[Plan any submission](configurations.md) before starting runs.
