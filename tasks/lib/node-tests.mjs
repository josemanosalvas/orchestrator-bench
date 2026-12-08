// Path shim, not code of its own. The fixture graders and hidden tests in
// tasks/fixtures/ import the harness library as ../../lib/ and ../../../lib/
// (evals/lib/ in the layout they were written for), and they stay byte for byte
// as pinned in records/fixtures/2026-11-29/stimuli.sha256. This file forwards
// those imports to harness/lib/.
export * from '../../harness/lib/node-tests.mjs';
