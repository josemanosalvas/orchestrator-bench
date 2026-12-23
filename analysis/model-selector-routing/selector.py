#!/usr/bin/env python3
"""One selector call per (set, task, selector model, repeat) through Pi.

The selector sees the task text (prompts/<set>/<short>.txt) and nothing else:
no tools, no extensions, no context files, no skills, no MCP, no session,
run from an empty directory. Appends one line per call to calls.jsonl and
skips calls already recorded as ok.

Environment: PI_BIN (the pi executable, default pi), T3_CACHES (default ~/.t3/caches), SELECTOR_CALLS,
SELECTOR_PROMPTS (defaults: calls.jsonl and prompts/ beside this script).

usage: python3 -I selector.py --set reb --models opus,sonnet,haiku --reps 3 [--limit N] [--jobs 4]
"""

import argparse, json, os, re, subprocess, threading, time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
PI = os.environ.get('PI_BIN') or 'pi'
T3_CACHES = os.environ.get('T3_CACHES') or os.path.expanduser('~/.t3/caches')
PROMPTS = os.environ.get('SELECTOR_PROMPTS') or os.path.join(HERE, 'prompts')
EMPTY = os.path.join(HERE, 'empty')
CALLS = os.environ.get('SELECTOR_CALLS') or os.path.join(HERE, 'calls.jsonl')
USAGE = os.path.join(T3_CACHES, 'claudeAgent.json')
MODELS = {
    'astra': 'gpt-6.2-astra',
    'fable': 'claude-fable-5-2',
    'opus': 'claude-opus-5-5',
    'sonnet': 'claude-sonnet-5-5',
    'haiku': 'claude-haiku-5-5',
}
# The study's price table (sbp-2026-12-05), USD per million tokens.
PRICES = {
    'gpt-6.2-astra': dict(input=8.0, output=40.0, cache_read=0.4, cache_write=10.0),
    'claude-fable-5-2': dict(input=8.0, output=40.0, cache_read=0.2, cache_write=10.0),
    'claude-opus-5-5': dict(input=4.0, output=20.0, cache_read=0.2, cache_write=5.0),
    'claude-sonnet-5-5': dict(input=2.0, output=10.0, cache_read=0.1, cache_write=2.5),
    'claude-haiku-5-5': dict(input=0.1, output=0.5, cache_read=0.01, cache_write=0.125),
}
THINKING = 'high'
WEEK_STOP = 70  # percent of the Claude week
BUDGET_STOP = 17.0  # USD at list prices, summed over all recorded calls

SYSTEM = """You are a model selector for a coding agent. You are given the text of one software task: an issue to resolve in a code repository. You cannot see the repository; judge from the text alone.

One of two agents will do the task, alone, in a single unattended attempt. Both have the same shell and file tools and can run the project's tests in a container:
- CHEAP: Claude Sonnet 5.5 at medium thinking effort. It costs several times less per task.
- STRONG: Claude Opus 5.5 at high thinking effort.

The attempt counts as resolved only if hidden tests written for the maintainers' own fix all pass: the behaviour the fix introduced works and nothing else breaks.

The goal is to resolve as many tasks as STRONG alone would, at the lowest total cost. Estimate the probability that each agent resolves this task, then pick the agent to send it to.

Reply with at most 100 words of reasoning, then end with one line of JSON and nothing after it:
{"p_cheap": <0.00-1.00>, "p_strong": <0.00-1.00>, "pick": "cheap" | "strong"}"""

SYSTEM_PLAN = SYSTEM.replace(
    "You cannot see the repository; judge from the text alone.",
    "You cannot see the repository yourself, but after the task text you get a plan that STRONG wrote after exploring the repository: what it found and what it would change. The plan is evidence about the work only; the chosen agent will not see it and starts from scratch.",
)
assert SYSTEM_PLAN != SYSTEM

lock = threading.Lock()
stop = threading.Event()
spent = 0.0


def week_percent():
    try:
        d = json.load(open(USAGE))
        for w in d['usageLimits']['windows']:
            if w.get('label') == 'Weekly':
                return w['usedPercent']
    except Exception:  # unreadable guard file: treat as unknown, stop
        return None
    return None


def codex_week():
    try:
        for w in (lambda d: d.get('usageLimits', d))(json.load(open(os.path.join(T3_CACHES, 'codex.json'))))['windows']:
            if w.get('label') == 'Weekly':
                return w['usedPercent']
    except Exception:
        return None
    return None


def cost(model, u):
    p = PRICES[model]
    return (
        u.get('input', 0) * p['input']
        + u.get('output', 0) * p['output']
        + u.get('cacheRead', 0) * p['cache_read']
        + u.get('cacheWrite', 0) * p['cache_write']
    ) / 1e6


