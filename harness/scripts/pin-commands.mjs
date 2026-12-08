#!/usr/bin/env node
// Check or record the edit heuristic's verdicts on every shell command the repository holds.
//   node scripts/pin-commands.mjs --check     exit 1 and name every command whose verdict changed,
//                                             and every command added to or removed from the corpus
//   node scripts/pin-commands.mjs --update    rewrite test/golden/command-verdicts.json from the
//                                             heuristic's current answers, listing what changed
//
// The corpus and how it is gathered: lib/command-corpus.mjs. The verdicts are
// `commandMutates` and `commandSyncOnly` (lib/events.mjs). A changed verdict
// means a regrade of the published records could differ: --update is for a
// deliberate change to the heuristic, after the archived runs were regraded and
// compared with records/fixtures/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { VERDICTS_FILE, collectCommands, formatVerdicts, verdictProblems, verdicts } from '../lib/command-corpus.mjs';
import { parseArgs } from '../lib/util.mjs';

const a = parseArgs(process.argv.slice(2), { check: 'bool', update: 'bool', help: 'bool' });
if (a.help || a.check === a.update) {
  console.error('usage: pin-commands.mjs --check | --update');
  process.exit(a.help ? 0 : 64);
}
const corpus = collectCommands();
const { messages, changed } = verdictProblems({ corpus });
if (a.check) {
  for (const m of messages) console.error(m);
  if (messages.length) process.exit(1);
  console.log(`${corpus.size} command verdicts match ${VERDICTS_FILE}`);
  process.exit(0);
}
for (const m of messages) console.log(m);
mkdirSync(dirname(VERDICTS_FILE), { recursive: true });
writeFileSync(VERDICTS_FILE, formatVerdicts(verdicts(corpus.keys())));
console.log(`${corpus.size} command verdict(s) written to ${VERDICTS_FILE}${changed.length ? `; ${changed.length} changed` : ''}`);
