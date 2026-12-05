# pi-orchestrator-mode

A two-model plan/execute loop for coding agents: a Pi extension (`extensions/plan-execute/`), a portable skill (`skills/plan-execute/`) and the benchmark that measured both (`evals/`).

Before finishing, both must pass: `npm run check` at the root, and `cd evals && node --test`.

Never commit a provider log or session file, and keep absolute paths, session or thread ids and user or host names out of every committed file: only published result records are checked for these. Test samples stay synthetic.
