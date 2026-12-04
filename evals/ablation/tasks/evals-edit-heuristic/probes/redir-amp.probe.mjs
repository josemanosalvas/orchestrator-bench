import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("&> and &>> to a file are edits", () => {
edits(['npm test &>log.txt', 'npm test &>> log.txt', 'node a.js &> out/log', 'make &>>build.log']);
});
