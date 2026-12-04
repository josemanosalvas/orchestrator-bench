import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("1> and 1>> to a file are edits", () => {
edits(['echo x 1>out.txt', 'echo x 1> out.txt', 'echo x 1>>log.txt', 'node gen.js 1>> src/data.json']);
});
