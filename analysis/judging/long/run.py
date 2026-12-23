"""Run one council round: one fresh T3 thread per (set, judge), the whole set in the prompt.
Usage: python3 <this directory>/run.py <round> [--judges opus,sol] [--par opus=2,sol=2] [--sets a,b]
State: key/<round>-run.json. Safe to re-run: finished judgements are skipped."""

import sys, json, os, subprocess, threading, secrets, time, re, sqlite3
import os as _os

sys.path[:0] = [
    _os.path.dirname(_os.path.abspath(__file__)),
    _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))),
]
from rubric import PRE, HEAD, POST, CRIT
import paths

REPO = paths.JUDGE_CWD
DB = paths.T3_STATE_DB
TARGET = {
    'opus': ('claudeAgent', 'claude-opus-5-5', 'effort=high'),
    'sol': ('codex', 'gpt-6.2-sol', 'reasoningEffort=high'),
    'neon': ('antigravity', 'gemini-4-neon', 'thought_level=high'),
}
LIMIT = 116000
SOL_STOP = float(os.environ.get('SOL_STOP', '89'))
lock = threading.Lock()


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def prompt(rnd, sid):
    labels = sorted(json.load(open(f'key/{rnd}-key.json'))['sets'][sid]['labels'])
    return PRE + HEAD.format(n=len(labels), labels=', '.join(labels)) + open(f'sets/{sid}.txt').read() + POST, labels


def split(text):
    """T3 caps a message at 120,000 characters. A longer prompt goes as several messages, cut between patches."""
    if len(text) <= LIMIT:
        return [text]
    cuts = [m.start() for m in re.finditer(r'\n\n<patch label', text)] + [len(text)]
    chunks = []
    start = 0
    prev = None
    for c in cuts:
        if c - start > LIMIT - 600 and prev is not None and prev > start:
            chunks.append(text[start:prev])
            start = prev
        prev = c
    chunks.append(text[start:])
    n = len(chunks)
    parts = []
    for i, ch in enumerate(chunks):
        if i == 0:
            note = f'The material is too long for one message, so it comes in {n}. This is part 1 of {n}. Reply to every part before the last with only the word READY, and do not start the review until part {n} has arrived.\n\n'
            parts.append(PRE + note + ch[len(PRE) :] + '\n')
        elif i < n - 1:
            parts.append(
                f'Part {i + 1} of {n}. More candidate patches follow. Reply with only the word READY.\n' + ch + '\n'
            )
        else:
            parts.append(
                f'Part {n} of {n}. With this you have everything: the instructions and task came in part 1, and the remaining candidate patches follow.\n'
                + ch
            )
    assert all(len(p) <= 120000 for p in parts), [len(p) for p in parts]
    return parts


def items(thread):
    c = sqlite3.connect(f'file:{DB}?mode=ro', uri=True, timeout=30)
    rows = c.execute(
        "select i.type,i.status,i.payload_json from orchestration_v2_projection_turn_items i join orchestration_v2_turn_item_positions p on p.turn_item_id=i.turn_item_id and p.thread_id=i.thread_id where i.thread_id=? order by p.ordinal",
        (thread,),
    ).fetchall()
    c.close()
    return rows


def tool_items(thread):
    bad = []
    for typ, status, pj in items(thread):
        if typ in ('user_message', 'reasoning', 'assistant_message', 'checkpoint', 'system_notice'):
            continue
        p = json.loads(pj) if pj else {}
        if 'native-item:workspace-preparation' in (p.get('id') or '') and not p.get('nativeItemRef'):
            continue
        desc = p.get('input') if isinstance(p.get('input'), str) else json.dumps([p.get('toolName'), p.get('input')])
        bad.append([typ, (desc or '')[:300]])
    return bad


def usage(thread):
    c = sqlite3.connect(f'file:{DB}?mode=ro', uri=True, timeout=30)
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


