# Quickstart

This page takes you from a clone to an offline run of one configuration. Each command below was run as written.

## What you need

| For | You need |
|---|---|
| The tests without the extension, rebuilding the leaderboard, `simulate.mjs` | Node 22.13.0 or later and git. The repository has no dependencies to install. |
| The three tests and the offline run that load the extension, and any run of Pi | Node 22.19.0 or later (Pi's requirement, in the extension's `package.json`), and a checkout of the extension under test, with its dependencies installed, named by `PI_ORCHESTRATOR_MODE_DIR`. |
| A run on real models | Credentials for the models in the configuration; `rg` and `fd` on the path (the runner refuses a real Pi cell without them); Docker for the task images. |
| SWE-bench Pro, SWE-rebench, long and session tasks | A checkout of the task source, named by `PLAN_EXECUTE_SBP_ROOT` (default `~/.cache/sbp/SWE-bench_Pro-os`). The long and session tasks are read from `tasks/long` and `tasks/session`, and the SWE-rebench tasks from a converted Harbor export ([tasks.md](tasks.md#swe-rebench-tasks)). See [harness/swebench/README.md](../../harness/swebench/README.md). |
| ProgramBench | Checkouts of ProgramBench and mini-swe-agent under `PLAN_EXECUTE_PB_HOME` (default `~/.cache/pb`), and `uvx` for the grader. See [harness/programbench/README.md](../../harness/programbench/README.md). |
| Claude Code and Antigravity configurations | T3 Code, driven by an agent as in [the T3 runs guide](t3-runs.md). |

Run state (run directories, results, archives) lives outside the repository, in `PLAN_EXECUTE_EVALS_HOME` (default `~/.cache/workspaces`). The harness refuses a directory inside the repository.

## 1. Clone and test

```sh
git clone https://github.com/josemanosalvas/orchestrator-bench.git
cd orchestrator-bench
npm test
```

Three tests are skipped without the extension, that is, when `PI_ORCHESTRATOR_MODE_DIR` is not set.

## 2. Add the extension

```sh
git clone https://github.com/josemanosalvas/pi-orchestrator-mode.git ../pi-orchestrator-mode
git -C ../pi-orchestrator-mode checkout e246eb328fb49e5b6a845633e5ff669b568549e6
npm ci --prefix ../pi-orchestrator-mode
export PI_ORCHESTRATOR_MODE_DIR=$PWD/../pi-orchestrator-mode
npm test
```

The second command checks out the commit of the extension that CI tests against, the one [CONTRIBUTING.md](../../CONTRIBUTING.md#updating-the-pinned-extension-commit) pins. The extension's `main` can be ahead of it. To try another commit, check that one out instead; the tests are known to pass at the pinned commit only.

Use Node 22.19.0 or later for this step. On an older Node, Pi does not start, and with the variable set the three tests fail instead of skipping.

The harness takes the extension's entry point and test provider from this checkout, and records the checkout's commit, whether it was clean, and the hashes of its prompt files in every run record.

## 3. Rebuild the leaderboard

```sh
npm run build:leaderboard
npm run check:leaderboard
```

The first command rewrites `experiments/`, `docs/leaderboard.md` and the results block of the root README from `records/`. The second writes nothing and fails if any of them is out of date.

The results page, `site/index.html`, is built from the same records. Rebuild it after the leaderboard, then open the file in a browser:

```sh
npm run build:site
npm run check:site
```

## 4. Grade a hand-made solution

Every fixture ships solutions, one that passes and some that fail on purpose. `simulate.mjs` sets up a run, applies a solution and grades it:

```sh
export PLAN_EXECUTE_EVALS_HOME=$(mktemp -d)
node harness/scripts/simulate.mjs --fixture bytefmt --solution perfect --summary
```

The output lists each check of the fixture and whether it passed. `ls tasks/fixtures/bytefmt/solutions` lists the solutions.

## 5. Run a configuration offline

The next command runs the `ext-pi` configuration (Pi with the plan-execute extension, loop on) on the `bytefmt` fixture. The models are replaced by a scripted stand-in (`--faux`), so no credentials are needed and nothing is billed. Everything else is as in a real run: a fresh run directory, Pi started by the harness, the transcript collected and graded, and one record appended to `$PLAN_EXECUTE_EVALS_HOME/results.jsonl`.

```sh
node harness/scripts/run-pi-cell.mjs --arm ext-pi --fixture bytefmt --run-id smoke-1 \
  --faux harness/test/pi-faux/bytefmt-ext-pi.json --timeout 60 \
  --pi "$PI_ORCHESTRATOR_MODE_DIR/node_modules/.bin/pi"
```

It ends with a line of the form `smoke-1: PASS; exit done; ...`. Use `--arm base-pi` and `harness/test/pi-faux/bytefmt-base-pi.json` for the same fixture with the loop off.

## 6. Run on real models

The step is the same command without `--faux`, for a fixture, or `harness/swebench/sbp.mjs run-pi` for a SWE-bench Pro style task, with an arm from [`harness/config/arms.json`](../../harness/config/arms.json) or the suite's arms file. It needs the things in the table above. It was not run for this page, because it spends money. [Configurations](configurations.md) says how a run becomes a leaderboard entry, and [harness/swebench/README.md](../../harness/swebench/README.md) and [harness/programbench/README.md](../../harness/programbench/README.md) give the commands for each task source.
