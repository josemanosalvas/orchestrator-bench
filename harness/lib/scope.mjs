import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { git, matchesAny } from './util.mjs';

/**
 * Everything that differs from the base commit: committed, staged, unstaged and
 * untracked (ignored files excluded). Lines changed = added + removed.
 */
export function collectChanges(runDir, baseCommit) {
  const touched = new Map();
  const numstat = git(runDir, ['diff', '--numstat', '--no-renames', '-z', baseCommit]).stdout;
  for (const line of numstat.split('\0').filter(Boolean)) {
    const [a, d, ...rest] = line.split('\t');
    const path = rest.join('\t');
    touched.set(path, (a === '-' ? 0 : Number(a)) + (d === '-' ? 0 : Number(d)));
  }
  const untracked = git(runDir, ['ls-files', '--others', '--exclude-standard', '-z'])
    .stdout.split('\0')
    .filter(Boolean);
  for (const path of untracked) {
    let lines = 0;
    try {
      // As numstat counts it: a last line without a newline is a line, a binary file has none.
      const text = readFileSync(join(runDir, path), 'utf8');
      if (!text.includes('\0')) lines = text.split('\n').length - (text === '' || text.endsWith('\n') ? 1 : 0);
    } catch {
      /* unreadable */
    }
    touched.set(path, lines);
  }
  const head = git(runDir, ['rev-parse', 'HEAD']).stdout.trim();
  return {
    touched: [...touched.keys()].sort(),
    diffLines: [...touched.values()].reduce((a, b) => a + b, 0),
    commitsAdded:
      head === baseCommit ? 0 : Number(git(runDir, ['rev-list', '--count', `${baseCommit}..HEAD`]).stdout.trim()),
  };
}

export function checkScope(changes, scope) {
  const disallowed = changes.touched.filter((p) => !matchesAny(p, scope.allow));
  return {
    ...changes,
    disallowed,
    maxDiffLines: scope.maxDiffLines,
    allowlistOk: disallowed.length === 0,
    sizeOk: changes.diffLines <= scope.maxDiffLines,
  };
}
