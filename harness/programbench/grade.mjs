// Grade a submission with the benchmark's own grader (`programbench eval`, run
// through uvx from the benchmark repository at the commit of the local checkout,
// so grader and task list agree) and score its eval.json with the benchmark's
// own rules (score.py, run in the grader's environment).
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { cleanEnv, sh } from '../lib/util.mjs';
import { hitTimeout } from '../swebench/replay.mjs';
import { benchRoot, commitOf, pbHome } from './tasks.mjs';

/** A uvx `--from` requirement to use instead of the repository at the checkout's commit. */
export const GRADER_ENV = 'PLAN_EXECUTE_PB_GRADER';
export const GRADER_REPO = 'https://github.com/facebookresearch/ProgramBench';
/** The grader's default CPU count per container, lowered to what this machine has. */
export const defaultEvalCpus = () => Math.min(10, cpus().length);

const SCORE_SCRIPT = fileURLToPath(new URL('./score.py', import.meta.url));

/** What uvx installs the grader from. */
export function graderSpec(env = process.env) {
  if (env[GRADER_ENV]) return env[GRADER_ENV];
  const commit = commitOf(benchRoot(env));
  if (!commit) throw new Error(`no commit for the ProgramBench checkout at ${benchRoot(env)}`);
  return `git+${GRADER_REPO}@${commit}`;
}
// The grader downloads the hidden tests through the Hugging Face cache: keep them under the benchmark home.
const graderEnv = (env) => cleanEnv({ HF_HOME: join(pbHome(env), 'hf') });

/** Score an eval.json: `{ tests, passed, score, by_status, error_code, ... }` (see score.py). */
export function scoreEval({ evalJson, taskId, uvx = 'uvx', env = process.env }) {
  const r = sh(uvx, ['--from', graderSpec(env), 'python', '-I', SCORE_SCRIPT, evalJson, taskId], {
    env: graderEnv(env),
  });
  if (r.code !== 0) throw new Error(`scoring ${taskId} failed (${r.code}): ${r.stderr.trim().slice(-500)}`);
  return JSON.parse(r.stdout);
}

/**
 * True when gradeSubmission's result is not a grade: the grader wrote no result
 * and was not stopped by its time limit. A submission it could not build or run
 * has a result with an error code.
 */
export const graderDidNotRun = (g) => g.score == null && !g.timed_out;

/**
 * @param {object} p
 * @param {object} p.task        from loadTask
 * @param {string} p.submission  submission.tar.gz
 * @param {string} p.dir         the grader's run directory (created; the eval.json and the grader's output stay there)
 * @param {number} [p.evalCpus]  CPUs per grading container (also the number of parallel test workers)
 * @returns {{ score: object|null, error: string|null, grader_exit: number|null, duration_ms: number, timed_out: boolean }}
 */
export function gradeSubmission({
  task,
  submission,
  dir,
  evalCpus = defaultEvalCpus(),
  timeoutSec = 4 * 3600,
  uvx = 'uvx',
  env = process.env,
}) {
  const inst = join(dir, task.id);
  const evalJson = join(inst, `${task.id}.eval.json`);
  mkdirSync(inst, { recursive: true });
  rmSync(evalJson, { force: true });
  const archive = join(inst, 'submission.tar.gz');
  if (resolve(submission) !== resolve(archive)) copyFileSync(submission, archive);
  const started = Date.now();
  const r = sh(
    'timeout',
    [
      '--kill-after=30',
      String(timeoutSec),
      uvx,
      '--from',
      graderSpec(env),
      'programbench',
      'eval',
      dir,
      '--filter',
      `^${task.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      '--docker-cpus',
      String(evalCpus),
      '--force',
    ],
    { env: graderEnv(env) },
  );
  const duration = Date.now() - started;
  writeFileSync(join(dir, 'grader.log'), `${r.stdout}\n${r.stderr}`);
  const timedOut = hitTimeout(r, duration, timeoutSec);
  const out = { score: null, error: null, grader_exit: r.code, duration_ms: duration, timed_out: timedOut };
  if (!existsSync(evalJson))
    return { ...out, error: timedOut ? 'the grader timed out' : 'the grader wrote no eval.json' };
  try {
    out.score = scoreEval({ evalJson, taskId: task.id, uvx, env });
  } catch (e) {
    out.error = e.message;
  }
  return out;
}
