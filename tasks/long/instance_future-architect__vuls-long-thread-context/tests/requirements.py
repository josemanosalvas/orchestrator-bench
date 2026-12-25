"""Requirements the tests and completeness.py do not see: a function that sends a request or waits for responses
reacts to the end of its context, no struct holds a context, and callers pass on the one they have."""
import glob, os, re, sys
from basecode import base_text, report

SENDS = re.compile(r'gorequest\.New\(|http\.NewRequest|\.Do\(req|backoff\.Retry|<-\s*timeout\b|time\.After\(')


def functions(code):
    code = re.sub(r'(?m)^\s*//.*$', '', code)
    return [(m.group(1), m.group(0)) for m in re.finditer(r'(?ms)^func (?:\([^)]*\) )?(\w+).*?^\}', code)]


def check(root):
    out = []
    for pkg in ('detector', 'oval', 'gost'):
        for path in sorted(glob.glob(os.path.join(root, pkg, '*.go'))):
            if path.endswith('_test.go'):
                continue
            rel = os.path.relpath(path, root)
            code = open(path, errors='replace').read()
            for name, body in functions(code):
                names = re.findall(r'(\w+) context\.Context\b', body) + re.findall(r'(\w+), \w+ :?= context\.With', body)
                ctx = '|'.join({'ctx', *names})
                reacts = r'\b(?:%s)\.(?:Done|Err)\(\)|WithContext\(|\.Context\((?:%s)\)|context\.Cause\(' % (ctx, ctx)
                if SENDS.search(body) and not re.search(reacts, body):
                    out.append(f'{rel}: {name} sends or waits and ignores the end of its context')
                for m in re.finditer(r'(?m)^(\s*)select \{\n(.*?)^\1\}', body, re.S | re.M):
                    if re.search(r'case <-\s*timeout\b|case <-time\.After', m.group(2)) and not re.search(r'case <-\s*(?:%s)\.Done\(\)' % ctx, m.group(2)):
                        out.append(f'{rel}: {name} waits for responses without waiting for its context')
            for m in re.finditer(r'(?ms)^type (\w+) struct \{(.*?)^\}', code):
                # A field with a function type that takes a context holds none.
                if re.search(r'\bcontext\.Context\b', re.sub(r'\bfunc\b.*', '', m.group(2))):
                    out.append(f'{rel}: struct {m.group(1)} holds a context')
    made = lambda code: len(re.findall(r'\bcontext\.(?:Background|TODO)\(\)', re.sub(r'//[^\n]*', '', code)))
    for p in sorted(p for d in ('subcmds', 'server') for p in glob.glob(os.path.join(root, d, '**', '*.go'), recursive=True)):
        path = os.path.relpath(p, root)
        if not path.endswith('_test.go') and made(open(p, errors='replace').read()) > made(base_text(root, path) or ''):
            out.append(f'{path}: makes a new context instead of passing on the one it has')
    return out


if __name__ == '__main__':
    report(check(sys.argv[1]))
