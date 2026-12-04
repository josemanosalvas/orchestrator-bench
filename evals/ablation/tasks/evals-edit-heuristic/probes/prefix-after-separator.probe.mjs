import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("prefixed edits are found after &&, ;, | and newlines too", () => {
edits(['npm test && time rm -rf dist', 'cd src; env X=1 mv a b', 'npm test\ntime -p touch done.txt', 'npm test || env CI=1 rm -f lock']);
  notEdits(['npm test && time npm run lint', 'cd src; env X=1 node --test']);
});
