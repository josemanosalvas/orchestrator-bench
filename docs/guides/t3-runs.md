# Run a fixture through T3 Code

[T3 Code](https://github.com/pingdotgg/t3code) is an app that runs coding agents in threads. This page is written for the agent that drives a fixture run from one of its threads: "call" and "end the turn" are instructions to that agent. Runs made this way stay off the leaderboard.

Use a caller agent for `base-cc`, `skill-t3` or `ref-agy`. Invoke `harness/scripts/t3-cell.mjs` by absolute path.

## Prepare the thread

Start in an empty directory outside Git. The child sees the contents and the directory name, which T3 derives from the first message. Use neutral wording and save no Claude Code memories in that directory.

1. Run `t3-cell.mjs preflight`. Add `--arm skill-t3` for the skill. Continue only on exit code 0.
2. Call `orchestrator_capabilities` once.
3. Run `t3-cell.mjs prepare --arm <arm> --fixture <id> --run-id <id>`.
4. Call `delegate_task` once with the printed `delegate` arguments. End the turn without polling. Change targets in [arms.json](../../harness/config/arms.json).

## Collect the result

Call `task_status` once per wake-up. For `waiting_for_children`, end the turn again. For `hasPendingQuestion`, leave the question unanswered and finish the run.

Before starting another run, grade and archive the result with `t3-cell.mjs collect --run-id <id> --thread <childThreadId>`. For `skill-t3`, pass the arm's `skill_version` to `--skill-version`. Use `--force` only if the unanswered question left the child running.
