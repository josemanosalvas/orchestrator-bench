import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("writes through mktemp paths still count as edits (and the TMPDIR-named miss is unchanged)", () => {
edits(['d=$(mktemp -d); echo x > $d/a', 'w=$(mktemp -d) && cp src/q.js "$w/q.mjs" && node $w/run.mjs; rm -rf $w', 'echo x > $(mktemp)']);
  notEdits(['TMPDIR=$(mktemp -d); echo x > $TMPDIR/a']);
});
