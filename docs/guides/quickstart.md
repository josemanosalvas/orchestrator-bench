# Quickstart

## What you need

Use Git and Node.js 22.13.0 or later. The core tests, leaderboard and fixture grader need no extra packages. To run Pi offline, use Node.js 22.19.0 or later.

## 1. Clone and test

```sh
git clone https://github.com/josemanosalvas/orchestrator-bench.git
cd orchestrator-bench
npm test
```

If `PI_ORCHESTRATOR_MODE_DIR` is unset, the test runner skips three extension tests. You can still run steps 3 and 4.

## 2. Add the extension

Use the [extension commit pinned in CI](../../CONTRIBUTING.md#updating-the-pinned-extension-commit). Once you set the variable, the three tests fail if the extension is missing or Pi cannot start.

```sh
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout e246eb328fb49e5b6a845633e5ff669b568549e6
npm ci --prefix ../pi-orchestrator-mode
export PI_ORCHESTRATOR_MODE_DIR=$PWD/../pi-orchestrator-mode
npm test
```

The harness loads the extension and test provider from this checkout. Each run records the commit, working tree status and prompt hashes.

## 3. Rebuild the leaderboard

```sh
npm run build:leaderboard
npm run check:leaderboard
```

The first command rewrites `experiments/`, `docs/leaderboard.md` and the results block of the root README from `records/`. The second writes nothing and fails if any of them is out of date.

## 4. Grade a hand-made solution

Each fixture includes a passing solution and deliberate failures. Store runs outside the repository. The harness rejects paths inside it and defaults to `~/.cache/workspaces`.

```sh
export PLAN_EXECUTE_EVALS_HOME=$(mktemp -d)
node harness/scripts/simulate.mjs --fixture bytefmt --solution perfect --summary
```

The output lists each check of the fixture and whether it passed. `ls tasks/fixtures/bytefmt/solutions` lists the solutions.

## 5. Run a configuration offline

Run Pi with the plan-execute loop on. `--faux` supplies scripted model replies, so the run costs nothing and needs no credentials. The harness grades the transcript and appends one record to `$PLAN_EXECUTE_EVALS_HOME/results.jsonl`.

```sh
node harness/scripts/run-pi-cell.mjs --arm ext-pi --fixture bytefmt --run-id smoke-1 \
  --faux harness/test/pi-faux/bytefmt-ext-pi.json --timeout 60 \
  --pi "$PI_ORCHESTRATOR_MODE_DIR/node_modules/.bin/pi"
```

It ends with a line of the form `smoke-1: PASS; exit done; ...`. Use `--arm base-pi` and `harness/test/pi-faux/bytefmt-base-pi.json` for the same fixture with the loop off.

## 6. Run on real models

Real runs incur charges. Configure model credentials and put `rg` and `fd` on your path. For a fixture, omit `--faux` and its filename. Choose an arm from [arms.json](../../harness/config/arms.json) or the suite's arms file.

For tasks with Docker images, install Docker and follow the relevant guide.

- [SWE-bench Pro](../../harness/swebench/README.md) uses `PLAN_EXECUTE_SBP_ROOT`, which defaults to `~/.cache/sbp/SWE-bench_Pro-os`. Long and session tasks live in `tasks/long` and `tasks/session`. [SWE-rebench](tasks.md#swe-rebench-tasks) uses a converted Harbor export.
- [ProgramBench](../../harness/programbench/README.md) needs `uvx` and checkouts of ProgramBench and mini-swe-agent under `PLAN_EXECUTE_PB_HOME`, which defaults to `~/.cache/pb`.

For Claude Code or Antigravity, follow the [T3 guide](t3-runs.md). To submit results, [plan the configuration](configurations.md) before the first run.
