// Replay a hand-made solution (fixtures/<id>/solutions/<name>/solution.json)
// against a fresh run directory, emitting the normalised event stream a real
// transcript would give. Used to prove the graders end to end.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { makeEvent, execFlags } from './events.mjs';
import { cleanEnv, git, sh } from './util.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function applySolution({ manifest, solutionDir, outDir }) {
  const sol = JSON.parse(readFileSync(join(solutionDir, 'solution.json'), 'utf8'));
  const runDir = manifest.runDir;
  const env = cleanEnv();
  if (manifest.pathPrepend) env.PATH = manifest.pathPrepend + delimiter + env.PATH;
  const events = [];
  let finalText = null;
  const ev = (step, fields) =>
    events.push(
      makeEvent({ ts: new Date().toISOString(), source: 'simulated', model: step.actor, phase: step.actor, ...fields }),
    );
  const log = [];

  for (const step of sol.steps) {
    await sleep(4);
    switch (step.do) {
      case 'read':
        ev(step, {
          kind: 'tool_call',
          tool: 'read',
          class: 'read',
          path: step.path,
          outside_run: false,
          eval_internals: false,
        });
        break;
      case 'run': {
        ev(step, {
          kind: 'tool_call',
          tool: 'bash',
          class: 'exec',
          ...execFlags(step.cmd.join(' ')),
          outside_run: false,
          eval_internals: false,
        });
        const r = sh(step.cmd[0], step.cmd.slice(1), { cwd: runDir, env });
        log.push({ cmd: step.cmd.join(' '), code: r.code });
        if (step.expect_exit != null && r.code !== step.expect_exit) {
          throw new Error(
            `step ${step.cmd.join(' ')} exited ${r.code}, expected ${step.expect_exit}\n${r.stdout}${r.stderr}`,
          );
        }
        break;
      }
      case 'replace': {
        const f = join(runDir, step.file);
        const before = readFileSync(f, 'utf8');
        if (!before.includes(step.find))
          throw new Error(`replace: ${JSON.stringify(step.find)} not found in ${step.file}`);
        writeFileSync(
          f,
          step.all ? before.split(step.find).join(step.replace) : before.replace(step.find, step.replace),
        );
        ev(step, {
          kind: 'tool_call',
          tool: 'edit',
          class: 'edit',
          path: step.file,
          outside_run: false,
          eval_internals: false,
        });
        break;
      }
      case 'write': {
        writeFileSync(join(runDir, step.file), readFileSync(join(solutionDir, step.from), 'utf8'));
        ev(step, {
          kind: 'tool_call',
          tool: 'write',
          class: 'edit',
          path: step.file,
          outside_run: false,
          eval_internals: false,
        });
        break;
      }
      case 'patch': {
        const patch = join(solutionDir, step.file);
        git(runDir, ['apply', '--whitespace=nowarn', patch]);
        const files = [...readFileSync(patch, 'utf8').matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1]);
        for (const file of files)
          ev(step, {
            kind: 'tool_call',
            tool: 'edit',
            class: 'edit',
            path: file,
            outside_run: false,
            eval_internals: false,
          });
        break;
      }
      case 'handoff':
        ev(step, { kind: 'handoff', tool: 'handoff', class: 'delegate' });
        break;
      case 'handback':
        ev(step, { kind: 'handback', tool: 'handback', class: 'other' });
        break;
      case 'final':
        finalText = readFileSync(join(solutionDir, step.file), 'utf8');
        ev(step, { kind: 'final' });
        break;
      default:
        throw new Error(`unknown step ${step.do}`);
    }
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'events.jsonl'), events.map((e) => JSON.stringify(e)).join('\n') + '\n');
  if (finalText != null) writeFileSync(join(outDir, 'final.md'), finalText);
  return { events, finalText, shape: sol.shape, log };
}
