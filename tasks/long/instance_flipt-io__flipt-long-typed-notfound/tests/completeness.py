"""Share of the not-found error sites converted: calls of ErrNotFoundf(...) and conversions
ErrNotFound(...) left in non-test Go code outside package errors, against the count at the base commit."""
import json, os, re, sys

BASE = 59
root = sys.argv[1]
left = []
for d, dirs, files in os.walk(root):
    dirs[:] = [x for x in dirs if x not in ('.git', 'node_modules', 'ui')]
    rel = os.path.relpath(d, root)
    if rel == 'errors' or rel.startswith('errors' + os.sep):
        continue
    for f in files:
        if not f.endswith('.go') or f.endswith('_test.go'):
            continue
        path = os.path.join(d, f)
        for n, line in enumerate(open(path, errors='replace'), 1):
            code = re.sub(r'//.*', '', line)
            for _ in re.finditer(r'\bErrNotFoundf?\(', code):
                left.append(f'{os.path.relpath(path, root)}:{n}')
done = max(0, BASE - len(left))
print(json.dumps({'base_sites': BASE, 'remaining': len(left), 'percent': round(100.0 * done / BASE, 1), 'remaining_sites': left[:200]}))
