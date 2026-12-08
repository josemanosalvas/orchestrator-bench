# T3 runs (`base-cc`, `skill-t3`, `ref-agy`)

A T3 child can only be started by an agent calling `delegate_task`, so a
caller agent runs each cell: a few `harness/scripts/t3-cell.mjs` commands (by
absolute path; usage in the script's header) around one `delegate_task` call.

1. Start the caller as a new T3 thread in a fresh empty directory outside any
   git repository. The child runs in the caller's directory and sees what is
   there. T3 names scratch directories after the first words of the caller's
   first message, which the child also sees, so make that message neutral.
   Save no Claude Code memories in that thread: they are keyed by directory,
   so a Claude child would load them.
2. `t3-cell.mjs preflight` (with `--arm skill-t3` for the skill arm) must
   exit 0. Call `orchestrator_capabilities` once.
3. `t3-cell.mjs prepare --arm <arm> --fixture <id> --run-id <id>`, then one
   `delegate_task` call with the printed `delegate` arguments, exactly as
   printed and nothing added. Targets change in `harness/config/arms.json`, never in
   the call. Then end the turn: do not poll, sleep or wait on the child.
4. On each wake-up, call `task_status` once. `waiting_for_children` (normal
   in `skill-t3`, whose planner delegates and reviews later): end the turn
   again. `hasPendingQuestion`: do not answer; the question ends the cell.
   Otherwise the cell is finished.
5. `t3-cell.mjs collect --run-id <id> --thread <childThreadId>` grades,
   archives and records the cell (`--force` if, after an unanswered question, it reports a running run; for
   `skill-t3`, `--skill-version` with the arm's `skill_version`). Start the
   next cell only after that.
