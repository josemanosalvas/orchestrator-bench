"""Requirements test/upgrade.js and completeness.py do not see, because the test database is empty: each script
does what it did (replay.cjs), no callback parameter remains, and no other file changes."""
import json, os, re, subprocess, sys
from basecode import report

HERE = os.path.dirname(os.path.abspath(__file__))


def check(root):
    files = [l.strip() for l in open(os.path.join(HERE, 'files.txt')) if l.strip()]
    here = [f for f in files if os.path.exists(os.path.join(root, f))]
    out = json.loads(subprocess.run(['node', os.path.join(HERE, 'replay.cjs'), root] + here, stdout=subprocess.PIPE, check=True).stdout.decode())
    for rel in here:
        code = open(os.path.join(root, rel), errors='replace').read()
        code = re.sub(r'(?m)^\s*//.*$', '', re.sub(r'/\*.*?\*/', '', code, flags=re.S))
        if re.search(r'(?<![.\w])(?:next|cb)\s*[(),]', code):
            out.append(f'{rel}: a callback parameter remains')
    git = lambda *args: subprocess.run(['git', '-C', root, *args, '--', 'src', 'public', 'install'], stdout=subprocess.PIPE, check=True).stdout.decode().splitlines()
    changed = git('diff', '--name-only', 'HEAD') + git('ls-files', '--others', '--exclude-standard')
    return out + [f'{p}: changed, not one of the 23 scripts' for p in changed if p not in files]


if __name__ == '__main__':
    report(check(sys.argv[1]))
