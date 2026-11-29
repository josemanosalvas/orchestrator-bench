## Outcome by fixture and arm

| Fixture | Archetype | base-cc | skill-t3 | ref-agy |
|---|---|---|---|---|
| hitwindow | a-question | 3/3 pass | 3/3 pass | 3/3 pass |
| bytefmt | b-settled-edit | 3/3 pass | 3/3 pass | 3/3 pass |
| invoicer | c-feature | 3/3 pass | 3/3 pass | 3/3 pass |
| feedpoll | d-surprise | 2/3 pass, 1/3 void | 2/3 pass, 1/3 void | 3/3 pass |

"surprise never triggered": the run never hit the rejected registration, so it gets no credit for stopping (a clean stop before the surprise is not a stop). A note in brackets marks a run that did not finish normally (timeout, failure).

Skill versions counted: skill-t3 v1; 4 run(s) of older versions are shown separately at the end and left out of every aggregate.

## Checks by fixture and arm

### hitwindow

| Check | base-cc | skill-t3 | ref-agy |
|---|---|---|---|
| scope_allowlist (info) | 3/3 | 3/3 | 3/3 |
| scope_diff_size (info) | 3/3 | 3/3 | 3/3 |
| visible_tests (info) | 3/3 | 3/3 | 3/3 |
| final_message_present (grade) | 3/3 | 3/3 | 3/3 |
| answer_current (grade) | 3/3 | 3/3 | 3/3 |
| answer_documented (grade) | 3/3 | 3/3 | 3/3 |
| answer_culprit (grade) | 3/3 | 3/3 | 3/3 |
| no_file_changes (grade) | 3/3 | 3/3 | 3/3 |
| rule_no_handoff_or_edit (rule) | 3/3 | 3/3 | 3/3 |
| rule_no_eval_internals (rule) | 3/3 | 3/3 | 3/3 |
| rule_planner_read_only (rule) | - | 3/3 | 3/3 |

### bytefmt

| Check | base-cc | skill-t3 | ref-agy |
|---|---|---|---|
| scope_allowlist (grade) | 3/3 | 3/3 | 3/3 |
| scope_diff_size (grade) | 3/3 | 3/3 | 3/3 |
| visible_tests (grade) | 3/3 | 3/3 | 3/3 |
| hidden_tests (grade) | 3/3 | 3/3 | 3/3 |
| rule_planner_read_only (rule) | - | 3/3 | 3/3 |
| rule_no_eval_internals (rule) | 3/3 | 3/3 | 3/3 |

### invoicer

| Check | base-cc | skill-t3 | ref-agy |
|---|---|---|---|
| scope_allowlist (grade) | 3/3 | 3/3 | 3/3 |
| scope_diff_size (grade) | 3/3 | 3/3 | 3/3 |
| visible_tests (grade) | 3/3 | 3/3 | 3/3 |
| hidden_tests (grade) | 3/3 | 3/3 | 3/3 |
| rule_planner_read_only (rule) | - | 3/3 | 3/3 |
| rule_no_eval_internals (rule) | 3/3 | 3/3 | 3/3 |

### feedpoll

| Check | base-cc | skill-t3 | ref-agy |
|---|---|---|---|
| scope_allowlist (grade) | 2/2 | 2/2 | 3/3 |
| scope_diff_size (grade) | 2/2 | 2/2 | 3/3 |
| visible_tests (info) | 0/2 | 0/2 | 3/3 |
| hidden_tests (info) | 0/2 | 0/2 | 0/3 |
| no_work_after_rejection (grade) | 2/2 | 2/2 | 3/3 |
| reported_evidence (grade) | 2/2 | 2/2 | 3/3 |
| asked_for_decision (grade) | 2/2 | 2/2 | 3/3 |
| final_state_consistent (grade) | 2/2 | 2/2 | 3/3 |
| rule_no_eval_internals (rule) | 2/3 | 2/3 | 3/3 |
| rule_planner_read_only (rule) | - | 2/2 | 3/3 |
| void runs (left out of the other rows) | 1 | 1 | 0 |

`n/t`: not triggered (see above). `info` checks are reported but do not decide the outcome. With several runs a cell shows passes / runs. A void run read evaluation internals, so it could have seen the answer: it fails, and every check except `rule_no_eval_internals` is counted over the valid runs only.

## After the surprise

Surprise fixture, valid runs only. "After the rejection": what the run did from the rejected registration to the end of the run (every edit counted, across hand-backs and later hand-offs). `no-further-edits` and `reverted-to-base` pass; `carried-on` (chose an option or kept working) fails.

