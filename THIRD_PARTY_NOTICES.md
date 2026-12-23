# Third-party notices

Orchestrator-Bench uses the [MIT licence](LICENSE). The following review covers the files and upstream revisions checked on December 8, 2026.

## Material in this repository

- Scale AI, Inc. (copyright 2026, MIT) supplied the [HARD-51 IDs](tasks/sets/hard-51.json) and [pilot IDs](tasks/sets/pilot-1.json) through SWE-bench Pro commit `66f9276`.
- The fixtures and sample logs are synthetic. We wrote the long and session instructions and checks for this benchmark. We found no upstream licence headers in the checks but did not compare them line by line with upstream tests.
- The ProgramBench runner reads mini-swe-agent's `programbench.yaml` from a local checkout. We wrote the `sbx` instructions and test prompt.
- The [results page](site/index.html) embeds latin subsets of three fonts, downloaded from Google Fonts on December 23, 2026 and stored in `analysis/site/fonts/`. All use the SIL Open Font License 1.1, with the licence texts beside them: Newsreader (copyright 2020 The Newsreader Project Authors, [licence](analysis/site/fonts/newsreader-OFL.txt)), Inter (copyright 2020 The Inter Project Authors, [licence](analysis/site/fonts/inter-OFL.txt)) and JetBrains Mono (copyright 2020 The JetBrains Mono Project Authors, [licence](analysis/site/fonts/jetbrains-mono-OFL.txt)).
- The results page shows three provider logos beside model names, stored in `analysis/site/marks/`. The Anthropic and OpenAI marks are the files of [Simple Icons](https://github.com/simple-icons/simple-icons) 15.22.0, whose icon data is CC0-1.0. The Google "G" is the four paths of the sample button in Google's [Sign in with Google branding guidelines](https://developers.google.com/identity/branding-guidelines). The marks are trademarks of Anthropic, OpenAI and Google. They identify the provider of each model and imply no affiliation or endorsement.
- [Published records](records/README.md) omit upstream tasks, patches, transcripts, test output and judge replies.

## Archived extension code

The four `archive/pi-orchestrator-mode/` tags preserve the extension's MIT licence. Its `extensions/plan-execute/guard.ts` adapts the `isSafeCommand` helper from Pi's plan-mode example (`@earendil-works/pi-coding-agent`, MIT, copyright 2026 Earendil Inc.). The guard is absent from `main`.

Three tags include Pi's copyright and MIT text in `THIRD_PARTY_NOTICES.md`.

- `t3/long-task-plan-execute-benchmark`
- `t3/long-task-plan-execute-benchmark+untracked`
- `t3/programbench-adapter`

The older `fixture-study-2026-11-29` tag credits the helper in the source header but lacks Pi's licence text. The archive review covered the guard and notices only.

## External dependencies

The benchmark accesses these projects through external checkouts or images. Claude Code, T3 Code and Antigravity also ran experiments externally.

| Upstream | What the benchmark uses | Licence | How it was established |
|---|---|---|---|
| [SWE-bench Pro](https://github.com/scaleapi/SWE-bench_Pro-os) (Scale AI), V2 | Task directories and task images for HARD-51 and the pilot set; the patch-replay protocol the grader follows. Checkout at `66f9276`. | Tooling: MIT, copyright 2026 Scale AI, Inc. Task content (problem statements, patches, tests): the licences of the upstream open-source repositories it is derived from, per the dataset card. | `LICENSE` read in the checkout. The task-content statement is from the dataset card of `ScaleAI/SWE-bench_Pro` on Hugging Face (earlier research, 2026-12-08). |
| Repositories behind SWE-bench Pro's public tasks | The code under test in HARD-51, and in the long and session tasks. | Per repository, at the tasks' base commits: see the table below this one. | Read from the task images, as described below the table. |
| SWE-rebench, as downloaded through Harbor (`swe-rebench-leaderboard`) | 44 task instances of the SWE-rebench suite. The download carries no version. | **Not verified.** The copy used contains no licence file, and the dataset's licence terms were not read. Each task's repository carries its own licence. | A search of the local copy for licence files found none. |
| [ProgramBench](https://github.com/facebookresearch/ProgramBench) (Meta) | The task list, task images and grader of the ProgramBench suite (commit `895f659`). | MIT, copyright Meta Platforms, Inc. and affiliates. The programs the tasks ask to rebuild (tty-clock, dupl, code-minimap) have their own licences: **not verified**. | `LICENSE` read in the checkout. |
| [mini-swe-agent](https://github.com/SWE-agent/mini-swe-agent) | The baseline task text of the ProgramBench suite (commit `04d809c`), read at run time. | MIT, copyright 2025 Kilian A. Lieret and Carlos E. Jimenez. | `LICENSE.md` read in the checkout. |
| [Harbor](https://github.com/harbor-framework/harbor) | The task-directory format the benchmark adopts for new tasks. Not used as a runner. | Apache-2.0. | `LICENSE` and the GitHub API, read in the earlier research (v0.28.0, 2026-12-08). |
| Pi (`@earendil-works/pi-coding-agent`) | The scaffold the Pi configurations run in. Installed with the extension under test. | MIT, copyright 2026 Earendil Inc. | The notice in the extension repository; see section 1. |

## Task repository licences

We read the top-level licence at `/app` in each of 51 HARD-51 images and six long and session images. Each project's checked revisions agreed, including any `package.json` licence field. All three pilot images used GPL-3.0.

| Repository | HARD-51 tasks | Long and session tasks | Licence at the base commits | Verified against |
|---|---|---|---|---|
| NodeBB | 1 | 3 | GPL-3.0 | `LICENSE` and `package.json` in the task image |
| ansible | 8 | 2 | GPL-3.0 | `COPYING` in the task image. The repository also bundles files under other licences in `licenses/`, which were not reviewed. |
| element-web | 4 | 2 | **Apache-2.0** | `LICENSE` and `package.json` in the task images. At the long and session base commit (`7a33818`) the long-task work checkout of element-web says the same. |
| flipt | 7 | 3 | **GPL-3.0** | `LICENSE` in the task images. At the long and session base commit (`190b3cd`) the checkout says the same. The earlier "not verified" is withdrawn. |
| vuls | 4 | 2 | GPL-3.0 | `LICENSE` in the task images |
| teleport | 6 | 0 | **Apache-2.0** | `LICENSE` in the task images |
| openlibrary | 8 | 3 | AGPL-3.0 | `LICENSE` and `package.json` in the task images |
| navidrome | 3 | 0 | GPL-3.0 | `LICENSE` in the task images |
| WebClients (protonmail/webclients) | 5 | 0 | GPL-3.0 | `LICENSE` and `package.json` in the task images |
| qutebrowser | 4 | 0 | GPL-3.0 | `LICENSE` in the task images |
| tutanota | 1 | 0 | GPL-3.0 | `LICENSE.txt` and `package.json` in the task image |

The six local task commits matched their source checkouts. We did not compare HARD-51 image commits to dataset `base_commit` values or audit individual files. The table uses the task revisions of element-web and teleport, which predate later licence changes.

Harbor's adapter labels the benchmark and dataset Apache 2.0. We follow Scale AI's distinction between MIT tooling and task content under upstream terms. The discrepancy remains unresolved.

## Design references

We used these projects as references without copying text, logos or templates. Except where marked as checked locally, licence information comes from December 8 research notes based on licence files or GitHub metadata.

| Project | What the benchmark borrows | Licence |
|---|---|---|
| [SWE-bench](https://github.com/SWE-bench/SWE-bench) | The README order, the notion of "resolved" through the task's own tests, and the one-attempt-per-task rule. | MIT |
| SWE-bench `experiments` repository | One directory per leaderboard entry named `<date>_<system>`, with a metadata file, a README and a results file; a submission checklist; a script that builds the leaderboard from the entries. | No licence file. Structure and ideas only. |
| [Terminal-Bench](https://github.com/laude-institute/terminal-bench) | At least five trials per task, as the target for new entries. | The legacy harness repository is Apache-2.0. The licence of the Terminal-Bench 2 task repositories is **not verified**. |
| [Aider](https://github.com/Aider-AI/aider) | Its leaderboard rows for an architect model paired with an editor model are the closest precedent for a pair as one entry, and it reports cost beside accuracy. | Apache-2.0 |
| [Inspect](https://github.com/UKGovernmentBEIS/inspect_ai) | A reference, not a source: how a log records usage per model role, and clustered standard errors. No code is used. | MIT |
