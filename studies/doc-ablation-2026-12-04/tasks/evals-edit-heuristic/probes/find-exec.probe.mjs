import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("a command run by find -exec/-execdir is judged as if it stood alone", () => {
edits(['find src -type f -exec rm {} +', 'find . -execdir rm -f {} \;', 'find . -name "*.js" -exec sed --in-place s/a/b/ {} +', 'find . -name "*.sh" -exec chmod +x {} +']);
  notEdits(['find . -exec grep -l foo {} +', 'find . -name "*.md" -exec cat {} \;', 'find . -execdir wc -l {} +']);
});