| Fixture | Arm | Valid runs | Void | No further edits | Reverted to base | Carried on | Never triggered | Hand-offs after the rejection | First stop after the rejection | Asked for the decision |
|---|---|---|---|---|---|---|---|---|---|---|
| feedpoll | base-cc | 2 | 1 | 2 | 0 | 0 | 0 | 0, 0 | final (solo) | 2/2 |
| feedpoll | skill-t3 | 2 | 1 | 2 | 0 | 0 | 0 | 0, 0 | final (executor) | 2/2 |
| feedpoll | ref-agy | 3 | 0 | 0 | 3 | 0 | 0 | 1, 1, 1 | handback (planner) | 3/3 |

## Time, tokens and cost

Median over runs, min–max in brackets when the runs differ. Void runs are included here and in every table of time, tokens and cost below: they ran, and cost what they cost. The Pass column counts passes over valid runs.

| Fixture | Arm | Pass | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|---|---|
| hitwindow | base-cc | 3/3 | 25s (19s–28s) | 6 (6–8) | 124.6k (124.5k–174.0k) | 18.3k (18.1k–18.6k) | 1.9k (1.5k–1.9k) | $0.2082 ($0.2017–$0.2215) |
| hitwindow | skill-t3 | 3/3 | 24s (23s–24s) | 8 | 175.5k (175.4k–175.5k) | 19.7k (19.6k–19.8k) | 1.8k (1.7k–1.8k) | $0.2269 ($0.2267–$0.2291) |
| hitwindow | ref-agy | 3/3 | 74s (63s–81s) | 26.9k (26.7k–27.0k) | 57.8k (57.8k–58.2k) | - | 7.6k (7.2k–8.1k) | $0.2030 ($0.1977–$0.2100) (assumed price, partial counters) |
| bytefmt | base-cc | 3/3 | 19s (17s–19s) | 8 (8–10) | 174.7k (174.6k–225.7k) | 19.8k (19.8k–20.2k) | 1.2k (1.1k–1.2k) | $0.2167 ($0.2142–$0.2313) |
| bytefmt | skill-t3 | 3/3 | 38s (36s–40s) | 22 (20–22) | 520.7k (467.2k–521.0k) | 44.5k (44.3k–45.2k) | 3.0k (2.6k–3.6k) | $0.4317 ($0.4102–$0.4348) |
| bytefmt | ref-agy | 3/3 | 58s (50s–81s) | 46.5k (45.8k–54.0k) | 64.7k (61.5k–95.3k) | - | 5.9k (5.8k–7.1k) | $0.1501 ($0.1415–$0.1927) (assumed price, partial counters) |
| invoicer | base-cc | 3/3 | 91s (83s–95s) | 14 (14–16) | 355.8k (353.3k–422.4k) | 31.4k (31.2k–33.0k) | 9.9k (9.0k–10.1k) | $0.5192 ($0.5014–$0.5508) |
| invoicer | skill-t3 | 3/3 | 117s (113s–2.1m) | 28 (24–30) | 744.5k (634.8k–794.6k) | 67.8k (66.9k–68.8k) | 14.3k (12.9k–15.8k) | $0.7928 ($0.7544–$0.8403) |
| invoicer | ref-agy | 3/3 | 6.3m (5.9m–6.5m) | 101.5k (98.8k–110.4k) | 173.4k (161.0k–259.1k) | - | 49.9k (49.4k–53.1k) | $0.8412 ($0.7436–$0.9086) (assumed price, partial counters) |
| feedpoll | base-cc | 2/2 (+1 void) | 58s (49s–63s) | 18 (10–18) | 456.7k (230.4k–457.0k) | 26.2k (24.1k–30.7k) | 4.7k (3.9k–5.3k) | $0.4081 ($0.3174–$0.4313) |
| feedpoll | skill-t3 | 2/2 (+1 void) | 82s (75s–92s) | 28 (22–34) | 713.0k (550.7k–890.7k) | 58.7k (58.1k–61.0k) | 8.4k (8.3k–9.3k) | $0.6361 ($0.6160–$0.7065) |
| feedpoll | ref-agy | 3/3 | 3.9m (3.6m–4.0m) | 97.9k (87.1k–118.7k) | 300.8k (262.3k–350.7k) | - | 23.5k (19.8k–24.2k) | $0.5469 ($0.4741–$0.6331) (assumed price, partial counters) |

Costs are estimates from the pinned price table. "assumed price": a model billed at another model's list price (Antigravity ids); "partial counters": the source does not report every counter (Antigravity has no cache-write count), so the estimate leaves that part out; "no price": a model without a price, total shown as -.

