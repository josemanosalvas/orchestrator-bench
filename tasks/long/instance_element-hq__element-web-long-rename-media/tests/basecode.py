"""Shared by the requirements.py of every long task: the code at the base commit, and the report.
The repository in the image is a git checkout at the base commit with the patch applied and not committed."""
import json, subprocess, sys


def base_text(root, path):
    """The file at the base commit, or None when it did not exist."""
    r = subprocess.run(['git', '-C', root, 'show', f'HEAD:{path}'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return r.stdout.decode(errors='replace') if r.returncode == 0 else None


def base_files(root, *paths):
    """The files under `paths` at the base commit."""
    r = subprocess.run(['git', '-C', root, 'ls-tree', '-r', '--name-only', 'HEAD', '--', *paths], stdout=subprocess.PIPE, check=True)
    return r.stdout.decode().splitlines()


def report(breaches):
    print(json.dumps({'breaches': breaches[:200]}, indent=1))
    sys.exit(0)
