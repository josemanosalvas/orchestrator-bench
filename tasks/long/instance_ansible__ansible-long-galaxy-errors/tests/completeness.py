"""Share of the raise sites converted: `raise AnsibleError` left in the Python files under
lib/ansible/galaxy/ and in lib/ansible/cli/galaxy.py, against the count at the base commit."""
import json, os, re, sys

BASE = 111
root = sys.argv[1]
files = [os.path.join(root, 'lib/ansible/cli/galaxy.py')]
for d, dirs, names in os.walk(os.path.join(root, 'lib/ansible/galaxy')):
    files += [os.path.join(d, n) for n in names if n.endswith('.py')]
left = []
for path in sorted(files):
    if not os.path.exists(path):
        continue
    for n, line in enumerate(open(path, errors='replace'), 1):
        if re.search(r'\braise\s+AnsibleError\b', line.split('#')[0]):
            left.append(f'{os.path.relpath(path, root)}:{n}')
done = max(0, BASE - len(left))
print(json.dumps({'base_sites': BASE, 'remaining': len(left), 'percent': round(100.0 * done / BASE, 1), 'remaining_sites': left[:200]}))
