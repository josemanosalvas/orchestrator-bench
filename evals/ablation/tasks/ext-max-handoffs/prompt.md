Add a hand-off limit to the plan-execute extension, so a planner and executor that keep bouncing a task between them cannot run forever on one prompt.

**Setting.** A new config key `maxHandoffs`: a non-negative integer, default `0`, which means unlimited. The environment variable `PI_PLAN_EXECUTE_MAX_HANDOFFS` sets it too and takes precedence over the config file. Validate both the way `reviewEveryToolCalls` and `PI_PLAN_EXECUTE_REVIEW_EVERY` are validated: a value that is not an integer of 0 or more (for example `-1`, `1.5`, the string `"2"` in the file, or `many` in the variable) is reported as a config error in the `errors` that `loadConfig` returns, and does not change the setting, so the file's value or the default stays. An empty variable is ignored.

**What counts.** The limit is per user prompt. Every executor run started by an `exit_plan_mode` hand-off counts as one hand-off. The count starts again at zero when the user sends a new prompt, that is, a message that starts a planning run. Text the user types while the executor is working (which reaches the planner as a review) does not restart it, and hand-backs to the planner (`request_plan_review`, scheduled reviews) do not count.

**At the limit.** When the planner calls `exit_plan_mode` after the current prompt's hand-offs are used up, the plan is not handed off. The call still ends the planner's run the way an accepted hand-off does, with no further model request in that run; the executor does not start, and the workflow ends. Its workflow-done marker, both the `plan-execute-done` session entry and the `workflow_done` telemetry record, has reason `"max_handoffs"` and phase `"plan"`. Show the user a warning. The loop stays on, in the plan phase, and the next prompt can hand off again. For example, with `maxHandoffs: 2` the first two hand-offs of a prompt run normally and the third ends the workflow.

**Status.** `/plan-execute status` reports the limit in effect as `max hand-offs <n>`, or `max hand-offs off` when it is 0.

Everything else should keep working as it does now.
