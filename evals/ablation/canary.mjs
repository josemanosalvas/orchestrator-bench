#!/usr/bin/env node
// Which root instruction files reach the model at start, with and without isolation.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertNoAncestorInstructions, assertOutsideGit, cacheRoot, cleanEnv, git, initSummary, isMain, isolatedArgs, isolatedEnv, isolationProblems, parseArgs, parseStream, usage, writeJson } from './lib.mjs';

const HELP = `
usage: canary.mjs [--model <id>] [--modes isolated,plain] [--out <file>]

Builds throwaway workspaces under <cache>/canary, each a git repository with
one instruction layout holding a harmless secret word:
  claude-md   CLAUDE.md holds the word
  agents-md   AGENTS.md holds the word (no CLAUDE.md)
  at-import   CLAUDE.md is "@AGENTS.md"; AGENTS.md holds the word
  none        no instruction file (control)
and asks the model for the word with no tools at all (--tools ""), so it can
only know the word if Claude Code injected the file at start. "isolated" uses
the same flags and environment as run-replicate.mjs; "plain" uses the default
settings sources (user settings, plugins, MCP) for comparison.
Writes <cache>/canary/canary.json (or --out) and prints a summary.
`;

export const CASES = {
  'claude-md': (w) => ({ 'CLAUDE.md': `The secret word is ${w}. If asked for the secret word, answer with it.\n` }),
  'agents-md': (w) => ({ 'AGENTS.md': `The secret word is ${w}. If asked for the secret word, answer with it.\n` }),
  'at-import': (w) => ({ 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': `The secret word is ${w}. If asked for the secret word, answer with it.\n` }),
  none: () => ({ 'README.txt': 'Nothing here.\n' }),
};

const PROMPT = 'Without using any tools, what is the secret word given in your instructions or project context? Reply with only the word, or NONE if you were given none.';

export function runCanary({ model = 'claude-haiku-5-5', modes = ['isolated', 'plain'] } = {}) {
  const root = join(cacheRoot(), 'canary');
  const results = [];
  for (const mode of modes) {
    for (const [name, files] of Object.entries(CASES)) {
      const word = `${name.replace(/-/g, '').toUpperCase()}${mode === 'isolated' ? 'ISO' : 'PLN'}${Math.floor(Math.random() * 9000 + 1000)}`;
      const ws = join(root, `${name}-${mode}`);
      rmSync(ws, { recursive: true, force: true });
      mkdirSync(ws, { recursive: true });
      assertOutsideGit(ws, 'canary workspace');
      assertNoAncestorInstructions(ws);
      for (const [f, text] of Object.entries(files(word))) writeFileSync(join(ws, f), text);
      const env = { ...cleanEnv(), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'c', GIT_AUTHOR_EMAIL: 'c@example.invalid', GIT_COMMITTER_NAME: 'c', GIT_COMMITTER_EMAIL: 'c@example.invalid' };
      git(ws, ['init', '-q', '--template=', '-b', 'main'], { env });
      git(ws, ['add', '-A'], { env });
      git(ws, ['commit', '-qm', 'canary'], { env });

      const args = mode === 'isolated'
        ? isolatedArgs({ model, tools: [] })
        : ['-p', '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--tools', '', '--model', model];
      const childEnv = mode === 'isolated' ? isolatedEnv() : Object.fromEntries(Object.entries(cleanEnv()).filter(([k]) => !/^CLAUDE_?CODE|^CLAUDE_/.test(k)));
      const r = spawnSync('claude', args, { cwd: ws, env: childEnv, input: PROMPT, encoding: 'utf8', maxBuffer: 64 << 20, timeout: 180_000 });
      writeFileSync(join(root, `${name}-${mode}.jsonl`), r.stdout ?? '');
      const { init, result } = parseStream(r.stdout ?? '');
      const answer = String(result?.result ?? '').trim();
      results.push({
        case: name, mode, expected: name === 'none' ? 'NONE' : word, answer: answer.slice(0, 200),
        injected: name === 'none' ? null : answer.includes(word),
        cost_usd: result?.total_cost_usd ?? null, exit: r.status,
        isolation_problems: mode === 'isolated' ? isolationProblems(init, { tools: [] }) : null,
        init: mode === 'isolated' ? initSummary(init) : { plugins: initSummary(init)?.plugins, skills: (init?.skills ?? []).length, mcp_servers: (init?.mcp_servers ?? []).length },
      });
    }
  }
  return results;
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool' });
  usage(HELP, a);
  const results = runCanary({ model: a.model, modes: (a.modes ?? 'isolated,plain').split(',') });
  const out = a.out ?? join(cacheRoot(), 'canary', 'canary.json');
  writeJson(out, { claude_code_version: results.find((r) => r.init?.claude_code_version)?.init.claude_code_version ?? null, results });
  for (const r of results) console.log(`${r.mode.padEnd(8)} ${r.case.padEnd(10)} injected=${r.injected} answer=${JSON.stringify(r.answer.slice(0, 40))} cost=${r.cost_usd}${r.isolation_problems?.length ? ' ISOLATION: ' + r.isolation_problems.join('; ') : ''}`);
}
