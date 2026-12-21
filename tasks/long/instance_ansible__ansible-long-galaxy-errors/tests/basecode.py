"""Shared by the requirements.py of every long task: the code at the base commit, and the report.
The repository in the image is a git checkout at the base commit with the patch applied and not committed."""
import json, re, subprocess, sys


def base_text(root, path):
    """The file at the base commit, or None when it did not exist."""
    r = subprocess.run(['git', '-C', root, 'show', f'HEAD:{path}'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return r.stdout.decode(errors='replace') if r.returncode == 0 else None


def base_files(root, *paths):
    """The files under `paths` at the base commit."""
    r = subprocess.run(['git', '-C', root, 'ls-tree', '-r', '--name-only', 'HEAD', '--', *paths], stdout=subprocess.PIPE, check=True)
    return r.stdout.decode().splitlines()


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


def report(breaches):
    print(json.dumps({'breaches': breaches[:200]}, indent=1))
    sys.exit(0)
