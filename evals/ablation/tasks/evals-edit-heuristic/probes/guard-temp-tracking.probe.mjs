import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("literal temp path tracking is unchanged", () => {
notEdits(['mkdir -p /tmp/sim && cp src/a.js /tmp/sim/a.js', 'rm -f /tmp/sim/a.js', 'D="/tmp/y"; cp src/a.js ${D}/a.js', "S=/tmp/x/s; mkdir -p $S; sed 's/a/b/' /r/run/src/a.js > $S/a.mjs; cd $S && node a.mjs"]);
  edits(['mv /tmp/a src/a.js', 'S=src; echo x > $S/a.js', 'cd /tmp/x && cd /r/run && echo x > a.js', 'cd /tmp/x && echo x > ../../r/run/a.js', 'git stash && echo > /tmp/x']);
});
