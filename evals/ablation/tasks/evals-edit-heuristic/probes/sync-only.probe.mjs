import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("commandSyncOnly sees the new edits", () => {
assert.equal(commandSyncOnly('npm run config:sync && echo done 1> out.txt'), false);
  assert.equal(commandSyncOnly('npm run config:sync; time rm -f src/cache.json'), false);
  assert.equal(commandSyncOnly('npm run config:sync &> /tmp/sync.log'), true);
  assert.equal(commandSyncOnly('npm run config:sync 2>&1 &>/dev/null'), true);
});
