# Third-party notices

This repository is released under the MIT licence ([LICENSE](LICENSE)). This file says what third-party material it contains, what it depends on only by reference, and under which licence each upstream is distributed. Where a licence could not be established, the entry says "not verified".

## 1. Third-party material in this repository

No file in this repository was copied from a third-party project. Each statement below was checked on 2026-12-08.

- **Pi.** The extension under test, `pi-orchestrator-mode`, keeps a notice for Pi (`@earendil-works/pi-coding-agent`, MIT, copyright 2026 Earendil Inc.): part of the program list in the extension's bash guard descends from a helper in Pi's plan-mode example. The notice is in `THIRD_PARTY_NOTICES.md` of the extension repository (the version in the tag `archive/pi-orchestrator-mode/origin-main`). The guard code is not part of this repository: it has no `extensions/` directory, and a search of the tracked files for the helper's name finds nothing. Pi itself is run, not included.
- **mini-swe-agent.** The ProgramBench runner (`harness/programbench/`) builds its task text from the baseline prompt of mini-swe-agent (`programbench.yaml`), but reads it at run time from a local checkout. The text is not stored here. The one block of prose the runner adds (the note about `sbx`) is original, and the test of the runner uses an invented stand-in for the baseline file.
- **Test data.** The four fixtures under `tasks/fixtures/` and the sample provider logs under `harness/test/samples/` are synthetic. `harness/test/golden/guard-commands.json` is a list of shell command lines taken from the guard tests of the extension under test, which has the same author; it holds command lines only.
- **Long, vague-request and scripted-session tasks** (`tasks/long/`, `tasks/session/`). The instructions, test scripts and hidden checks were written for this benchmark (each long task's `task.toml` says `source = "invented for the plan-execute study"`). They run inside SWE-bench Pro V2 task images against upstream repositories (see the table below); neither the images nor the repositories are included. The check scripts were not compared line by line against upstream test files, so that they contain no upstream text is not verified beyond the absence of any licence header or copyright notice.
- **Task identifiers.** `tasks/sets/hard-51.json` repeats the 51 instance ids of the HARD-51 list in the SWE-bench Pro repository (`v2/hard51_ids.txt`, commit `66f9276`), and `tasks/sets/pilot-1.json` names three tasks of the same repository. Identifiers only. The source is MIT-licensed (copyright 2026 Scale AI, Inc), and is credited here.
- **Published records.** `records/` holds numbers, hashes, model ids and run ids. It holds no task text, model patch, test output, transcript or judge reply (`records/README.md`, "How every raw field is treated").
- **Layout and wording.** The repository layout and the README's section order follow SWE-bench and its `experiments` repository, and the statistics follow the conventions listed in section 3. No text, logo, file or template was copied from the `experiments` repository, which carries no licence, or from the SWE-bench website sources, which are under a non-commercial licence. The SWE-bench main repository is MIT-licensed, and nothing was copied from it either.

## 2. Upstreams the benchmark depends on by reference

None of these is redistributed here.

| Upstream | What the benchmark uses | Licence | How it was established |
|---|---|---|---|
| [SWE-bench Pro](https://github.com/scaleapi/SWE-bench_Pro-os) (Scale AI), V2 | Task directories and task images for HARD-51 and the pilot set; the patch-replay protocol the grader follows. Checkout at `66f9276`. | Tooling: MIT, copyright 2026 Scale AI, Inc. Task content (problem statements, patches, tests): the licences of the upstream open-source repositories it is derived from, per the dataset card. | `LICENSE` read in the checkout. The task-content statement is from the dataset card of `ScaleAI/SWE-bench_Pro` on Hugging Face (earlier research, 2026-12-08). |
| Repositories behind SWE-bench Pro's public tasks | The code under test in HARD-51, and in the long and session tasks. | NodeBB, ansible, vuls, navidrome, WebClients (protonmail/webclients), qutebrowser, tutanota: GPL-3.0. element-web, teleport, openlibrary: AGPL-3.0. flipt: **not verified** (the GitHub API returned no licence identifier). | GitHub API licence field, queried during the earlier research on 2026-12-08. Only the repositories that appear in `tasks/sets/hard-51.json`, `tasks/long/` and `tasks/session/` are listed. |
| SWE-rebench, as downloaded through Harbor (`swe-rebench-leaderboard`) | 44 task instances of the SWE-rebench suite. The download carries no version. | **Not verified.** The copy used contains no licence file, and the dataset's licence terms were not read. Each task's repository carries its own licence. | A search of the local copy for licence files found none. |
| [ProgramBench](https://github.com/facebookresearch/ProgramBench) (Meta) | The task list, task images and grader of the ProgramBench suite (commit `895f659`). | MIT, copyright Meta Platforms, Inc. and affiliates. The programs the tasks ask to rebuild (tty-clock, dupl, code-minimap) have their own licences: **not verified**. | `LICENSE` read in the checkout. |
| [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) | The baseline task text of the ProgramBench suite (commit `04d809c`), read at run time. | MIT, copyright 2025 Kilian A. Lieret and Carlos E. Jimenez. | `LICENSE.md` read in the checkout. |
| [Harbor](https://github.com/harbor-framework/harbor) | The task-directory format the benchmark adopts for new tasks. Not used as a runner. | Apache-2.0. | `LICENSE` and the GitHub API, read in the earlier research (v0.28.0, 2026-12-08). |
| Pi (`@earendil-works/pi-coding-agent`) | The scaffold the Pi configurations run in. Installed with the extension under test. | MIT, copyright 2026 Earendil Inc. | The notice in the extension repository; see section 1. |

Harbor's adapter for SWE-bench Pro states "Apache 2.0 (benchmark and dataset)". That disagrees with Scale AI's statement above (MIT for tooling, upstream licences for task content). The disagreement was not resolved, and this benchmark relies on Scale AI's statement.

Claude Code, T3 Code and Antigravity are run as products to produce some of the records. They are not included and no licence is claimed for them here.

## 3. Sources of conventions

These projects are credited for ideas, not for any copied material.

| Project | What the benchmark borrows | Licence |
|---|---|---|
| [SWE-bench](https://github.com/SWE-bench/SWE-bench) | The README order, the notion of "resolved" through the task's own tests, and the one-attempt-per-task rule. | MIT |
| SWE-bench `experiments` repository | One directory per leaderboard entry named `<date>_<system>`, with a metadata file, a README and a results file; a submission checklist; a script that builds the leaderboard from the entries. | No licence file. Structure and ideas only. |
| [Terminal-Bench](https://github.com/laude-institute/terminal-bench) | At least five trials per task, as the target for new entries. | The legacy harness repository is Apache-2.0. The licence of the Terminal-Bench 2 task repositories is **not verified**. |
| [Aider](https://github.com/Aider-AI/aider) | Its leaderboard rows for an architect model paired with an editor model are the closest precedent for a pair as one entry, and it reports cost beside accuracy. | Apache-2.0 |
| [Inspect](https://github.com/UKGovernmentBEIS/inspect_ai) | A reference, not a source: how a log records usage per model role, and clustered standard errors. No code is used. | MIT |

Licences in sections 2 and 3 that carry a source other than a file read here come from the research notes of 2026-12-08, which read each repository's licence file or its GitHub API licence field. They were not re-checked when this file was written, except the three marked "read in the checkout".
