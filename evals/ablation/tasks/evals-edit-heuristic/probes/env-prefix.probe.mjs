import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("env prefixes (options, assignments) are seen through", () => {
edits(['env FOO=1 rm -rf build', 'env -i rm x', 'env FOO=1 BAR=2 cp a src/b.js', 'env NODE_ENV=test touch src/x.js']);
  notEdits(['env', 'env CI=1 npm test', 'env NODE_ENV=test node --test', 'env | grep PATH']);
});
