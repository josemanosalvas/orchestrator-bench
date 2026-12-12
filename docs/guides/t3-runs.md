# T3 runs (`base-cc`, `skill-t3`, `ref-agy`)

A caller agent starts each fixture run with one `delegate_task` call. Use the absolute path to `harness/scripts/t3-cell.mjs` for the commands below.

1. Start a T3 thread in an empty directory outside any Git repository. Use a neutral first message. The child sees the directory contents and its name, which T3 derives from that message. Avoid Claude Code memories because children load them by directory.
2. Run `t3-cell.mjs preflight`. For the skill arm, add `--arm skill-t3`. Continue only on exit code 0. Call `orchestrator_capabilities` once.
3. Run `t3-cell.mjs prepare --arm <arm> --fixture <id> --run-id <id>`. Pass the printed `delegate` arguments unchanged to `delegate_task`. Set targets in `harness/config/arms.json`. End the turn without polling.
4. On each wake-up, call `task_status` once. If the status is `waiting_for_children`, end the turn again. If `hasPendingQuestion` is set, leave the question unanswered and end the run. Otherwise the run is complete.
5. Run `t3-cell.mjs collect --run-id <id> --thread <childThreadId>` to grade, archive and record the result before starting another run. For `skill-t3`, pass the arm's `skill_version` to `--skill-version`. Use `--force` if collection still reports a running child after an unanswered question.
