"""Collect judge replies and check tool use from T3's state database (opened read-only).
Usage: collect.py <round>   -> writes key/<round>-raw.json"""

import sys, json, sqlite3, re
import paths

DB = paths.T3_STATE_DB


def items(thread):
    c = sqlite3.connect(f'file:{DB}?mode=ro', uri=True, timeout=30)
    rows = c.execute(
        "select i.type,i.status,i.payload_json from orchestration_v2_projection_turn_items i join orchestration_v2_turn_item_positions p on p.turn_item_id=i.turn_item_id and p.thread_id=i.thread_id where i.thread_id=? order by p.ordinal",
        (thread,),
    ).fetchall()
    c.close()
    return rows


READ_CMD = re.compile(
    r"^(cat|nl|wc( -[lcm]+)?|head( -n? ?\d+)?|tail( -n? ?[+]?\d+)?|sed -n '?\d+(,\d+)?p'?|awk '(END ?\{ ?print NR ?\}|NR ?>= ?\d+ ?&& ?NR ?<= ?\d+)')( -[a-z]+)*( --)? PATH$"
)


def tool_ok(p, path):
    """A permitted call reads the staged file and names nothing else."""
    if p.get('type') == 'command_execution':
        cmd = p.get('input') or ''
        m = re.match(r"^/bin/(ba)?sh -lc (['\"])(.*)\2$", cmd, re.S)
        inner = (m.group(3) if m else cmd).strip()
        return all(READ_CMD.match(part.strip().replace(path, 'PATH')) for part in re.split(r'\s*(?:&&|;)\s*', inner))
    if p.get('type') == 'dynamic_tool':
        inp = p.get('input') or {}
        paths = {v for k, v in inp.items() if k.lower() in ('path', 'file_path', 'absolutepath', 'filepath')}
        return (p.get('toolName') or '').lower() in ('read', 'view_file', 'read_file') and paths == {path}
    return False


def check(v):
    rows = items(v['childThreadId'])
    tools = []
    reply = None
    bad = []
    running = False
    for typ, status, pj in rows:
        p = json.loads(pj) if pj else {}
        if status != 'completed':
            running = True
        if typ in ('user_message', 'reasoning', 'checkpoint', 'system_notice'):
            continue
        if typ == 'assistant_message':
            reply = p.get('text') or reply
            continue
        desc = p.get('input') if isinstance(p.get('input'), str) else json.dumps([p.get('toolName'), p.get('input')])
        tools.append((typ, desc[:300]))
        if not tool_ok(p, v['path']):
            bad.append((typ, desc[:300]))
    done = bool(rows) and rows[-1][0] == 'checkpoint' and not running
    return dict(
        n_items=len(rows), n_tools=len(tools), bad=bad, reply=reply if done else None, done=done, tool_heads=tools
    )


if __name__ == '__main__':
    rnd = sys.argv[1]
    man = json.load(open(f'key/{rnd}.json'))
    out = {}
    for h, v in man.items():
        if 'childThreadId' not in v:
            continue
        r = check(v)
        out[h] = r
        print(
            h,
            v['set'],
            v['order'],
            v['judge'],
            'done' if r['done'] else 'running',
            'tools',
            r['n_tools'],
            'BAD' if r['bad'] else 'ok',
            'reply',
            len(r['reply'] or ''),
        )
        if '-v' in sys.argv:
            for t in r['tool_heads']:
                print('    ', t)
    json.dump(out, open(f'key/{rnd}-raw.json', 'w'), indent=1)
