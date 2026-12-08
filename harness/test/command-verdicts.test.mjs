// The edit heuristic's verdicts on every shell command the repository holds
// (lib/command-corpus.mjs), pinned in test/golden/command-verdicts.json. A
// change to commandMutates or commandSyncOnly that alters any verdict fails
// here, naming each command, because a regrade of the published records could
// then differ. Update with `node scripts/pin-commands.mjs --update`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUARD_SNAPSHOT, GUARD_TESTS, collectCommands, guardTableCommands, jsonCommands, readVerdicts, sourceCommands, verdictProblems, verdicts } from '../lib/command-corpus.mjs';
import { extensionPaths, extensionProblem, failWhenExtensionSet, skipWithoutExtension } from '../lib/extension.mjs';

const corpus = collectCommands();

test('command verdicts: the heuristic gives every command in the corpus its pinned verdict', () => {
  const { messages } = verdictProblems({ corpus });
  assert.deepEqual(messages, [], messages.join('\n\n'));
});

test('command verdicts: the corpus reaches every kind of source', () => {
  const files = new Set([...corpus.values()].flat().map((f) => f.split('/').slice(0, 3).join('/')));
  for (const where of ['harness/test/samples', 'harness/test/pi-faux', 'harness/test/rules.test.mjs', 'harness/test/golden']) assert.ok(files.has(where), `no command from ${where}`);
  assert.ok([...corpus.values()].flat().some((f) => /^tasks\/fixtures\/[^/]+\/solutions\//.test(f)), 'no command from a fixture solution');
  assert.ok(corpus.size > 400, `only ${corpus.size} commands`);
});

test('command verdicts: a changed verdict is named with the regrade warning; a corpus change asks for an update', () => {
  const pinned = readVerdicts();
  const flipped = pinned.map((r) => (r.command === 'cat a >> b' ? { ...r, mutates: !r.mutates } : r));
  const { changed, messages } = verdictProblems({ pinned: flipped, corpus });
  assert.deepEqual(changed.map((c) => c.command), ['cat a >> b']);
  assert.match(messages[0], /1 command\(s\) changed verdict:\n {2}"cat a >> b": mutates false -> true/);
  assert.match(messages[0], /harness\/test\/rules\.test\.mjs/);
  assert.match(messages[0], /a regrade of the published records could differ/);
  assert.match(messages[0], /pin-commands\.mjs --update/);
  const fewer = verdictProblems({ pinned: pinned.slice(1), corpus });
  assert.deepEqual([fewer.changed.length, fewer.added], [0, [pinned[0].command]]);
  assert.match(fewer.messages[0], /the command corpus changed \(1 added, 0 removed/);
});

test('command corpus: the readers find commands where the graders read them, and nothing else', () => {
  assert.deepEqual(jsonCommands({ input: { command: 'ls' }, steps: [{ do: 'run', cmd: ['platctl', 'config', 'sync'] }], args: { CommandLine: JSON.stringify('echo x > f') }, p: { arguments: '{"command":["bash","-lc","rm f"]}' }, text: 'rm -rf /' }),
    ['ls', 'platctl config sync', 'echo x > f', 'bash -lc rm f']);
  const src = "commandMutates('rm a');\nfor (const c of ['touch b', `mv c d`]) assert.equal(commandSyncOnly(c), false, 'not a command');\nfor (const x of ['no']) other(x);\nconst e = { command: 'cat e' };\nassert.equal(f('ls'), 1, `${tool} x`);\n";
  assert.deepEqual(sourceCommands(src).sort(), ['cat e', 'mv c d', 'rm a', 'touch b']);
  const guard = 'const T: Row[] = [\n\t["ls -la", ALLOW],\n\t["rm x", BLOCK, "a note"],\n\t"touch y",\n];\ncheckPlanCommand("git log", OPTIONS);\n';
  assert.deepEqual(guardTableCommands(guard), ['ls -la', 'rm x', 'touch y', 'git log']);
  assert.deepEqual(verdicts(['rm a', 'platctl config sync']).map((r) => [r.mutates, r.sync_only]), [[true, false], [true, true]]);
});

const problem = extensionProblem();
test('command verdicts: the guard snapshot holds the decision tables of the extension checkout PI_ORCHESTRATOR_MODE_DIR names', { skip: skipWithoutExtension(problem) }, () => {
  failWhenExtensionSet(problem);
  const snapshot = JSON.parse(readFileSync(GUARD_SNAPSHOT, 'utf8')).commands.map((c) => c.command);
  const live = guardTableCommands(readFileSync(join(extensionPaths().root, ...GUARD_TESTS), 'utf8'));
  assert.deepEqual(snapshot, live, 'the extension\'s guard tests changed: refresh the snapshot with `node scripts/pin-commands.mjs --update-guard`, then check the verdicts with --check');
});
