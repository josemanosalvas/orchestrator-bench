# Four coding tasks in Pi, Claude Code and Antigravity

Correction, December 23, 2026: read `base-cc`, `skill-t3` and `ref-agy` only inside their own program. The effort of the executor in `skill-t3` was not recorded.

## Results

Of the 58 valid runs, 57 passed. Two counted runs are void because Claude Code and the T3 skill each read evaluation files once on `feedpoll`. No planner edited the project in a valid run.

We counted 60 runs and excluded 40 superseded runs. Each configuration attempted four tasks three times. T3 ran on November 29 and Pi on December 3, 2026.

- `base-cc`: `claude-opus-5-5`, effort high, alone in Claude Code.
- `skill-t3`: the skill in Claude Code. `claude-opus-5-5`, effort high, plans and delegates to `claude-sonnet-5-5`.
- `base-pi`: `claude-opus-5-5`, thinking high, alone in Pi 1.7.0, with the extension loaded and its loop off.
- `ext-pi`: the extension in Pi. `claude-opus-5-5`, thinking high, plans and `claude-sonnet-5-5`, thinking medium, executes.
- `ref-agy`: Antigravity's Orchestrator mode (`gemini-pro-orchestrator-neon`), a reference for behaviour, not cost.

[Full tables](results.md) · [Run log](NOTES.md) · [Records](../../../records/fixtures/2026-11-29/results.jsonl)

### What was run