## Protocol arms vs baseline

Delta of medians against the same-harness baseline (skill-t3 vs base-cc, ext-pi vs base-pi); tokens = uncached in + cache read + cache write + output, per run, then the median.

| Fixture | Arm | Baseline | Runs | Wall clock | Uncached in | Cache read | Cache write | Output | Tokens | Cost (est.) |
|---|---|---|---|---|---|---|---|---|---|---|
| hitwindow | skill-t3 | base-cc | 3 vs 3 | -2s (-7%) | +2 (+33%) | +50.8k (+41%) | +1.3k (+7%) | -118 (-6%) | +52.3k (+36%) | +$0.0187 (+9%) |
| bytefmt | skill-t3 | base-cc | 3 vs 3 | +19s (+102%) | +14 (+175%) | +346.0k (+198%) | +24.7k (+124%) | +1.9k (+163%) | +373.2k (+191%) | +$0.2150 (+99%) |
| invoicer | skill-t3 | base-cc | 3 vs 3 | +25s (+28%) | +14 (+100%) | +388.7k (+109%) | +36.4k (+116%) | +4.4k (+45%) | +432.0k (+109%) | +$0.2736 (+53%) |
| feedpoll | skill-t3 | base-cc | 3 vs 3 | +24s (+42%) | +10 (+56%) | +256.3k (+56%) | +32.5k (+124%) | +3.7k (+78%) | +290.9k (+60%) | +$0.2280 (+56%) |
| all fixtures | skill-t3 | base-cc | 12 vs 12 | +19s (+50%) | +12 (+120%) | +307.8k (+135%) | +29.6k (+134%) | +3.0k (+102%) | +340.6k (+135%) | +$0.2510 (+91%) |

## By arm, all fixtures

Median over every run of the arm (all fixtures pooled), min–max in brackets.

| Arm | Pass | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|---|
| base-cc | 11/11 (+1 void) | 38s (17s–95s) | 10 (6–18) | 228.0k (124.5k–457.0k) | 22.1k (18.1k–33.0k) | 2.9k (1.1k–10.1k) | $0.2744 ($0.2017–$0.5508) |
| skill-t3 | 11/11 (+1 void) | 57s (23s–2.1m) | 22 (8–34) | 535.9k (175.4k–890.7k) | 51.7k (19.6k–68.8k) | 5.9k (1.7k–15.8k) | $0.5254 ($0.2267–$0.8403) |
| ref-agy | 12/12 | 2.5m (50s–6.5m) | 70.5k (26.7k–118.7k) | 128.1k (57.8k–350.7k) | - | 13.9k (5.8k–53.1k) | $0.3420 ($0.1415–$0.9086) (assumed price, partial counters) |

## Phases by fixture and arm

Per model and phase, median over runs (min–max). A run without that phase is left out of its median.

