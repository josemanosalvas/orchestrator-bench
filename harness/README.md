# Harness

Runs one model or one planner → executor pair on one task, grades the result and appends a record.

- `scripts/`: commands for the local fixtures, starting with [`simulate.mjs`](scripts/simulate.mjs), and for publishing records and checking them for leaks.
- `swebench/`: the runner for SWE-bench Pro, SWE-rebench, long and session tasks ([README](swebench/README.md)). `sbp` in file names means SWE-bench Pro.
- `programbench/`: the ProgramBench runner ([README](programbench/README.md)). `pb` means ProgramBench.
- `lib/`: shared code. `telemetry/` reads each agent's logs and `grade.mjs` builds the result record of a fixture run.
- `config/`: shared arm settings and prices.
- `test/`: run with `npm test` from the repository root.
