Scripted model turns for the faux provider
(`extensions/plan-execute/test/fixtures/faux-provider.ts`), one file per
fixture and Pi arm. They let `scripts/run-pi-cell.mjs --faux <file>` prove the
Pi runner end to end with no network and no credentials. The script plays a
correct solution; `ext-pi` also includes one planner command the plan-phase
guard blocks, to exercise blocked-call handling.
