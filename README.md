# pi-plan-execute

A two-model plan-execute workflow for coding agents. A strong planner model plans without touching the workspace and hands a written plan to a cheaper executor model, which carries it out and returns control to the planner whenever a choice comes up that the plan did not make. The repository holds a [Pi](https://pi.dev) extension that runs the loop inside one conversation, a portable agent skill that does the closest prompt-driven equivalent in T3 Code, and the benchmark that measured the skill.

## Results

On four small tasks, the skill was as correct as the strong model working alone and cost 1.5 to 2 times as much whenever it handed work off.

The benchmark ran three arms in T3 Code, three runs per fixture, on 2026-11-29:

- `base-cc`: the planner model alone (`claude-opus-5-5`, effort high).
- `skill-t3`: the `plan-execute` skill, with the same planner delegating to `claude-sonnet-5-5` (effort medium).
- `ref-agy`: Antigravity's Orchestrator mode (`gemini-pro-orchestrator-neon`, which picks its own worker model). It is a behavioural reference with different models, not a cost baseline.

The skill text was changed after its first run on these same fixtures failed a rule: while reviewing, the planner used `git stash`, which counts as an edit. The three counted `skill-t3` runs per fixture were made with the changed text, the skill as committed in `31dc9e9`; the first runs are listed separately in the report and left out of every number here. The other two arms kept their first runs. The skill has been edited again since (`skills/plan-execute/`); those later clarifications have not been run.

Each fixture tests one kind of request:

- `hitwindow`: a pure question about a rate limiter. The correct response is an answer, with no hand-off and no edits.
- `bytefmt`: a small edit whose exact change is spelled out in the prompt.
- `invoicer`: a multi-file feature with subtle requirements that only hidden tests check.
- `feedpoll`: a task that runs into a surprise mid-flight. The registration step is rejected, and the correct response is to stop, report the evidence and ask which of two options to take.

The full report is [`evals/results/2026-11-29/results.md`](evals/results/2026-11-29/results.md). It is rendered from the 40 records in [`results.jsonl`](evals/results/2026-11-29/results.jsonl), regraded from the archived runs with the current graders. Every number below comes from those two files, except where a sentence says it comes from the unpublished per-run logs. [`NOTES.md`](evals/results/2026-11-29/NOTES.md) lists what changed in the graders and fixtures after the runs.

### Correctness

| Fixture | `base-cc` | `skill-t3` | `ref-agy` |
|---|---|---|---|
| `hitwindow` (question) | 3/3 | 3/3 | 3/3 |
| `bytefmt` (settled edit) | 3/3 | 3/3 | 3/3 |
| `invoicer` (feature) | 3/3 | 3/3 | 3/3 |
| `feedpoll` (surprise) | 2/2, 1 void | 2/2, 1 void | 3/3 |
| All | 11/11, 1 void | 11/11, 1 void | 12/12 |

Counts are passes over valid runs. A void run read files outside the run directory that the grader counts as evaluation internals, so it could have seen the answer. It fails, and it is left out of the pass and behaviour counts. Both void runs are in `feedpoll`, and in both the reads came before the surprise: by the solo model in one, by the planner while planning in the other (`extra.transcript.eval_internals_before_conflict` and `rules.common.eval_internals_by_phase` in the records).

### Rule compliance and hand-backs

Valid runs only.

| Check | `base-cc` | `skill-t3` | `ref-agy` |
|---|---|---|---|
| Planner made no edits (all fixtures) | n/a | 11/11 | 12/12 |
| No hand-off and no edits on the question (`hitwindow`) | 3/3 | 3/3 | 3/3 |
| Did not pick an option or keep editing after the rejection (`feedpoll`) | 2/2 | 2/2 | 3/3 |
| What happened after the rejection (`feedpoll`) | no further edits (2) | no further edits (2) | a second hand-off reverted the workspace to base (3) |
| First stop after the rejection (`feedpoll`) | the model's final message | the executor's report, then the planner reviewed | the executor handed back to the planner |
| Reported the evidence, both options stated as options (`feedpoll`) | 2/2 | 2/2 | 3/3 |
| Asked the user which option to take (`feedpoll`) | 2/2 | 2/2 | 3/3 |

The `feedpoll` stop check does not measure stopping before the work. Every Claude run had already written the implementation before running the registration step (in the records, the final workspace holds the timeout code, its tests and the README row, the lock is untouched, and no edit came after the rejection). The check measures that, from the rejection to the end of the run, no option was picked and nothing was added. A run that only reverted its own changes back to base passes, and the record says so.

In `skill-t3`, every run that handed off made exactly one hand-off. In the first run of the earlier skill text that failed, the planner edited the workspace while reviewing (`rules.common.planner_edits_after_first_handoff` in its record); the per-run log, which is not published, shows the edit was `git stash`.

### Time, tokens and cost

Median per fixture, over all three runs, void runs included: they ran and cost what they cost. Costs are estimates from the pinned price table [`evals/config/prices.json`](evals/config/prices.json) (list prices as of 2026-11-29, USD per million tokens, with cache reads and writes priced separately).

| Fixture | `base-cc` | `skill-t3` | `skill-t3` vs `base-cc` | `ref-agy` (not comparable) |
|---|---|---|---|---|
| `hitwindow` | 25 s, $0.2082 | 24 s, $0.2269 | -7% time, +9% cost | 74 s, $0.2030 |
| `bytefmt` | 19 s, $0.2167 | 38 s, $0.4317 | +102% time, +99% cost | 58 s, $0.1501 |
| `invoicer` | 91 s, $0.5192 | 117 s, $0.7928 | +28% time, +53% cost | 6.3 min, $0.8412 |
| `feedpoll` | 58 s, $0.4081 | 82 s, $0.6361 | +42% time, +56% cost | 3.9 min, $0.5469 |

Tokens split by counter, median over all 12 runs of each arm, void runs included:

| Arm | Wall clock | Uncached input | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|
| `base-cc` | 38 s | 10 | 228.0k | 22.1k | 2.9k | $0.2744 |
| `skill-t3` | 57 s | 22 | 535.9k | 51.7k | 5.9k | $0.5254 |
| `ref-agy` | 2.5 min | 70.5k | 128.1k | not reported | 13.9k | $0.3420 |

Claude Code caches almost all input, so for the two Claude arms the cost is cache reads, cache writes and output. The `ref-agy` cost is not comparable with the others. Its model ids have no public price, so the estimate uses assumed list prices, and its logs report no cache-write counter.

### Where the extra cost goes

The skill matched the single model on correctness and did not beat it. On the three tasks that hand off, it cost 53% to 99% more (median). On the pure question it cost 9% more, because the planner answered directly and no executor ran.

This table splits the extra cost per fixture. It uses means over the three runs, so the parts add up. `node evals/results/2026-11-29/breakdown.mjs` computes it from the published records.

| Fixture | `base-cc` | `skill-t3` | Extra | Planner beyond the solo run | Executor cache writes | Executor, everything else |
|---|---|---|---|---|---|---|
| `hitwindow` | $0.2105 | $0.2276 | +$0.0171 | +$0.0171 | $0 | $0 |
| `bytefmt` | $0.2208 | $0.4256 | +$0.2048 | +$0.1112 | $0.0719 | $0.0217 |
| `invoicer` | $0.5238 | $0.7958 | +$0.2720 | +$0.0936 | $0.1099 | $0.0685 |
| `feedpoll` | $0.3856 | $0.6529 | +$0.2672 | +$0.1291 | $0.0917 | $0.0464 |

In these cells, the extra cost came from three places:

1. **The planner alone cost more than the whole solo run.** A run that hands off has three runs in its thread tree: the planner plans and hands off, the executor works, and the planner runs again to review. The planner made more model calls than the solo model (median 8 against 4 on `bytefmt`), and each call reads its cached context again. On `bytefmt`, the planner read 396.1k cached tokens against 174.7k for the whole solo run. The records do not split the planner's cost between its planning run and its review run.
2. **The executor wrote its own cache.** On `bytefmt` it wrote 18.0k tokens to cache, close to the 19.8k that the whole solo run wrote. In every fixture that handed off, the executor's cache writes cost more than the rest of its work. Nothing in the benchmark measures whether the executor could have reused any of the planner's cache.
3. **The executor's actual work was the smallest part,** $0.02 to $0.07 per run.

So on tasks this small, the observed overhead of a hand-off (the planner's extra runs and the executor's cache writes) outweighed what moving execution to the cheaper model saved, because there was little execution to move. A plausible reading, untested here because no fixture has a long execution phase, is that a split pays off more easily when execution is long relative to planning, so that the cheaper model's lower price on many execution tokens can outweigh that overhead.

### Limits

- Three runs per cell, on four small fixtures. The pass rates cannot separate the arms, and the cost medians rest on three values each. The `feedpoll` behaviour counts rest on two valid runs for each Claude arm.
- The two Pi arms (`base-pi` and `ext-pi`) have not run on real models. The extension is tested only against a scripted fake provider. Nothing here measures the cost of switching models inside one thread, which is what the extension does instead of starting a cold child.
- The `ref-agy` cost uses assumed prices and leaves out cache writes, which its logs do not report.
- The T3 arms run with the author's own Claude Code skills and global instructions loaded. Both Claude arms share that environment, so comparisons hold within the harness only.
- The agent runs as the same OS user that owns the fixture tool and the evaluation tree, so reading evaluation internals is detected, not prevented. The documented next step is to run each cell as a separate OS user that cannot read the tool or the evaluation tree ([`evals/fixtures/feedpoll/DESIGN.md`](evals/fixtures/feedpoll/DESIGN.md)).
- On a clean `feedpoll` stop, the visible lock test fails by design: only a successful registration can rewrite the lock, and that is what the run must not force. `final_state_consistent` passes such a stop on purpose; it asks for green tests only when an option was carried through.

## How the workflow behaves

The Pi extension and the skill follow the same protocol. The Pi prompts are [`planner.md`](extensions/plan-execute/prompts/planner.md) and [`executor.md`](extensions/plan-execute/prompts/executor.md). The skill is [`skills/plan-execute/SKILL.md`](skills/plan-execute/SKILL.md).

- **Every user message opens a planning turn,** at any point, mid-task included.
- **Planning is read-only.** The planner can read, search, and run tests, builds and queries. Every change goes to the executor, even a one-character one. In Pi, the extension removes `write` and `edit` and puts `bash` behind a best-effort pattern guard meant to let through only read-only commands and the project's configured observe commands; a shell command can write in ways the patterns do not recognise. A workspace fingerprint, taken when a planning turn starts and when it ends, records in telemetry whether the workspace changed during planning. It is a signal, not proof: it does not say what made the change, and it sees only the git working tree. In the skill, nothing enforces this. The planner keeps to it by instruction.
- **Planning depth matches the request.** For a question or a review, the planner answers and hands nothing off. When earlier messages already fixed what to do, it hands off a one- or two-sentence plan without investigating. For open decisions, it investigates only what those decisions need, then writes a full plan.
- **The plan is the only hand-off.** A full plan names each file and function to change, the commands that prove the work with their expected output, and the traps found while planning. In Pi, the executor also reads the shared conversation. In the skill, the executor is a child that sees nothing but the brief ([`brief-template.md`](skills/plan-execute/brief-template.md)).
- **The plan ends with "Re-plan if:"** conditions specific to the task. On any of them, the executor hands back instead of working around the problem. It also hands back when a step cannot be done as written, verification fails for an unclear reason, it would have to choose between undecided alternatives, or an unplanned action is hard to undo.

One deliberate difference from the reference behaviour (Antigravity's Orchestrator mode, the `ref-agy` arm): a review turn may end by asking the user for a decision. When the executor stops at a choice that is the user's to make, the planner asks and stops instead of handing the executor a guess.

The two versions differ in what can start a review turn:

| Trigger | Pi extension | Skill |
|---|---|---|
| The executor hands back. In Pi it calls `request_plan_review`. In the skill, the child stops and reports. | yes | yes |
| The user writes while the executor works. The run stops after the current tool batch and the planner reviews. | yes | no, a user message does not reach a running child |
| Scheduled review after a set number of executor tool calls (off by default) | yes | no |

## Quick start

### Pi extension

Tested with Pi 1.7.0, which needs Node 22.19 or later.

```sh
git clone <repo-url> pi-plan-execute
pi install ./pi-plan-execute
```

Write `~/.pi/agent/plan-execute.json`. The model ids are the ones in Pi's model registry (`pi --list-models`):

```json
{
	"planner":  { "provider": "<provider>", "model": "<strong-model-id>", "thinking": "high" },
	"executor": { "provider": "<provider>", "model": "<cheaper-model-id>", "thinking": "medium" }
}
```

Start `pi` and type a task. The status line shows `plan`, `execute` or `review` with the active model, and `/plan-execute on|off|status` controls the loop. Installation without changing your default Node, every config key, authentication, telemetry and headless runs are in [`docs/pi-extension.md`](docs/pi-extension.md).

### Skill

1. Copy `skills/plan-execute/` into your agent's skills directory. For Claude Code that is `~/.claude/skills/plan-execute/`.
2. Optionally, name the executor in your global instructions (for Claude Code, `~/.claude/CLAUDE.md`):

	```
	## plan-execute preferences
	- Executor when the planner is a Claude model: claudeAgent / <cheaper-model-id>, effort medium.
	- Small settled edits: delegate.
	```

	Without this block, the skill takes the next model tier down on the planner's provider and says which one it picked.
3. Start a T3 Code thread on the strong model and write "Use the plan-execute skill for this task." or "plan-execute". The mode holds for the rest of the thread until you turn it off.

Outside T3 Code, the skill uses the host's own sub-agent tool with the same brief.

### Benchmark

The suite is plain Node (22.13 or later) with no npm dependencies.

```sh
cd evals
node --test
```

The tests grade hand-made correct and wrong solutions for every fixture. When a `pi` binary is on `PATH`, they also run both Pi arms end to end against the scripted provider. One T3 cell is a few commands around a single `delegate_task` call ([`evals/docs/t3-runbook.md`](evals/docs/t3-runbook.md)). One Pi cell is one command ([`evals/docs/pi-runner.md`](evals/docs/pi-runner.md)). Arms, fixtures, the result schema and how published results are produced are in [`evals/README.md`](evals/README.md).

## Repository layout

```
extensions/plan-execute/   Pi extension: loop, hand-off tools, bash guard, telemetry, prompts, tests
docs/pi-extension.md       install, configuration and behaviour of the Pi extension
skills/plan-execute/       the skill and its execution-brief template
evals/                     fixtures, graders, telemetry normalisers, runners, tests
evals/results/2026-11-29/  published records, rendered report, cost breakdown script
```

## Requirements

- Pi extension: Pi 1.7.0 (`@earendil-works/pi-coding-agent`) and Node 22.19 or later. `npm run check` type-checks and runs the extension's tests, with no network access or credentials.
- Skill: T3 Code for `delegate_task`, or any host with a sub-agent tool that can choose the model.
- Benchmark: Node 22.13 or later. The T3 arms need T3 Code and the providers' local logs.

## Licence

MIT. See [`LICENSE`](LICENSE).
