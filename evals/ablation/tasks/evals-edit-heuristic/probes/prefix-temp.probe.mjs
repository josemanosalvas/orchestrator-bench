import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("a prefixed command keeps the temp-path rules", () => {
notEdits(['time rm -rf /tmp/x', 'env cp src/a.js /tmp/a.js', 'time mkdir -p "$TMPDIR/sim"', 'env A=1 rm -f /tmp/sim/a.js']);
  edits(['env A=1 cp /tmp/a src/a.js', 'time mv /tmp/a src/a.js', 'time rm src/a.js /tmp/b']);
});
