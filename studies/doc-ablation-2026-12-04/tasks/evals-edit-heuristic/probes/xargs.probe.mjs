import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("a command run by xargs is judged as if it stood alone", () => {
edits(['ls *.orig | xargs rm', 'find . -print0 | xargs -0 rm -f', 'git ls-files | xargs -r -n1 chmod 644', 'ls | xargs mv -t build/']);
  notEdits(['ls | xargs grep x', 'git ls-files | xargs wc -l', 'find . -print0 | xargs -0 cat']);
});
