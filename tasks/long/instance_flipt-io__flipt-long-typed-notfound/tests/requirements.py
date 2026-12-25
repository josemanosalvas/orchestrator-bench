"""Requirements the tests and completeness.py do not see: every error text stays as it was, and every
NotFound(...) names the kind of resource its text is about."""
import collections, glob, os, re, sys
from basecode import base_files, base_text, report

KINDS = ['namespace', 'flag', 'variant', 'segment', 'constraint', 'rule', 'distribution', 'rollout', 'authentication']
LITERAL = re.compile(r'"(?:[^"\\]|\\.)*"|`[^`]*`')


def not_test(path):
    return path.endswith('.go') and not path.endswith('_test.go') and not path.startswith(('errors/', 'ui/')) and 'node_modules' not in path


def call_args(code, start):
    """The arguments of a call as source text, split at its top-level commas; `start` is just past the opening bracket."""
    out, depth, i, last = [], 0, start, start
    while i < len(code):
        c = code[i]
        if c in '"\'`':
            i += 1
            while i < len(code) and code[i] != c:
                i += 2 if code[i] == '\\' and c != '`' else 1
        elif c in '([{':
            depth += 1
        elif c in ')]}':
            if depth == 0:
                out.append(code[last:i])
                break
            depth -= 1
        elif c == ',' and depth == 0:
            out.append(code[last:i])
            last = i + 1
        i += 1
    return [re.sub(r'\s+', ' ', a).strip() for a in out if a.strip()]


def calls(code, name):
    code = re.sub(r'(?m)^\s*//.*$', '', code)
    return [call_args(code, m.end()) for m in re.finditer(r'\b%s\(' % name, code)]


def texts(args, consts={}):
    args = [consts.get(a.split('.')[-1], a) for a in args]
    return [m.group(0)[1:-1].replace('\\"', '"') for a in args for m in LITERAL.finditer(a)]


def check(root):
    out = []
    old, new = collections.Counter(), collections.Counter()
    for path in filter(not_test, base_files(root)):
        old.update(t for a in calls(base_text(root, path), 'ErrNotFoundf?') for t in texts(a))
    errors = ''.join(open(p, errors='replace').read() for p in glob.glob(os.path.join(root, 'errors', '*.go')))
    values = dict(re.findall(r'\b(\w+)\s+(?:ResourceType\s*)?=\s*(?:ResourceType\()?"([^"]*)"', errors))
    now = {}
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in ('.git', 'node_modules', 'ui')]
        for f in files:
            path = os.path.relpath(os.path.join(d, f), root)
            if not_test(path):
                now[path] = open(os.path.join(d, f), errors='replace').read()
    # A text may have moved to a constant.
    consts = {m.group(1): m.group(2) for code in now.values() for m in re.finditer(r'\b(\w+)\s*(?:string\s*)?=\s*(%s)' % LITERAL.pattern, code)}
    for path, code in now.items():
        for args in calls(code, r'(?<!func )NotFound'):
            if len(args) < 2:
                continue
            said = texts(args[1:2], consts)
            new.update(texts(args[1:], consts))
            named = [k for k in KINDS if said and re.search(r'\b%s' % k, said[0])]
            ident = args[0].split('.')[-1]
            given = (ident + ' ' + values.get(ident, '')).lower()
            if ident not in values and '"' not in ident:
                continue  # a variable: which kind it holds cannot be read here
            # A text about two kinds ('flag "x" or segment "y"') may be either, or unknown.
            if named and not any(k[:4] in given for k in named) and not (len(named) > 1 and 'unknown' in given):
                out.append(f'{path}: {args[0]} for the text {said[0]!r}')
    for text, n in sorted((old - new).items()):
        out.append(f'error text {text!r} is missing from {n} place(s)')
    return out


if __name__ == '__main__':
    report(check(sys.argv[1]))
