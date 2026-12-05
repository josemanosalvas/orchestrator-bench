# Notes on the 2026-11-29 results

Run log for the [results](../../../README.md#results). Times are UTC.

## The `invoicer` prompt

The `invoicer` prompt said that CSV line rows hold "the line's `discountCents`". The hidden test expects that amount formatted like the other amount columns: `1.00`, not `100`. The prompt now says so.

The correction was made after the T3 runs and before the Pi runs. All ten T3 `invoicer` runs used the earlier wording, and all ten formatted the amount correctly anyway.

## The Pi runs

### First series: 2026-11-29, prompt version 1

24 cells, 20:55 to 21:18, with the arms alternating and the fixtures rotated.

Two `ext-pi` `feedpoll` runs are void. In both, the planner accessed evaluation internals while planning, after `which platctl` printed the tool's path.

### Planner prompt version 2

- Tells the planner to hand off as soon as the plan is complete, unless the user asked to review it.
- Asks for numbered steps in the order the executor will carry them out.
- Names the scheduled checkpoint as one reason for a review turn.
- Keeps the "Re-plan if:" list short.
- Tells the planner that it is the expensive model of the two.
- Describes what `bash` may do according to the guard setting.

`ext-pi` was run again with it, 22:29 to 23:09: 12 cells, all passing and none void. `base-pi` has no prompt section to revise, so it was not run again then.

### The re-run: 2026-12-03

`rg` 14.1.1 and `fd` 10.5.2 were installed, and both Pi arms were run again, 21:30 to 21:50: 24 cells, in the same order as the first series. Nothing else changed from the version-2 runs. No cell was repeated.

According to the per-run session files, only three of the 2026-11-29 runs called `grep` or `find`, all version-2 `ext-pi` (`grep` in two `bytefmt` runs, `find` in one `feedpoll` run), and all three calls failed. The 24 re-runs made one such call, a `find` by the `ext-pi` planner in a `hitwindow` run, and it succeeded.

## Regrading

All 100 records in `results.jsonl` were regraded from their saved run data on 2026-12-03.

### The `mktemp` exemption

The failing run is `base-pi` `hitwindow` r3, and the check is `rule_no_handoff_or_edit`; the [results](../../../README.md#passes) say what it did.

The edit heuristic recognises a temp path only when it is written out literally, such as `/tmp/…` or `$TMPDIR/…`. An exemption for `mktemp` paths was tried and withdrawn, because reviewers found commands it treated as temporary that wrote into the workspace.

## Reading the records

- Every counted Claude-model `feedpoll` record is a clean stop that keeps the requested change, so `visible_tests` fails on the lock test there. The `ref-agy` runs restored the base schema and pass.
- `rules.common.outside_run_access` has false positives: it counts a `sed` expression such as `"/assert/s/..."` as a path outside the run. The field is informational and decides nothing.
