"""Run the council: one fresh T3 thread per (set, order, judge), whole set in the prompt.
Usage: python3 <this directory>/run_full.py [--sets s01,s02] [--judges opus,sol,neon] [--par opus=3,sol=2,neon=3]
State: key/full.json. Safe to re-run: finished judgements are skipped."""

import sys, json, os, subprocess, threading, secrets, time, re, sqlite3
import os as _os

sys.path[:0] = [
    _os.path.dirname(_os.path.abspath(__file__)),
    _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))),
]
from inline import prompt
from verdict import parse
from collect import items
import paths

REPO = paths.JUDGE_CWD
TARGET = {
    'opus': ('claudeAgent', 'claude-opus-5-5', 'effort=high'),
    'sol': ('codex', 'gpt-6.2-sol', 'reasoningEffort=high'),
    'neon': ('antigravity', 'gemini-4-neon', 'thought_level=high'),
}
MAN = 'key/full.json'
lock = threading.Lock()


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


LIMIT = 118000


def split(text):
    """T3 caps a message at 120,000 characters. A longer prompt goes as two messages, cut between patches."""
    if len(text) <= LIMIT:
        return [text]
    from inline import PRE

    cuts = [m.start() for m in re.finditer(r'\n\n<patch label', text)]
    c = min(cuts, key=lambda c: abs(c - len(text) / 2))
    note1 = 'The material is too long for one message, so it comes in two. This is part 1 of 2. Reply to this part with only the word READY, and do not start the review until part 2 arrives.\n\n'
    p1 = PRE + note1 + text[len(PRE) : c] + '\n'
    p2 = (
        'Part 2 of 2. With this you have everything: the instructions, task and reference fix came in part 1, and the remaining candidate patches follow.\n'
        + text[c:]
    )
    assert len(p1) <= LIMIT + 1500 and len(p2) <= LIMIT + 1500, (len(p1), len(p2))
    return [p1, p2]


def tool_items(thread):
    bad = []
    for typ, status, pj in items(thread):
        if typ in ('user_message', 'reasoning', 'assistant_message', 'checkpoint'):
            continue
        p = json.loads(pj) if pj else {}
        if 'native-item:workspace-preparation' in (p.get('id') or '') and not p.get('nativeItemRef'):
            continue
        desc = p.get('input') if isinstance(p.get('input'), str) else json.dumps([p.get('toolName'), p.get('input')])
        bad.append([typ, (desc or '')[:300]])
    return bad


def usage(thread):
    c = sqlite3.connect(f"file:{paths.T3_STATE_DB}?mode=ro", uri=True, timeout=30)
    tot = {}
    for (pj,) in c.execute(
        'select payload_json from orchestration_v2_projection_provider_turns where thread_id=?', (thread,)
    ):
        m = re.search(r'"turnTokenUsage":(\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})', pj or '')
        if m:
            t = json.loads(m.group(1))
            for k in ('inputTokens', 'cachedInputTokens', 'cacheCreationTokens', 'outputTokens', 'reasoningTokens'):
                tot[k] = tot.get(k, 0) + (t.get(k) or 0)
    c.close()
    return tot


def save(man):
    tmp = MAN + '.tmp'
    json.dump(man, open(tmp, 'w'), indent=1)
    os.replace(tmp, MAN)


def one(man, k):
    e = man[k]
    text, labels = prompt(e['set'], e['order'])
    prov, model, opt = TARGET[e['judge']]
    h = secrets.token_hex(4)
    base = ['--wait', '--json']
    parts = split(text)
    try:
        r = subprocess.run(
            [
                paths.T3_BIN,
                'thread',
                'start',
                '--title',
                f'review {h}',
                '--provider',
                prov,
                '--model',
                model,
                '--option',
                opt,
            ]
            + base
            + ['.', '-'],
            input=parts[0],
            capture_output=True,
            text=True,
            cwd=REPO,
            timeout=1500,
        )
        rc = r.returncode
        out = r.stdout
        err = r.stderr[-600:]
        for extra in parts[1:]:
            if rc != 0:
                break
            tid = json.loads(out)['threadId']
            r = subprocess.run(
                [paths.T3_BIN, 'thread', 'send'] + base + [tid, '-'],
                input=extra,
                capture_output=True,
                text=True,
                cwd=REPO,
                timeout=1500,
            )
            rc = r.returncode
            err = r.stderr[-600:]
            d2 = json.loads(r.stdout) if r.stdout.strip().startswith('{') else {}
            d2.setdefault('threadId', tid)
            out = json.dumps(d2)
    except subprocess.TimeoutExpired:
        rc = -9
        out = ''
        err = 'timeout'
    att = {
        'h': h,
        'rc': rc,
        'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'protocol': 'inline' if len(parts) == 1 else 'inline-2',
    }
    try:
        d = json.loads(out)
    except Exception:
        d = {}
    att['threadId'] = d.get('threadId')
    att['status'] = d.get('status')
    ok = False
    fail = False
    if rc == 0 and d.get('status') == 'completed' and d.get('reply'):
        time.sleep(1.5)
        att['tools'] = tool_items(d['threadId'])
        att['usage'] = usage(d['threadId'])
        parsed, note = parse(d['reply'], labels)
        att['note'] = note
        att['reply'] = d['reply']
        ok = bool(parsed) and not att['tools']
        if att['tools']:
            att['note'] = 'tool call: discarded'
    else:
        fail = True
        att['note'] = f'run failed rc={rc}'
        att['err'] = err or out[-600:]
    with lock:
        e.setdefault('attempts', []).append(att)
        if ok:
            e['done'] = True
        save(man)
        print(
            time.strftime('%H:%M:%S'),
            k,
            h,
            'OK' if ok else 'XX',
            att['note'],
            att.get('usage', {}).get('inputTokens'),
            flush=True,
        )
    return ok, fail


def worker(man, judge, queue, state):
    while True:
        with lock:
            if state['stop'] or not queue:
                return
            k = queue.pop(0)
        ok, fail = one(man, k)
        with lock:
            state['consec'] = state['consec'] + 1 if fail else 0
            if state['consec'] >= 3:
                state['stop'] = True
                print('STOP', judge, 'three runs failed in a row', flush=True)
            if (
                not ok
                and not fail
                and sum(not a.get('note', '').startswith('run failed') for a in man[k]['attempts']) < 3
            ):
                queue.append(k)  # bad format or tool use: repeat, at most 3 tries


if __name__ == '__main__':
    man = json.load(open(MAN))
    sets = arg('--sets', None)
    judges = arg('--judges', 'opus,sol,neon').split(',')
    par = dict(x.split('=') for x in arg('--par', 'opus=3,sol=2,neon=3').split(','))
    ths = []
    for j in judges:
        q = [
            k
            for k, e in sorted(man.items())
            if e['judge'] == j
            and not e.get('done')
            and sum(not a.get('note', '').startswith('run failed') for a in e.get('attempts', [])) < 3
            and (not sets or e['set'] in sets.split(','))
        ]
        st = {'stop': False, 'consec': 0}
        print(j, 'queued', len(q), flush=True)
        for _ in range(int(par.get(j, 1))):
            t = threading.Thread(target=worker, args=(man, j, q, st))
            t.start()
            ths.append(t)
    for t in ths:
        t.join()
    print('done:', sum(bool(e.get('done')) for e in man.values()), 'of', len(man), flush=True)
