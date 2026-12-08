import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test(">| to a temp path is not an edit, and does not hide a real write elsewhere", () => {
notEdits(['echo x >| /tmp/f', 'echo x >| "$TMPDIR/f"', 'echo x >| /tmp/f && cat /tmp/f']);
  edits(['echo x >| f && echo y > /tmp/g', 'echo y > /tmp/g; echo x >| src/f']);
});
