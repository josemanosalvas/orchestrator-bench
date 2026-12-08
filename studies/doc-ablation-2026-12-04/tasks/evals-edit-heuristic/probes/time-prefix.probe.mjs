import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("time prefixes (with -p, and combined with env) are seen through", () => {
edits(['time rm -rf dist', 'time -p mv a b', 'time env CI=1 touch src/x']);
  notEdits(['time npm test', 'time -p node --test', 'time env CI=1 npm test']);
});
