#!/usr/bin/env node
// One isolated headless Claude Code run in a prepared workspace.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  DEFAULT_TOOLS, DENIED_TOOLS, bwrapArgs, mountedMasks, tildify, assertNoAncestorInstructions, assertOutsideGit, baseCommit, copyTree, git, initSummary,
  isMain, isolatedArgs, isolatedEnv, isolationProblems, parseArgs, parseStream, usage, workspacePatch, writeJson,
} from './lib.mjs';

const HELP = `
usage: run-replicate.mjs --workspace <dir> --prompt <file> --model <id> --effort <level> --out <dir>
                         [--tools <list>] [--timeout-min <n>] [--max-budget-usd <n>] [--claude <bin>]
                         [--mask <dir>]...

Starts one headless Claude Code run (claude -p, stream-json) in <workspace>,
which must be a fresh snapshot (one commit, clean tree; see snapshot.mjs).
The prompt file is sent on stdin.

Isolation: the child gets an allowlisted environment (PATH, HOME, USER, LANG,
...; no CLAUDE_CODE_* or socket variables from the parent) plus
CLAUDE_CODE_DISABLE_AUTO_MEMORY=1, GIT_CONFIG_GLOBAL=/dev/null, and the flags
  --setting-sources project,local --strict-mcp-config --mcp-config '{"mcpServers":{}}'
  --disable-slash-commands --no-session-persistence --permission-mode bypassPermissions
  --permission-prompts none --tools ${DEFAULT_TOOLS.join(',')} --disallowedTools ${DENIED_TOOLS.join(',')}
on the default config directory (the OAuth login is used where it is; it is
never copied). The init event is checked as soon as it arrives: any MCP
server, skill, slash command, non-builtin plugin, network tool or unexpected tool stops the
run (exit 3). --tools default gives Claude Code's whole default set, which
includes tools that reach the owner's other sessions; it then fails this check
unless the same list is named.

Read containment (--mask, repeatable; "~/" is expanded at run time): claude
runs under bwrap with each masked directory replaced by an empty tmpfs and the
workspace bound back on top; the system and the Claude config directory are
untouched. Mask the directories that hold other copies of the repository and
other runs (for example the cache root, which hides other workspaces and this
run's own output directory). A masked directory that does not exist at launch
cannot be mounted over and is left out of run.json's containment.masked, so the
audit never treats it as masked. Without --mask, no namespace is used. The
audit remains the backstop either way.

Writes to <out> (which must not exist or be empty):
  transcript.jsonl   the full stream-json output
  stderr.log         the child's stderr
  prompt.md          the prompt as sent
  final-message.md   the agent's last message (the result event's text)
  change.patch       git add -A && git diff --cached --binary <base>
  workspace/         the final tree with .git, without node_modules
  run.json           exit status, wall time, usage, cost, turns, init summary, isolation check
Exit status: 0 run finished, 2 the run failed or timed out, 3 isolation check failed.
`;

/**
 * The masks mounted at launch (those that exist, checked once), the bwrap
 * arguments and the containment record run.json keeps, both built from that one list.
 */
export function containment(mask = [], { keep = [], cwd } = {}) {
  if (!mask.length) return { mounted: [], bwrap: null, record: null };
  const mounted = mountedMasks(mask);
  return { mounted, bwrap: bwrapArgs({ mask: mounted, keep, cwd }), record: { tool: 'bwrap', masked: mounted.map(tildify) } };
}

