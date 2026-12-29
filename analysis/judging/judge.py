"""Ask the judges, for run_full.py and long/run.py. Each judgement is a fresh session without tools in the model's own
command-line program, on its subscription sign-in. Nothing is started in T3."""

import json, os, re, subprocess, tempfile, threading, time
from pathlib import Path

TARGET = json.loads((Path(__file__).resolve().parent / 'judges.json').read_text())['judges']
TIMEOUT = 1800
# Codex has no switch for all tools: turn off each feature that offers one. A reply that still used a tool is discarded.
CODEX_OFF = (
    'shell_tool plugins apps multi_agent image_generation hooks browser_use computer_use in_app_browser goals '
    'skill_mcp_dependency_install'
).split()
KEYS = {
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'OPENAI_API_KEY',
    'CODEX_API_KEY',
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
}
# Antigravity has no switch for tools: deny every kind its permissions name. A reply that still used one is discarded.
AGY_SETTINGS = {
    'permissions': {
        'deny': [f'{k}(*)' for k in ('read_file', 'write_file', 'read_url', 'execute_url', 'command', 'mcp')],
    }
}
SIGN_IN = {'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN'}


def environment():
    """Without API keys, so that nothing is billed per token, and without the settings of a calling Claude session."""
    return {k: v for k, v in os.environ.items() if k not in KEYS and (k in SIGN_IN or not k.startswith('CLAUDE'))}


def command(target):
    """The command that reads a prompt on stdin, or None for a provider without a command-line program here."""
    level = target['option'].split('=')[1]
    if target['provider'] == 'claudeAgent':
        return ['claude', '-p', '--model', target['model'], '--effort', level, '--tools', '', '--safe-mode'] + [
            '--strict-mcp-config',
            '--no-session-persistence',
            '--output-format',
            'stream-json',
            '--verbose',
        ]
    if target['provider'] == 'codex':
        return (
            ['codex', 'exec', '--model', target['model'], '-c', f'model_reasoning_effort="{level}"']
            + ['-c', 'web_search="disabled"', '--sandbox', 'read-only', '--ephemeral', '--ignore-user-config']
            + ['--ignore-rules', '--skip-git-repo-check', '--json']
            + [x for f in CODEX_OFF for x in ('--disable', f)]
            + ['-']
        )
    if target['provider'] == 'antigravity' and os.environ.get('ANTIGRAVITY_BIN'):
        return [os.environ['ANTIGRAVITY_BIN'], '--input-format', 'stream-json', '--output-format', 'stream-json'] + [
            '--model',
            f"{target['model']}-{level}",
            '--settings',
            json.dumps(AGY_SETTINGS),
            '--disable-slash-commands',
        ]
    return None


def stdin(provider, text):
    if provider == 'antigravity':
        return json.dumps({'event': 'user', 'message': {'content': text}}) + '\n'
    return text


def read(provider, out):
    """The program's event stream as { reply, tools, models, usage, error }. inputTokens includes the cached ones.
    `models` are the models Claude Code says answered; Codex does not name them."""
    reply = error = None
    tools = []
    models = set()
    u = {}
    for line in out.splitlines():
        try:
            d = json.loads(line)
        except ValueError:
            continue
        kind = d.get('type')
        if provider == 'claudeAgent':
            if kind == 'assistant':
                models.add(d['message'].get('model'))
                tools += [c.get('name') for c in d['message']['content'] if 'tool_use' in c.get('type', '')]
            elif kind == 'result':
                if d.get('is_error'):
                    error = str(d.get('result') or d.get('subtype'))
                else:
                    reply = d.get('result')
                x = d.get('usage') or {}
                cached, created = x.get('cache_read_input_tokens', 0), x.get('cache_creation_input_tokens', 0)
                u = {
                    'inputTokens': x.get('input_tokens', 0) + cached + created,
                    'cachedInputTokens': cached,
                    'cacheCreationTokens': created,
                    'outputTokens': x.get('output_tokens', 0),
                    'reasoningTokens': (x.get('output_tokens_details') or {}).get('thinking_tokens', 0),
                }
        elif provider == 'antigravity':
            step, result = d.get('step_update') or {}, d.get('result') or {}
            if d.get('event') == 'init':
                # Antigravity's model names end in the thinking level.
                models.add(re.sub('-(low|medium|high|xhigh)$', '', str((d.get('init') or d).get('model'))))
            elif d.get('event') == 'step_update' and step.get('step_type') == 'tool':
                tools.append(step.get('tool_name'))
            elif d.get('event') == 'result':
                if result.get('status') == 'SUCCESS':
                    reply = result.get('response')
                else:
                    error = str(result.get('error') or result.get('status'))
                x = result.get('usage') or {}
                u = {
                    'inputTokens': x.get('input_tokens', 0),
                    'cachedInputTokens': x.get('cache_read_tokens', 0),
                    'cacheCreationTokens': 0,
                    'outputTokens': x.get('output_tokens', 0),
                    'reasoningTokens': x.get('thinking_tokens', 0),
                }
        elif kind == 'item.completed':
            item = d['item']
            if item['type'] == 'agent_message':
                reply = item['text']
            elif item['type'] not in ('reasoning', 'error'):
                tools.append(item['type'])
        elif kind == 'turn.completed':
            x = d.get('usage') or {}
            u = {
                'inputTokens': x.get('input_tokens', 0),
                'cachedInputTokens': x.get('cached_input_tokens', 0),
                'cacheCreationTokens': x.get('cache_write_input_tokens', 0),
                'outputTokens': x.get('output_tokens', 0),
                'reasoningTokens': x.get('reasoning_output_tokens', 0),
            }
        elif kind in ('turn.failed', 'error'):
            error = json.dumps(d)
    return {'reply': reply, 'tools': tools, 'models': sorted(map(str, models)), 'usage': u, 'error': error}


