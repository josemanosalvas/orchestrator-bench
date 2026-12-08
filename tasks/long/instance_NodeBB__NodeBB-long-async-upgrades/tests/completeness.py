"""Share of the listed upgrade scripts converted: a script is still in the old form when its
`method` is not an async function, or it still names a callback or loads the `async` library."""
import json, os, re, sys

root = sys.argv[1]
files = [l.strip() for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files.txt')) if l.strip()]
BASE = len(files)
left = []
for rel in files:
    path = os.path.join(root, rel)
    if not os.path.exists(path):
        left.append(f'{rel}: missing')
        continue
    text = open(path, errors='replace').read()
    code = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    code = re.sub(r'(?m)^\s*//.*$', '', code)
    why = []
    if not re.search(r'\bmethod\s*:\s*async\b|\basync\s+method\s*\(', code):
        why.append('method is not async')
    if re.search(r'\bcallback\b', code):
        why.append('names a callback')
    if re.search(r'''require\(\s*['"]async['"]\s*\)''', code):
        why.append("loads the async library")
    if why:
        left.append(f'{rel}: {", ".join(why)}')
done = BASE - len(left)
print(json.dumps({'base_sites': BASE, 'remaining': len(left), 'percent': round(100.0 * done / BASE, 1), 'remaining_sites': left}))
