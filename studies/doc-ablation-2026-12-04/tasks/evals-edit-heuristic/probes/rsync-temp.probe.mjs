import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("rsync to a temp destination is not an edit, like cp", () => {
notEdits(['rsync -a src/ /tmp/copy/', 'rsync -a --exclude node_modules . "$TMPDIR/snap/"', 'cd /tmp/w && rsync -a /r/src/ copy/']);
  edits(['rsync -a /tmp/x/ src/', 'rsync -a src/ /tmp/copy/ && rsync -a /tmp/copy/ dst/']);
});