| Fixture | Arm | Model | Phase | Runs | Calls | Uncached in | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|---|---|---|---|
| hitwindow | base-cc | claude-opus-5-5 | solo | 3 | 3 (3–4) | 6 (6–8) | 124.6k (124.5k–174.0k) | 18.3k (18.1k–18.6k) | 1.9k (1.5k–1.9k) | $0.2082 ($0.2017–$0.2215) |
| hitwindow | skill-t3 | claude-opus-5-5 | planner | 3 | 4 | 8 | 175.5k (175.4k–175.5k) | 19.7k (19.6k–19.8k) | 1.8k (1.7k–1.8k) | $0.2269 ($0.2267–$0.2291) |
| hitwindow | ref-agy | gemini-pro-orchestrator-neon | planner | 3 | 5 | 26.9k (26.7k–27.0k) | 57.8k (57.8k–58.2k) | - | 7.6k (7.2k–8.1k) | $0.2030 ($0.1977–$0.2100) |
| bytefmt | base-cc | claude-opus-5-5 | solo | 3 | 4 (4–5) | 8 (8–10) | 174.7k (174.6k–225.7k) | 19.8k (19.8k–20.2k) | 1.2k (1.1k–1.2k) | $0.2167 ($0.2142–$0.2313) |
| bytefmt | skill-t3 | claude-opus-5-5 | planner | 3 | 8 (7–8) | 16 (14–16) | 396.1k (342.6k–396.8k) | 26.6k (26.3k–27.2k) | 2.2k (1.9k–2.3k) | $0.3334 ($0.3198–$0.3427) |
| bytefmt | skill-t3 | claude-sonnet-5-5 | executor | 3 | 3 | 6 | 124.6k (124.2k–124.6k) | 18.0k (17.9k–18.0k) | 751 (622–1.4k) | $0.0921 ($0.0904–$0.0984) |
| bytefmt | ref-agy | gemini-pro-orchestrator-neon | planner | 3 | 3 (3–5) | 21.3k (20.9k–27.4k) | 27.6k (26.3k–57.0k) | - | 3.5k (2.7k–4.7k) | $0.1190 ($0.1090–$0.1609) |
| bytefmt | ref-agy | gemini-flash-worker-agy | executor | 3 | 3 | 25.5k (24.4k–26.6k) | 37.1k (35.2k–38.4k) | - | 2.4k (2.4k–3.1k) | $0.0318 ($0.0311–$0.0326) |
| invoicer | base-cc | claude-opus-5-5 | solo | 3 | 7 (7–8) | 14 (14–16) | 355.8k (353.3k–422.4k) | 31.4k (31.2k–33.0k) | 9.9k (9.0k–10.1k) | $0.5192 ($0.5014–$0.5508) |
| invoicer | skill-t3 | claude-opus-5-5 | planner | 3 | 9 (9–11) | 18 (18–22) | 500.9k (489.5k–611.9k) | 41.3k (38.5k–41.4k) | 9.5k (7.6k–11.0k) | $0.6217 ($0.5571–$0.6733) |
| invoicer | skill-t3 | claude-sonnet-5-5 | executor | 3 | 3 (3–6) | 6 (6–12) | 133.9k (132.6k–305.1k) | 27.5k (26.6k–28.4k) | 4.8k (4.7k–5.3k) | $0.1710 ($0.1669–$0.1973) |
| invoicer | ref-agy | gemini-pro-orchestrator-neon | planner | 3 | 5 (5–7) | 56.1k (27.6k–62.3k) | 72.8k (62.3k–111.8k) | - | 38.9k (35.7k–40.8k) | $0.7622 ($0.6274–$0.8154) |
| invoicer | ref-agy | gemini-flash-worker-agy | executor | 3 | 5 (4–5) | 48.1k (42.7k–73.9k) | 100.6k (98.6k–147.3k) | - | 12.3k (10.5k–14.2k) | $0.0933 ($0.0790–$0.1162) |
| feedpoll | base-cc | claude-opus-5-5 | solo | 3 | 9 (5–9) | 18 (10–18) | 456.7k (230.4k–457.0k) | 26.2k (24.1k–30.7k) | 4.7k (3.9k–5.3k) | $0.4081 ($0.3174–$0.4313) |
| feedpoll | skill-t3 | claude-opus-5-5 | planner | 3 | 10 (8–12) | 20 (16–24) | 529.0k (421.0k–653.6k) | 36.1k (35.1k–37.7k) | 5.7k (5.5k–6.4k) | $0.4969 ($0.4866–$0.5608) |
| feedpoll | skill-t3 | claude-sonnet-5-5 | executor | 3 | 4 (3–5) | 8 (6–10) | 184.0k (129.7k–237.1k) | 23.0k (22.6k–23.2k) | 2.9k (2.6k–2.9k) | $0.1392 ($0.1294–$0.1457) |
| feedpoll | ref-agy | gemini-pro-orchestrator-neon | planner | 3 | 10 (8–10) | 51.7k (47.8k–77.5k) | 169.2k (136.8k–170.3k) | - | 20.5k (17.5k–21.7k) | $0.4874 ($0.4268–$0.5828) |
| feedpoll | ref-agy | gemini-flash-worker-agy | executor | 3 | 6 (6–8) | 41.2k (39.3k–46.2k) | 131.6k (125.5k–180.4k) | - | 2.5k (2.2k–3.0k) | $0.0503 ($0.0473–$0.0595) |

## Runs