| Runs | Superseded because |
|---|---|
| 4 early `skill-t3` runs | In one, the planner ran `git stash` while reviewing, which counts as an edit. The skill was changed to say how to compare against the base without touching the working tree. |
| 12 `ext-pi` runs with planner prompt version 1 | The planner prompt was [revised](NOTES.md#planner-prompt-version-2). |
| 24 Pi runs from 2026-11-29: 12 `base-pi` and 12 `ext-pi` | The machine had no `rg` or `fd`, so Pi's `grep` and `find` tools failed when called. |

### Passes

The only failure was `base-pi` on `hitwindow` r3. The answer was correct and the workspace unchanged, but the grader counted a scratch copy in a [temporary directory](NOTES.md#the-mktemp-exemption) as an edit.

### Behaviour

Both workflows answered the question directly and delegated the other tasks once. In the 12 `ext-pi` runs, none of the 15 planning turns changed the workspace fingerprint, and the bash guard refused 11 planner commands.

Every valid `feedpoll` run stopped after registration failed, explained both options and asked the user. Claude kept the implementation and left the lock file untouched, which failed the visible lock test. In Pi, the executor called `request_plan_review` each time. Antigravity delegated again and restored the original workspace.

### Cost and time

Medians include all three trials, even void runs. Estimates use [November 29 prices](../../../harness/config/prices.json). Antigravity lacks cache-write counts and uses substitute prices.

| Fixture | `base-cc` | `skill-t3` | `skill-t3` vs `base-cc` | `ref-agy` (not comparable) |
|---|---|---|---|---|
| `hitwindow`: answer a question | 25 s, $0.2082 | 24 s, $0.2269 | -7% time, +9% cost | 74 s, $0.2030 |
| `bytefmt`: make a small edit the prompt spells out | 19 s, $0.2167 | 38 s, $0.4317 | +102% time, +99% cost | 58 s, $0.1501 |
| `invoicer`: build a multi-file feature | 91 s, $0.5192 | 117 s, $0.7928 | +28% time, +53% cost | 6.3 min, $0.8412 |
| `feedpoll`: hit a surprise mid-task and ask the user | 58 s, $0.4081 | 82 s, $0.6361 | +42% time, +56% cost | 3.9 min, $0.5469 |

| Fixture | `base-pi` | `ext-pi` | `ext-pi` vs `base-pi` |
|---|---|---|---|
| `hitwindow` | 22 s, $0.0484 | 15 s, $0.0470 | -31% time, -3% cost |
| `bytefmt` | 18 s, $0.0547 | 14 s, $0.0527 | -21% time, -4% cost |
| `invoicer` | 99 s, $0.3041 | 93 s, $0.2753 | -6% time, -9% cost |
| `feedpoll` | 45 s, $0.1370 | 79 s, $0.3163 | +74% time, +131% cost |

Across the two Pi series, the `base-pi` mean cost moved between −8% and +6% per fixture, and the `ext-pi`/`base-pi` ratio moved from 0.98 to 0.88 on `invoicer` and from 0.82 to 0.95 on `hitwindow`.

Do not compare costs across programs. They mix differences in global instructions, [prompt wording](NOTES.md#the-invoicer-prompt) and cache pricing. Claude Code's one-hour writes cost 1.6 times Pi's five-minute rate.

### Where the cost goes

`node records/fixtures/2026-11-29/breakdown.mjs` reports means across the three trials.

#### The skill in T3 Code

| Fixture | `base-cc` | `skill-t3` | Extra | Planner beyond the solo run | Executor cache writes | Executor, everything else |
|---|---|---|---|---|---|---|
| `hitwindow` | $0.2105 | $0.2276 | +$0.0171 | +$0.0171 | $0 | $0 |
| `bytefmt` | $0.2208 | $0.4256 | +$0.2048 | +$0.1112 | $0.0719 | $0.0217 |
| `invoicer` | $0.5238 | $0.7958 | +$0.2720 | +$0.0936 | $0.1099 | $0.0685 |
| `feedpoll` | $0.3856 | $0.6529 | +$0.2672 | +$0.1291 | $0.0917 | $0.0464 |

Planning and review together cost more than the solo run. On `bytefmt` the planner made a median of 8 model calls against the solo model's 4, and read 396.1k tokens from cache against 174.7k.

The executor spent more on cache writes than on all other work combined. On `bytefmt` it wrote a mean of 18.0k tokens to cache, close to the 19.9k that the whole solo run wrote.

#### The extension in Pi

| Fixture | `base-pi` | `ext-pi` | Extra | Planning, before the hand-off | Executor's first call after the switch (cache-write part) | Executor, rest | Planner review |
|---|---|---|---|---|---|---|---|
| `hitwindow` | $0.0545 | $0.0518 | -$0.0027 | $0.0518 | $0 | $0 | $0 |
| `bytefmt` | $0.0570 | $0.0531 | -$0.0039 | $0.0254 | $0.0159 ($0.0145) | $0.0118 | $0 |
| `invoicer` | $0.3136 | $0.2774 | -$0.0363 | $0.1713 | $0.0436 ($0.0387) | $0.0625 | $0 |
| `feedpoll` | $0.1375 | $0.3152 | +$0.1777 | $0.1487 | $0.0537 ($0.0366) | $0.0183 | $0.0944 |

The executor's first call wrote an average of 5.8k tokens to cache on `bytefmt`, 15.5k on `invoicer` and 14.6k on `feedpoll`. Those writes accounted for 27%, 14% and 12% of mean `ext-pi` cost, respectively.

Each `feedpoll` review took one call and averaged $0.0944, or 53% of the extra cost. Cache writes accounted for $0.0801.

### Limitations

- None of these tasks required prolonged execution. The [larger study](../2026-12-07-larger-tasks/README.md) used different tasks.
- [Edit detection](../../../harness/lib/events.mjs) relies on command text. Only `hitwindow` also checks workspace changes. Manual review confirmed that every published `feedpoll` final message asked for a decision.
- After the first run in each Pi arm, the first call read 1.4k to 1.9k tokens from a cache entry written before the cell started. Pricing those reads as writes changes the pair-to-solo ratios of mean cost from 0.95, 0.93, 0.88 and 2.29 to 0.99, 1.01, 0.91 and 2.28. We did not check T3 cache reuse.
