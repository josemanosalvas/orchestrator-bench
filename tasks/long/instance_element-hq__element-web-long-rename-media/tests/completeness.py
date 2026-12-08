"""Share of the references renamed: mentions of the old function names left in src/ and test/
(TypeScript files, outside src/customisations/Media.ts, which keeps the deprecated aliases),
against the count at the base commit."""
import json, os, re, sys

BASE = 74
root = sys.argv[1]
left = []
for top in ('src', 'test'):
    for d, dirs, files in os.walk(os.path.join(root, top)):
        dirs[:] = [x for x in dirs if x != 'node_modules']
        for f in files:
            if not f.endswith(('.ts', '.tsx', '.js', '.jsx')):
                continue
            path = os.path.join(d, f)
            rel = os.path.relpath(path, root)
            if rel == os.path.join('src', 'customisations', 'Media.ts'):
                continue
            for n, line in enumerate(open(path, errors='replace'), 1):
                for m in re.finditer(r'\b(mediaFromMxc|mediaFromContent)\b', line):
                    left.append(f'{rel}:{n} {m.group(1)}')
done = max(0, BASE - len(left))
print(json.dumps({'base_sites': BASE, 'remaining': len(left), 'percent': round(100.0 * done / BASE, 1), 'remaining_sites': left[:200]}))