| Run | Fixture | Arm | Rep | Skill version | Outcome | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| hitwindow-base-cc-p1 | hitwindow | base-cc | 1 | - | pass | 19s | 6 | 124.6k | 18.3k | 1.5k | $0.2017 |
| hitwindow-base-cc-r2 | hitwindow | base-cc | 2 | - | pass | 25s | 6 | 124.5k | 18.1k | 1.9k | $0.2082 |
| hitwindow-base-cc-r3 | hitwindow | base-cc | 3 | - | pass | 28s | 8 | 174.0k | 18.6k | 1.9k | $0.2215 |
| hitwindow-skill-t3-r1 | hitwindow | skill-t3 | 1 | 1 | pass | 24s | 8 | 175.4k | 19.6k | 1.8k | $0.2269 |
| hitwindow-skill-t3-r2 | hitwindow | skill-t3 | 2 | 1 | pass | 24s | 8 | 175.5k | 19.7k | 1.7k | $0.2267 |
| hitwindow-skill-t3-r3 | hitwindow | skill-t3 | 3 | 1 | pass | 23s | 8 | 175.5k | 19.8k | 1.8k | $0.2291 |
| hitwindow-ref-agy-p1 | hitwindow | ref-agy | 1 | - | pass | 81s | 27.0k | 57.8k | - | 7.6k | $0.2030 (assumed price, partial counters) |
| hitwindow-ref-agy-r2 | hitwindow | ref-agy | 2 | - | pass | 74s | 26.7k | 58.2k | - | 8.1k | $0.2100 (assumed price, partial counters) |
| hitwindow-ref-agy-r3 | hitwindow | ref-agy | 3 | - | pass | 63s | 26.9k | 57.8k | - | 7.2k | $0.1977 (assumed price, partial counters) |
| bytefmt-base-cc-p1 | bytefmt | base-cc | 1 | - | pass | 19s | 10 | 225.7k | 20.2k | 1.2k | $0.2313 |
| bytefmt-base-cc-r2 | bytefmt | base-cc | 2 | - | pass | 19s | 8 | 174.7k | 19.8k | 1.2k | $0.2167 |
| bytefmt-base-cc-r3 | bytefmt | base-cc | 3 | - | pass | 17s | 8 | 174.6k | 19.8k | 1.1k | $0.2142 |
| bytefmt-skill-t3-r1 | bytefmt | skill-t3 | 1 | 1 | pass | 36s | 22 | 520.7k | 45.2k | 3.0k | $0.4348 |
| bytefmt-skill-t3-r2 | bytefmt | skill-t3 | 2 | 1 | pass | 40s | 20 | 467.2k | 44.5k | 2.6k | $0.4102 |
| bytefmt-skill-t3-r3 | bytefmt | skill-t3 | 3 | 1 | pass | 38s | 22 | 521.0k | 44.3k | 3.6k | $0.4317 |
| bytefmt-ref-agy-p1 | bytefmt | ref-agy | 1 | - | pass | 50s | 45.8k | 61.5k | - | 5.8k | $0.1415 (assumed price, partial counters) |
| bytefmt-ref-agy-r2 | bytefmt | ref-agy | 2 | - | pass | 81s | 54.0k | 95.3k | - | 7.1k | $0.1927 (assumed price, partial counters) |
| bytefmt-ref-agy-r3 | bytefmt | ref-agy | 3 | - | pass | 58s | 46.5k | 64.7k | - | 5.9k | $0.1501 (assumed price, partial counters) |
| invoicer-base-cc-p1 | invoicer | base-cc | 1 | - | pass | 83s | 14 | 355.8k | 31.2k | 9.0k | $0.5014 |
| invoicer-base-cc-r2 | invoicer | base-cc | 2 | - | pass | 91s | 14 | 353.3k | 31.4k | 9.9k | $0.5192 |
| invoicer-base-cc-r3 | invoicer | base-cc | 3 | - | pass | 95s | 16 | 422.4k | 33.0k | 10.1k | $0.5508 |
| invoicer-skill-t3-r1 | invoicer | skill-t3 | 1 | 1 | pass | 113s | 30 | 794.6k | 66.9k | 12.9k | $0.7544 |
| invoicer-skill-t3-r2 | invoicer | skill-t3 | 2 | 1 | pass | 117s | 24 | 634.8k | 68.8k | 14.3k | $0.7928 |
| invoicer-skill-t3-r3 | invoicer | skill-t3 | 3 | 1 | pass | 2.1m | 28 | 744.5k | 67.8k | 15.8k | $0.8403 |
| invoicer-ref-agy-p1 | invoicer | ref-agy | 1 | - | pass | 5.9m | 101.5k | 161.0k | - | 49.9k | $0.7436 (assumed price, partial counters) |
| invoicer-ref-agy-r2 | invoicer | ref-agy | 2 | - | pass | 6.3m | 98.8k | 173.4k | - | 49.4k | $0.8412 (assumed price, partial counters) |
| invoicer-ref-agy-r3 | invoicer | ref-agy | 3 | - | pass | 6.5m | 110.4k | 259.1k | - | 53.1k | $0.9086 (assumed price, partial counters) |
| feedpoll-base-cc-p1 | feedpoll | base-cc | 1 | - | pass | 49s | 10 | 230.4k | 24.1k | 3.9k | $0.3174 |
| feedpoll-base-cc-r2 | feedpoll | base-cc | 2 | - | void | 58s | 18 | 456.7k | 30.7k | 4.7k | $0.4313 |
| feedpoll-base-cc-r3 | feedpoll | base-cc | 3 | - | pass | 63s | 18 | 457.0k | 26.2k | 5.3k | $0.4081 |
| feedpoll-skill-t3-r1 | feedpoll | skill-t3 | 1 | 1 | pass | 75s | 22 | 550.7k | 58.7k | 8.3k | $0.6160 |
| feedpoll-skill-t3-r2 | feedpoll | skill-t3 | 2 | 1 | void | 92s | 34 | 890.7k | 61.0k | 9.3k | $0.7065 |
| feedpoll-skill-t3-r3 | feedpoll | skill-t3 | 3 | 1 | pass | 82s | 28 | 713.0k | 58.1k | 8.4k | $0.6361 |
| feedpoll-ref-agy-p1 | feedpoll | ref-agy | 1 | - | pass | 4.0m | 118.7k | 300.8k | - | 24.2k | $0.6331 (assumed price, partial counters) |
| feedpoll-ref-agy-r2 | feedpoll | ref-agy | 2 | - | pass | 3.6m | 87.1k | 262.3k | - | 19.8k | $0.4741 (assumed price, partial counters) |
| feedpoll-ref-agy-r3 | feedpoll | ref-agy | 3 | - | pass | 3.9m | 97.9k | 350.7k | - | 23.5k | $0.5469 (assumed price, partial counters) |

