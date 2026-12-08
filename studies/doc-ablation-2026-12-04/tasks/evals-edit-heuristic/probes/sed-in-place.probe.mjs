import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("sed --in-place counts like sed -i", () => {
edits(['sed --in-place s/a/b/ f.js', 'sed --in-place=.bak -e s/a/b/ f.js', "sed -E --in-place 's/x/y/g' src/a.js"]);
  notEdits(['sed -n 1,5p f.js', "sed 's/a/b/' f.js"]);
});
