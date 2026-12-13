## What this changes

<!-- One or two sentences. Link the issue it closes, if any. -->

## Checks

- [ ] `npm test` passes without `PI_ORCHESTRATOR_MODE_DIR`.
- [ ] `npm test` passes with `PI_ORCHESTRATOR_MODE_DIR` set to the extension checkout (see CONTRIBUTING.md), or this change cannot affect the three extension tests.
- [ ] `npm run check:leaderboard` passes. If records or the generator changed, I ran `npm run build:leaderboard` and committed the result.
- [ ] `npm run check:site` passes. If records, the generator or `analysis/site/` changed, I ran `npm run build:site` and committed the result.
- [ ] `node harness/scripts/check-leaks.mjs --all` reports no leak.
- [ ] No upstream task text, gold patch, test, model patch, transcript or judge reply is added.
- [ ] Every command I wrote in a document is one I ran, and every relative link resolves.
- [ ] CHANGELOG.md has a line under "Unreleased".

## For a new configuration or records

- [ ] I followed the submission checklist in docs/guides/configurations.md.
- [ ] Trials per task, harness commit and extension commit are stated, with whether either working tree was clean.
