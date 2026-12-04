import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("/dev/null targets and descriptor duplication are not edits, next to a real write that is", () => {
notEdits(['npm test 1>/dev/null 2>&1', 'npm test &>/dev/null', 'npm test &> /dev/null', 'echo x >| /dev/null', 'echo x 1>/dev/null', 'echo x 1>&2']);
  edits(['npm test 1>/dev/null 2>&1 && echo x 1>out.txt', 'npm test 2>&1 &> log.txt']);
});
