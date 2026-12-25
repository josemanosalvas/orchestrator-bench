"""Run one blind panel from its work directory. Finished judgements in key/full.json are skipped."""

import argparse, json, os, subprocess, threading, secrets, time, re, sqlite3
from pathlib import Path
from runpy import run_path

from inline import PRE, prompt
from verdict import parse
from collect import items
import paths

HERE = Path(__file__).resolve().parent
REPO = paths.JUDGE_CWD
TARGET = json.loads((HERE / 'judges.json').read_text())['judges']
MAN = 'key/full.json'
lock = threading.Lock()
LIMIT = 118000


def split(text, reference):
    """T3 caps a message at 120,000 characters. A longer prompt goes as two messages, cut between patches."""
    if len(text) <= LIMIT:
        return [text]

    cuts = [m.start() for m in re.finditer(r'\n\n<patch label', text)]
    c = min(cuts, key=lambda c: abs(c - len(text) / 2))
    note1 = 'The material is too long for one message, so it comes in two. This is part 1 of 2. Reply to this part with only the word READY, and do not start the review until part 2 arrives.\n\n'
    p1 = PRE + note1 + text[len(PRE) : c] + '\n'
    material = 'instructions, task and reference fix' if reference else 'instructions and task'
    p2 = (
        f'Part 2 of 2. With this you have everything: the {material} came in part 1, and the remaining candidate patches follow.\n'
        + text[c:]
    )
    assert len(p1) <= LIMIT + 1500 and len(p2) <= LIMIT + 1500, (len(p1), len(p2))
    return [p1, p2]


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


def one(man, k, rubric, reference, parse_reply):
    e = man[k]
    text, labels = prompt(e['set'], e['order'], rubric)
    target = TARGET[e['judge']]
    h = secrets.token_hex(4)
    base = ['--wait', '--json']
    parts = split(text, reference)
    try:
        r = subprocess.run(
            [
                paths.T3_BIN,
                'thread',
                'start',
                '--title',
                f'review {h}',
                '--provider',
                target['provider'],
                '--model',
                target['model'],
                '--option',
                target['option'],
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
        parsed, note = parse_reply(d['reply'], labels)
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


def worker(man, judge, queue, state, run):
    while True:
        with lock:
            if state['stop'] or not queue:
                return
            k = queue.pop(0)
        ok, fail = run(k)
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


def main(panel=None, parse_reply=parse):
    parser = argparse.ArgumentParser(description=__doc__)
    if panel is None:
        parser.add_argument('panel', choices=['hard51', 'noref', 'reb', 'screen'])
    parser.add_argument('--sets')
    parser.add_argument('--judges', default='astra,opus,neon' if panel == 'settings' else 'opus,sol,neon')
    parser.add_argument('--par', default='astra=2,opus=3,sol=2,neon=3')
    args = parser.parse_args()
    panel = panel or args.panel
    rubric = run_path(str(HERE / panel / 'rubric.py'))['HEAD']
    sets = args.sets.split(',') if args.sets else None
    judges = args.judges.split(',')
    par = dict(x.split('=') for x in args.par.split(','))
    paths.only_process(MAN)
    man = json.loads(Path(MAN).read_text())

    def run(k):
        return one(man, k, rubric, panel == 'hard51', parse_reply)

    ths = []
    for j in judges:
        q = [
            k
            for k, e in sorted(man.items())
            if e['judge'] == j
            and not e.get('done')
            and sum(not a.get('note', '').startswith('run failed') for a in e.get('attempts', [])) < 3
            and (not sets or e['set'] in sets)
        ]
        st = {'stop': False, 'consec': 0}
        print(j, 'queued', len(q), flush=True)
        for _ in range(int(par.get(j, 1))):
            t = threading.Thread(target=worker, args=(man, j, q, st, run))
            t.start()
            ths.append(t)
    for t in ths:
        t.join()
    print('done:', sum(bool(e.get('done')) for e in man.values()), 'of', len(man), flush=True)


if __name__ == '__main__':
    main()