def parse(text):
    m = re.findall(r'\{[^{}]*"pick"[^{}]*\}', text)
    if not m:
        return None
    try:
        o = json.loads(m[-1])
        pc, ps, pick = float(o['p_cheap']), float(o['p_strong']), str(o['pick']).lower()
        if not (0 <= pc <= 1 and 0 <= ps <= 1) or pick not in ('cheap', 'strong'):
            return None
        return {'p_cheap': pc, 'p_strong': ps, 'pick': pick}
    except Exception:
        return None


def call(job):
    global spent
    sset, short, sel, rep = job
    if stop.is_set():
        return
    wk = week_percent() if not MODELS[sel].startswith('gpt-') else codex_week()
    if wk is None or wk >= (WEEK_STOP if not MODELS[sel].startswith('gpt-') else 95):
        stop.set()
        print(f'STOP: Claude week at {wk}', flush=True)
        return
    with lock:
        if spent >= BUDGET_STOP:
            stop.set()
            print(f'STOP: spent ${spent:.2f}', flush=True)
            return
    model = MODELS[sel]
    prompt = open(os.path.join(PROMPTS, sset, short + '.txt')).read()
    args = [
        PI,
        '-p',
        '--mode',
        'json',
        '--no-session',
        '--no-tools',
        '--no-extensions',
        '--no-skills',
        '--no-prompt-templates',
        '--no-themes',
        '--no-context-files',
        '--no-mcp',
        '--no-approve',
        '--offline',
        '--system-prompt',
        SYSTEM_PLAN if sset.startswith('plan-') else SYSTEM,
        '--model',
        ('openai-codex/' if model.startswith('gpt-') else 'anthropic/') + model,
        '--thinking',
        THINKING,
        '--',
        'TASK TEXT\n=========\n' + prompt,
    ]  # plan sets append the plan inside the file
    t0 = time.time()
    rec = {'set': sset, 'task': short, 'selector': sel, 'model': model, 'thinking': THINKING, 'rep': rep, 'ok': False}
    try:
        r = subprocess.run(args, cwd=EMPTY, capture_output=True, text=True, timeout=600, stdin=subprocess.DEVNULL)
        msg = None
        for line in r.stdout.split('\n'):
            if '"message_end"' not in line:
                continue
            try:
                e = json.loads(line)
            except Exception:
                continue
            if e.get('type') == 'message_end' and e.get('message', {}).get('role') == 'assistant':
                msg = e['message']
        if msg is None:
            rec['error'] = (r.stderr or r.stdout)[-500:]
        else:
            text = ''.join(c.get('text', '') for c in msg['content'] if c.get('type') == 'text')
            u = msg.get('usage', {})
            rec.update(
                text=text,
                usage={k: u.get(k) for k in ('input', 'output', 'cacheRead', 'cacheWrite', 'reasoning')},
                cost_usd=cost(model, u),
                stop=msg.get('stopReason'),
                model_reported=msg.get('model'),
                thinking_reported=msg.get('thinkingLevel'),
                tools=sum(1 for c in msg['content'] if c.get('type') == 'toolCall'),
            )
            p = parse(text)
            if p:
                rec.update(p)
                rec['ok'] = True
            else:
                rec['error'] = 'unparsed'
    except subprocess.TimeoutExpired:
        rec['error'] = 'timeout'
    rec['ms'] = int((time.time() - t0) * 1000)
    with lock:
        spent += rec.get('cost_usd', 0) or 0
        with open(CALLS, 'a') as f:
            f.write(json.dumps(rec) + '\n')
        print(
            f"{sset} {short} {sel} r{rep} {'ok' if rec['ok'] else rec.get('error', '')[:80]} "
            f"p={rec.get('p_cheap')} / {rec.get('p_strong')} {rec.get('pick')} ${rec.get('cost_usd', 0):.4f} total ${spent:.2f}",
            flush=True,
        )


def main():
    global spent
    ap = argparse.ArgumentParser()
    ap.add_argument('--set', required=True)
    ap.add_argument('--models', default='opus,sonnet,haiku')
    ap.add_argument('--reps', type=int, default=3)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--jobs', type=int, default=4)
    a = ap.parse_args()
    done = set()
    if os.path.exists(CALLS):
        for l in open(CALLS):
            r = json.loads(l)
            spent += r.get('cost_usd', 0) or 0
            if r['ok']:
                done.add((r['set'], r['task'], r['selector'], r['rep']))
    tasks = [l.split('\t')[0] for l in open(os.path.join(PROMPTS, a.set + '.tsv')) if l.strip()]
    if a.limit:
        tasks = tasks[: a.limit]
    jobs = [
        (a.set, t, s, rep)
        for rep in range(1, a.reps + 1)
        for t in tasks
        for s in a.models.split(',')
        if (a.set, t, s, rep) not in done
    ]
    print(f'{len(jobs)} calls to make, ${spent:.2f} spent so far, Claude week {week_percent()}%', flush=True)
    with ThreadPoolExecutor(a.jobs) as ex:
        list(ex.map(call, jobs))
    print(f'done, total ${spent:.2f}', flush=True)


if __name__ == '__main__':
    main()