def parse(reply, labels):
    if not reply:
        return None, 'no reply'
    t = reply.strip()
    m = re.search(r'\{.*\}', t, re.S)
    if not m:
        return None, 'no JSON'
    try:
        d = json.loads(m.group(0))
    except Exception as e:
        return None, f'bad JSON: {e}'
    sc = d.get('scores', {})
    rk = d.get('ranking', [])
    if sorted(sc) != labels:
        return None, f'labels {sorted(sc)}'
    if sorted(rk) != labels:
        return None, f'ranking {rk}'
    for L in labels:
        for c in CRIT:
            if not isinstance(sc[L].get(c), int) or not 0 <= sc[L][c] <= 10:
                return None, f'{L}.{c}={sc[L].get(c)}'
        if not sc[L].get('reason'):
            return None, f'{L} no reason'
    return d, 'ok' if m.group(0) == t else 'ok (extra text)'


def save(man, path):
    tmp = path + '.tmp'
    json.dump(man, open(tmp, 'w'), indent=1)
    os.replace(tmp, path)


def one(rnd, man, path, k):
    e = man[k]
    text, labels = prompt(rnd, e['set'])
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
            timeout=1800,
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
                timeout=1800,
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
    att = {'h': h, 'rc': rc, 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'parts': len(parts)}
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
        save(man, path)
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


def sol_week():
    """Live ChatGPT weekly usage: the newest rate_limits entry codex wrote to its session files."""
    import glob

    fs = sorted(
        glob.glob(
            os.path.join(os.environ.get('CODEX_HOME') or os.path.expanduser('~/.codex'), 'sessions', '**', '*.jsonl'),
            recursive=True,
        ),
        key=os.path.getmtime,
    )[-8:]
    best = None
    for f in reversed(fs):
        ms = re.findall(r'"secondary":\{"used_percent":([0-9.]+)', open(f, errors='replace').read())
        if ms:
            best = float(ms[-1])
            break
    return best


def tries(e):
    return sum(not a.get('note', '').startswith('run failed') for a in e.get('attempts', []))


def worker(rnd, man, path, judge, queue, state):
    while True:
        with lock:
            if state['stop'] or not queue:
                return
            if judge == 'sol':
                w = sol_week()
                if w is None or w >= SOL_STOP:
                    state['stop'] = True
                    print('STOP sol: ChatGPT week at', w, flush=True)
                    return
            k = queue.pop(0)
        ok, fail = one(rnd, man, path, k)
        with lock:
            state['consec'] = state['consec'] + 1 if fail else 0
            if state['consec'] >= 3:
                state['stop'] = True
                print('STOP', judge, 'three runs failed in a row', flush=True)
            if not ok and not fail and tries(man[k]) < 3:
                queue.append(k)


if __name__ == '__main__':
    rnd = sys.argv[1]
    path = f'key/{rnd}-run.json'
    judges = arg('--judges', 'opus,sol').split(',')
    sets = arg('--sets', None)
    neon_sets = arg('--neon-sets', None)
    key = json.load(open(f'key/{rnd}-key.json'))['sets']
    man = json.load(open(path)) if os.path.exists(path) else {}
    for s in sorted(key):
        for j in judges:
            man.setdefault(f'{s}/{j}', {'set': s, 'judge': j})
    save(man, path)
    if '--dry' in sys.argv:
        for s in sorted(key):
            print(s, [len(p) for p in split(prompt(rnd, s)[0])])
        sys.exit(0)
    par = dict(x.split('=') for x in arg('--par', 'opus=2,sol=2,neon=2').split(','))
    ths = []
    for j in judges:
        q = [
            k
            for k, e in sorted(man.items(), key=lambda kv: (key[kv[1]['set']]['rep'], key[kv[1]['set']]['chars']))
            if e['judge'] == j
            and not e.get('done')
            and tries(e) < 3
            and (not sets or e['set'] in sets.split(','))
            and (j not in ('neon', 'sol') or not neon_sets or e['set'] in neon_sets.split(','))
        ]
        st = {'stop': False, 'consec': 0}
        print(j, 'queued', len(q), flush=True)
        for _ in range(int(par.get(j, 1))):
            t = threading.Thread(target=worker, args=(rnd, man, path, j, q, st))
            t.start()
            ths.append(t)
    for t in ths:
        t.join()
    print('done:', sum(bool(e.get('done')) for e in man.values()), 'of', len(man), flush=True)
