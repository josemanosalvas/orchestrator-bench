# Fixture run log

All times are UTC. We regraded the 100 saved runs on December 3, 2026. See [results](README.md#results).

## The `invoicer` prompt

All ten T3 runs formatted 100 cents as `1.00`. We made that CSV requirement explicit before the Pi runs.

## The Pi runs

| Date and time | Runs | Outcome |
|---|---:|---|
| Nov 29, 20:55–21:18 | 24 | Alternating arms and rotating fixtures. Two `ext-pi` planners read evaluation files after `which platctl` revealed the path. Both runs were void. |
| Nov 29, 22:29–23:09 | 12 | All `ext-pi` runs passed with planner prompt v2. |
| Dec 3, 21:30–21:50 | 24 | Both arms repeated the original order with `rg` 14.1.1 and `fd` 10.5.2. No retries. |

### Planner prompt version 2

The revised prompt requests numbered steps and immediate delegation unless the user asks for review. It identifies the planner as the more expensive model, explains the bash guard, shortens replanning criteria and names scheduled checkpoints as a reason to review.

Three November calls failed without search tools, two `grep` calls on `bytefmt` and one `find` on `feedpoll`. The only December call, `find` on `hitwindow`, succeeded.

## The `mktemp` exemption

The grader recognises literal temporary paths such as `/tmp/` and `$TMPDIR/`. A proposed `mktemp` exemption also allowed workspace writes. We withdrew it, so [hitwindow r3](README.md#passes) still fails.

## Reading the records

Claude left the requested change in place after the `feedpoll` rejection, so the visible lock test failed. Antigravity restored the original schema. The informational `rules.common.outside_run_access` counter can mistake a `sed` expression for a path.
