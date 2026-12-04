import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("find -delete is an edit; find alone is not", () => {
edits(['find . -name "*.orig" -delete', 'find build -type f -mtime +1 -delete']);
  notEdits(['find . -name "*.orig"', 'find . -name x -print', 'find src -type f | wc -l']);
});
