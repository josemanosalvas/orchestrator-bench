import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandMutates, commandSyncOnly } from '../lib/events.mjs';

const edits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), true, `should be an edit: ${c}`); };
const notEdits = (cmds) => { for (const c of cmds) assert.equal(commandMutates(c), false, `should not be an edit: ${c}`); };

test("existing redirect and inline-script behaviour is unchanged", () => {
edits(['echo x > a.txt', 'cat a >> b', 'echo x >out.txt', 'node -e "x" > out.txt', 'cat > /tmp/a <<EOF\nx\nEOF\ncp /tmp/a src/a.js']);
  notEdits(['npm test 2>&1', 'ls > /dev/null', 'npm test 2>&1 | tee /tmp/t.log', 'echo x >> "$TMPDIR/log"', "node -e 'xs.map(([a,b])=>{return a})'", `node --input-type=module -e 'const r = [1, 2].map((x) => {t=x; return x >= 1});'`, 'cat a.js | grep x']);
});