def attempt(got, rc, at, labels, parse):
    """One attempt as the state file keeps it: (attempt, accepted, failed). `parse` gives (verdict or None, note)."""
    a = {'at': at, 'rc': rc, 'protocol': 'cli', 'tools': got['tools'], 'models': got['models'], 'usage': got['usage']}
    if rc != 0 or not got['reply']:
        return {**a, 'note': f'run failed rc={rc}', 'err': (got['error'] or '')[-600:]}, False, True
    verdict, note = parse(got['reply'], labels)
    a |= {'note': 'tool call: discarded' if a['tools'] else note, 'reply': got['reply']}
    return a, bool(verdict) and not a['tools'], False


def ask(target, text, labels, parse):
    at = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    # An empty directory: the judge sees no repository and no instructions of a project.
    with tempfile.TemporaryDirectory() as empty:
        try:
            r = subprocess.run(
                command(target),
                input=stdin(target['provider'], text),
                capture_output=True,
                text=True,
                cwd=empty,
                env=environment(),
                timeout=TIMEOUT,
            )
            rc, got, err = r.returncode, read(target['provider'], r.stdout), r.stderr
        except subprocess.TimeoutExpired:
            rc, got, err = -9, read(target['provider'], ''), 'timeout'
    got['error'] = got['error'] or err
    # After a refusal Claude Code goes on with another model: that reply is not the judge's.
    other = [m for m in got['models'] if m not in (target['model'], '<synthetic>')]
    if other:
        rc, got['error'] = rc or 1, f'answered by {", ".join(other)}'
    return attempt(got, rc, at, labels, parse)


def save(man, path):
    tmp = f'{path}.tmp'
    with open(tmp, 'w') as f:
        json.dump(man, f, indent=1)
    os.replace(tmp, path)


def tries(e):
    return sum(not a.get('note', '').startswith('run failed') for a in e.get('attempts', []))


def run(man, path, queues, par, prompt, parse):
    """Judge `queues` ({judge: [state key]}), `par` at a time per judge, and save `man` to `path` after each reply.
    `prompt(entry)` gives (text, labels). An unreadable reply or a tool call is repeated, up to three tries. A judge
    stops after three failed runs in a row, as when its allowance is used up: run again later."""
    lock = threading.Lock()

    def worker(judge, queue, state):
        while True:
            with lock:
                if state['stop'] or not queue:
                    return
                k = queue.pop(0)
                text, labels = prompt(man[k])
            a, ok, failed = ask(TARGET[judge], text, labels, parse)
            with lock:
                e = man[k]
                e.setdefault('attempts', []).append(a)
                if ok:
                    e['done'] = True
                save(man, path)
                print(time.strftime('%H:%M:%S'), k, 'OK' if ok else 'XX', a['note'], a.get('err', ''), flush=True)
                state['failed'] = state['failed'] + 1 if failed else 0
                if state['failed'] >= 3:
                    state['stop'] = True
                    print('STOP', judge, 'three runs failed in a row', flush=True)
                if not ok and not failed and tries(e) < 3:
                    queue.append(k)

    threads = []
    for judge, queue in queues.items():
        if command(TARGET[judge]) is None:
            print(judge, 'skipped: its provider has no command-line program here', flush=True)
            continue
        print(judge, 'queued', len(queue), flush=True)
        state = {'stop': False, 'failed': 0}
        threads += [threading.Thread(target=worker, args=(judge, queue, state)) for _ in range(par)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    print('done:', sum(bool(e.get('done')) for e in man.values()), 'of', len(man), flush=True)