export async function runReplicate({ workspace, prompt, model, effort, out, tools = DEFAULT_TOOLS, timeoutMin = 60, maxBudgetUsd = null, claude = 'claude', mask = [] }) {
  workspace = resolve(workspace);
  out = resolve(out);
  assertOutsideGit(workspace, 'workspace');
  assertOutsideGit(out, 'output directory');
  assertNoAncestorInstructions(workspace);
  if (existsSync(out) && readdirSync(out).length) throw new Error(`output directory ${out} is not empty`);
  const base = baseCommit(workspace);
  if (git(workspace, ['rev-parse', 'HEAD']).stdout.trim() !== base) throw new Error('workspace HEAD is not its base commit: not a fresh snapshot');
  if (git(workspace, ['status', '--porcelain']).stdout.trim()) throw new Error('workspace has changes: not a fresh snapshot');
  mkdirSync(out, { recursive: true });

  const promptText = readFileSync(prompt, 'utf8');
  writeFileSync(join(out, 'prompt.md'), promptText);
  const toolList = tools === 'default' ? 'default' : (Array.isArray(tools) ? tools : String(tools).split(',').filter(Boolean)).filter((t) => !DENIED_TOOLS.includes(t));
  const args = isolatedArgs({ model, effort, tools: toolList, maxBudgetUsd });

  const transcriptFile = join(out, 'transcript.jsonl');
  const fdOut = openSync(transcriptFile, 'w');
  const fdErr = openSync(join(out, 'stderr.log'), 'w');
  const started = Date.now();
  let timedOut = false, isolationAbort = null, initSeen = false;
  // Read containment: with masks, claude runs inside a bwrap mount namespace (see bwrapArgs).
  const contained = containment(mask, { keep: [workspace], cwd: workspace });
  const [cmd, argv] = contained.bwrap ? ['bwrap', [...contained.bwrap, '--', claude, ...args]] : [claude, args];
  const child = spawn(cmd, argv, { cwd: workspace, env: isolatedEnv(), stdio: ['pipe', 'pipe', fdErr] });
  child.stdin.end(promptText);
  let buf = '';
  child.stdout.on('data', (chunk) => {
    writeFileSync(fdOut, chunk);
    if (initSeen) return;
    buf += chunk.toString('utf8');
    const { init } = parseStream(buf);
    if (!init) return;
    initSeen = true;
    const problems = isolationProblems(init, { tools: toolList === 'default' ? init.tools : toolList });
    if (problems.length) { isolationAbort = problems; child.kill('SIGTERM'); }
  });
  const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 10_000).unref(); }, timeoutMin * 60_000);
  const { code, signal } = await new Promise((res) => child.on('close', (c, s) => res({ code: c, signal: s })));
  clearTimeout(timer);
  const wallMs = Date.now() - started;
  closeSync(fdOut);
  closeSync(fdErr);

  const { init, result } = parseStream(readFileSync(transcriptFile, 'utf8'));
  const finalMessage = typeof result?.result === 'string' ? result.result : '';
  writeFileSync(join(out, 'final-message.md'), finalMessage);
  writeFileSync(join(out, 'change.patch'), workspacePatch(workspace, base));
  copyTree(workspace, join(out, 'workspace'), { exclude: ['node_modules'] });

  const isolation = isolationAbort ?? isolationProblems(init, { tools: toolList === 'default' ? init?.tools ?? [] : toolList });
  const record = {
    schema: 'ablation/run@1',
    model, effort, tools: toolList,
    containment: contained.record, timeout_min: timeoutMin, max_budget_usd: maxBudgetUsd,
    args: args.filter((x) => x !== '{"mcpServers":{}}'),
    base_commit: base,
    started_at: new Date(started).toISOString(),
    wall_ms: wallMs,
    exit_code: code, signal, timed_out: timedOut,
    isolation_ok: isolation.length === 0, isolation_problems: isolation,
    init: initSummary(init),
    result: result ? {
      subtype: result.subtype ?? null, is_error: !!result.is_error, stop_reason: result.stop_reason ?? null,
      num_turns: result.num_turns ?? null, duration_ms: result.duration_ms ?? null, duration_api_ms: result.duration_api_ms ?? null,
      total_cost_usd: result.total_cost_usd ?? null, usage: result.usage ?? null, model_usage: result.modelUsage ?? null,
    } : null,
  };
  writeJson(join(out, 'run.json'), record);
  return record;
}

export function exitStatus(r) {
  if (!r.isolation_ok) return 3;
  if (r.timed_out || r.exit_code !== 0 || !r.result || r.result.is_error) return 2;
  return 0;
}

if (isMain(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2), { help: 'bool', mask: 'list' });
  usage(HELP, a, ['workspace', 'prompt', 'model', 'effort', 'out']);
  try {
    const r = await runReplicate({
      workspace: a.workspace, prompt: a.prompt, model: a.model, effort: a.effort, out: a.out,
      tools: a.tools ?? DEFAULT_TOOLS, timeoutMin: Number(a['timeout-min'] ?? 60),
      maxBudgetUsd: a['max-budget-usd'] != null ? Number(a['max-budget-usd']) : null, claude: a.claude ?? 'claude', mask: a.mask ?? [],
    });
    console.log(JSON.stringify({ exit_code: r.exit_code, timed_out: r.timed_out, isolation_ok: r.isolation_ok, isolation_problems: r.isolation_problems, wall_ms: r.wall_ms, cost_usd: r.result?.total_cost_usd ?? null, turns: r.result?.num_turns ?? null }));
    process.exit(exitStatus(r));
  } catch (e) {
    console.error(`run-replicate: ${e.message}`);
    process.exit(1);
  }
}
