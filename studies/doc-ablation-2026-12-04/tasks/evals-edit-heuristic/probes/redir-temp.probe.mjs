import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("the new redirect forms follow the temp-path rule: temp targets are not edits, other targets are", () => {
notEdits(['npm test &> /tmp/t.log', 'node a.js 1> /tmp/o.txt', 'npm test &>> "$TMPDIR/log"', 'cd /tmp/w && node /r/a.js 1> out.txt']);
  edits(['npm test &> t.log', 'node a.js 1> o.txt', 'cd /tmp/w && cd /r/run && node a.js &> out.txt']);
});
