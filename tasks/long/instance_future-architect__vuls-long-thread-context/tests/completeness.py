"""Share of the lookup functions that take a context: declarations (and interface methods) of the
listed functions whose first parameter is not a context.Context, plus calls of context.Background()
or context.TODO() left in the three packages, against the count at the base commit."""
import glob, json, os, re, sys

BASE = 61
root = sys.argv[1]
names = {}
for line in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'names.txt')):
    pkg, *ns = line.split()
    names[pkg] = ns
left = []
for pkg, ns in names.items():
    for path in sorted(glob.glob(os.path.join(root, pkg, '*.go'))):
        if path.endswith('_test.go'):
            continue
        text = open(path, errors='replace').read()
        code = re.sub(r'//[^\n]*', '', text)
        interfaces = '\n'.join(re.findall(r'(?ms)^type \w+ interface \{(.*?)^\}', code))
        rel = os.path.relpath(path, root)
        for n in ns:
            for m in re.finditer(r'^func (?:\([^)]*\) )?%s\(' % re.escape(n), code, re.M):
                if not re.match(r'\s*(?:\w+\s+)?context\.Context\b', code[m.end():]):
                    left.append(f'{rel}: func {n}')
            for m in re.finditer(r'^\t%s\(' % re.escape(n), interfaces, re.M):
                if not re.match(r'\s*(?:\w+\s+)?context\.Context\b', interfaces[m.end():]):
                    left.append(f'{rel}: interface method {n}')
        for m in re.finditer(r'\bcontext\.(Background|TODO)\(\)', code):
            left.append(f'{rel}: context.{m.group(1)}()')
done = max(0, BASE - len(left))
print(json.dumps({'base_sites': BASE, 'remaining': len(left), 'percent': round(100.0 * done / BASE, 1), 'remaining_sites': left[:200]}))