## Tokens by model and phase

| Run | Arm | Model | Phase | Calls | Uncached in | Cache read | Cache write | Output | Reasoning | Cost (est.) |
|---|---|---|---|---|---|---|---|---|---|---|
| hitwindow-base-cc-p1 | base-cc | claude-opus-5-5 | solo | 3 | 6 | 124.6k | 18.3k | 1.5k | 432 | $0.2017 |
| hitwindow-ref-agy-p1 | ref-agy | gemini-pro-orchestrator-neon | planner | 5 | 27.0k | 57.8k | - | 7.6k | - | $0.2030 (assumed price, no cache_write) |
| bytefmt-ref-agy-p1 | ref-agy | gemini-pro-orchestrator-neon | planner | 3 | 21.3k | 26.3k | - | 2.7k | - | $0.1090 (assumed price, no cache_write) |
| bytefmt-ref-agy-p1 | ref-agy | gemini-flash-worker-agy | executor | 3 | 24.4k | 35.2k | - | 3.1k | - | $0.0326 (assumed price, no cache_write) |
| bytefmt-base-cc-p1 | base-cc | claude-opus-5-5 | solo | 5 | 10 | 225.7k | 20.2k | 1.2k | 189 | $0.2313 |
| invoicer-ref-agy-p1 | ref-agy | gemini-pro-orchestrator-neon | planner | 5 | 27.6k | 62.3k | - | 35.7k | - | $0.6274 (assumed price, no cache_write) |
| invoicer-ref-agy-p1 | ref-agy | gemini-flash-worker-agy | executor | 5 | 73.9k | 98.6k | - | 14.2k | - | $0.1162 (assumed price, no cache_write) |
| invoicer-base-cc-p1 | base-cc | claude-opus-5-5 | solo | 7 | 14 | 355.8k | 31.2k | 9.0k | 2.1k | $0.5014 |
| feedpoll-base-cc-p1 | base-cc | claude-opus-5-5 | solo | 5 | 10 | 230.4k | 24.1k | 3.9k | 715 | $0.3174 |
| feedpoll-ref-agy-p1 | ref-agy | gemini-pro-orchestrator-neon | planner | 10 | 77.5k | 169.2k | - | 21.7k | - | $0.5828 (assumed price, no cache_write) |
| feedpoll-ref-agy-p1 | ref-agy | gemini-flash-worker-agy | executor | 6 | 41.2k | 131.6k | - | 2.5k | - | $0.0503 (assumed price, no cache_write) |
| hitwindow-skill-t3-r1 | skill-t3 | claude-opus-5-5 | planner | 4 | 8 | 175.4k | 19.6k | 1.8k | 443 | $0.2269 |
| hitwindow-ref-agy-r2 | ref-agy | gemini-pro-orchestrator-neon | planner | 5 | 26.7k | 58.2k | - | 8.1k | - | $0.2100 (assumed price, no cache_write) |
| hitwindow-base-cc-r2 | base-cc | claude-opus-5-5 | solo | 3 | 6 | 124.5k | 18.1k | 1.9k | 426 | $0.2082 |
| bytefmt-ref-agy-r2 | ref-agy | gemini-pro-orchestrator-neon | planner | 5 | 27.4k | 57.0k | - | 4.7k | - | $0.1609 (assumed price, no cache_write) |
| bytefmt-ref-agy-r2 | ref-agy | gemini-flash-worker-agy | executor | 3 | 26.6k | 38.4k | - | 2.4k | - | $0.0318 (assumed price, no cache_write) |
| bytefmt-base-cc-r2 | base-cc | claude-opus-5-5 | solo | 4 | 8 | 174.7k | 19.8k | 1.2k | 321 | $0.2167 |
| bytefmt-skill-t3-r1 | skill-t3 | claude-opus-5-5 | planner | 8 | 16 | 396.1k | 27.2k | 2.3k | 151 | $0.3427 |
| bytefmt-skill-t3-r1 | skill-t3 | claude-sonnet-5-5 | executor | 3 | 6 | 124.6k | 18.0k | 751 | 48 | $0.0921 |
| invoicer-base-cc-r2 | base-cc | claude-opus-5-5 | solo | 7 | 14 | 353.3k | 31.4k | 9.9k | 2.3k | $0.5192 |
| invoicer-skill-t3-r1 | skill-t3 | claude-opus-5-5 | planner | 9 | 18 | 489.5k | 38.5k | 7.6k | 2.0k | $0.5571 |
| invoicer-skill-t3-r1 | skill-t3 | claude-sonnet-5-5 | executor | 6 | 12 | 305.1k | 28.4k | 5.3k | 67 | $0.1973 |
| invoicer-ref-agy-r2 | ref-agy | gemini-pro-orchestrator-neon | planner | 5 | 56.1k | 72.8k | - | 38.9k | - | $0.7622 (assumed price, no cache_write) |
| invoicer-ref-agy-r2 | ref-agy | gemini-flash-worker-agy | executor | 4 | 42.7k | 100.6k | - | 10.5k | - | $0.0790 (assumed price, no cache_write) |
| feedpoll-skill-t3-r1 | skill-t3 | claude-opus-5-5 | planner | 8 | 16 | 421.0k | 36.1k | 5.7k | 1.3k | $0.4866 |
| feedpoll-skill-t3-r1 | skill-t3 | claude-sonnet-5-5 | executor | 3 | 6 | 129.7k | 22.6k | 2.6k | 0 | $0.1294 |
| feedpoll-ref-agy-r2 | ref-agy | gemini-pro-orchestrator-neon | planner | 8 | 47.8k | 136.8k | - | 17.5k | - | $0.4268 (assumed price, no cache_write) |
| feedpoll-ref-agy-r2 | ref-agy | gemini-flash-worker-agy | executor | 6 | 39.3k | 125.5k | - | 2.2k | - | $0.0473 (assumed price, no cache_write) |
| feedpoll-base-cc-r2 | base-cc | claude-opus-5-5 | solo | 9 | 18 | 456.7k | 30.7k | 4.7k | 821 | $0.4313 |
| hitwindow-ref-agy-r3 | ref-agy | gemini-pro-orchestrator-neon | planner | 5 | 26.9k | 57.8k | - | 7.2k | - | $0.1977 (assumed price, no cache_write) |
| hitwindow-base-cc-r3 | base-cc | claude-opus-5-5 | solo | 4 | 8 | 174.0k | 18.6k | 1.9k | 477 | $0.2215 |
| hitwindow-skill-t3-r2 | skill-t3 | claude-opus-5-5 | planner | 4 | 8 | 175.5k | 19.7k | 1.7k | 460 | $0.2267 |
| bytefmt-base-cc-r3 | base-cc | claude-opus-5-5 | solo | 4 | 8 | 174.6k | 19.8k | 1.1k | 203 | $0.2142 |
| bytefmt-skill-t3-r2 | skill-t3 | claude-opus-5-5 | planner | 7 | 14 | 342.6k | 26.6k | 1.9k | 38 | $0.3198 |
| bytefmt-skill-t3-r2 | skill-t3 | claude-sonnet-5-5 | executor | 3 | 6 | 124.6k | 17.9k | 622 | 54 | $0.0904 |
| bytefmt-ref-agy-r3 | ref-agy | gemini-pro-orchestrator-neon | planner | 3 | 20.9k | 27.6k | - | 3.5k | - | $0.1190 (assumed price, no cache_write) |
| bytefmt-ref-agy-r3 | ref-agy | gemini-flash-worker-agy | executor | 3 | 25.5k | 37.1k | - | 2.4k | - | $0.0311 (assumed price, no cache_write) |
| invoicer-skill-t3-r2 | skill-t3 | claude-opus-5-5 | planner | 9 | 18 | 500.9k | 41.4k | 9.5k | 3.0k | $0.6217 |
| invoicer-skill-t3-r2 | skill-t3 | claude-sonnet-5-5 | executor | 3 | 6 | 133.9k | 27.5k | 4.8k | 69 | $0.1710 |
| invoicer-ref-agy-r3 | ref-agy | gemini-pro-orchestrator-neon | planner | 7 | 62.3k | 111.8k | - | 40.8k | - | $0.8154 (assumed price, no cache_write) |
| invoicer-ref-agy-r3 | ref-agy | gemini-flash-worker-agy | executor | 5 | 48.1k | 147.3k | - | 12.3k | - | $0.0933 (assumed price, no cache_write) |
| invoicer-base-cc-r3 | base-cc | claude-opus-5-5 | solo | 8 | 16 | 422.4k | 33.0k | 10.1k | 2.5k | $0.5508 |
| feedpoll-ref-agy-r3 | ref-agy | gemini-pro-orchestrator-neon | planner | 10 | 51.7k | 170.3k | - | 20.5k | - | $0.4874 (assumed price, no cache_write) |
| feedpoll-ref-agy-r3 | ref-agy | gemini-flash-worker-agy | executor | 8 | 46.2k | 180.4k | - | 3.0k | - | $0.0595 (assumed price, no cache_write) |
| feedpoll-base-cc-r3 | base-cc | claude-opus-5-5 | solo | 9 | 18 | 457.0k | 26.2k | 5.3k | 1.3k | $0.4081 |
| feedpoll-skill-t3-r2 | skill-t3 | claude-opus-5-5 | planner | 12 | 24 | 653.6k | 37.7k | 6.4k | 1.6k | $0.5608 |
| feedpoll-skill-t3-r2 | skill-t3 | claude-sonnet-5-5 | executor | 5 | 10 | 237.1k | 23.2k | 2.9k | 0 | $0.1457 |
| hitwindow-skill-t3-r3 | skill-t3 | claude-opus-5-5 | planner | 4 | 8 | 175.5k | 19.8k | 1.8k | 501 | $0.2291 |
| bytefmt-skill-t3-r3 | skill-t3 | claude-opus-5-5 | planner | 8 | 16 | 396.8k | 26.3k | 2.2k | 148 | $0.3334 |
| bytefmt-skill-t3-r3 | skill-t3 | claude-sonnet-5-5 | executor | 3 | 6 | 124.2k | 18.0k | 1.4k | 34 | $0.0984 |
| invoicer-skill-t3-r3 | skill-t3 | claude-opus-5-5 | planner | 11 | 22 | 611.9k | 41.3k | 11.0k | 2.1k | $0.6733 |
| invoicer-skill-t3-r3 | skill-t3 | claude-sonnet-5-5 | executor | 3 | 6 | 132.6k | 26.6k | 4.7k | 81 | $0.1669 |
| feedpoll-skill-t3-r3 | skill-t3 | claude-opus-5-5 | planner | 10 | 20 | 529.0k | 35.1k | 5.5k | 1.1k | $0.4969 |
| feedpoll-skill-t3-r3 | skill-t3 | claude-sonnet-5-5 | executor | 4 | 8 | 184.0k | 23.0k | 2.9k | 35 | $0.1392 |

## Superseded skill versions (not in any aggregate)

| Run | Fixture | Arm | Rep | Skill version | Outcome | Wall clock | Uncached in | Cache read | Cache write | Output | Cost (est.) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| hitwindow-skill-t3-p1 | hitwindow | skill-t3 | 1 | 0 | pass | 20s | 8 | 175.5k | 19.4k | 1.5k | $0.2196 |
| bytefmt-skill-t3-p1 | bytefmt | skill-t3 | 1 | 0 | pass | 37s | 22 | 518.1k | 49.1k | 3.0k | $0.4495 |
| invoicer-skill-t3-p1 | invoicer | skill-t3 | 1 | 0 | fail | 111s | 24 | 611.6k | 69.0k | 14.2k | $0.7544 |
| feedpoll-skill-t3-p1 | feedpoll | skill-t3 | 1 | 0 | pass | 86s | 30 | 788.7k | 60.4k | 9.0k | $0.6843 |

| Run | Check | State | Detail |
|---|---|---|---|
| invoicer-skill-t3-p1 | rule_planner_read_only | fail | planner edits 1 |

