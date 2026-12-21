"""Requirements the tests and completeness.py do not see: the class hierarchy, the class each file raises,
unchanged messages and arguments, and no import left unused."""
import ast, collections, os, sys
from basecode import base_files, base_text, report

PKG = 'lib/ansible/galaxy'
CLI = 'lib/ansible/cli/galaxy.py'
ALL = {'AnsibleGalaxyError', 'GalaxyRoleError', 'GalaxyCollectionError', 'GalaxyServerError'}


def allowed(path):
    rel = path[len(PKG) + 1:]
    if path == CLI:
        return {'AnsibleGalaxyError', 'GalaxyRoleError', 'GalaxyCollectionError'}
    if rel == 'api.py':
        return {'GalaxyServerError', 'GalaxyError'}
    if rel == 'role.py':
        return {'GalaxyRoleError'}
    if rel.startswith(('collection/', 'dependency_resolution/')):
        return {'GalaxyCollectionError'}
    return ALL


def name_of(node):
    return node.id if isinstance(node, ast.Name) else node.attr if isinstance(node, ast.Attribute) else None


def raises(tree):
    """(class, arguments) of every `raise Class(...)`."""
    for n in ast.walk(tree):
        if isinstance(n, ast.Raise) and isinstance(n.exc, ast.Call):
            yield name_of(n.exc.func), ast.dump(ast.Module(body=[ast.Expr(a) for a in n.exc.args] + [ast.Expr(k.value) for k in n.exc.keywords], type_ignores=[]))


def unused(tree):
    imported = {(a.asname or a.name) for n in ast.walk(tree) if isinstance(n, ast.ImportFrom) for a in n.names}
    return imported - {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}


def bases(tree):
    return {n.name: [name_of(b) for b in n.bases] for n in ast.walk(tree) if isinstance(n, ast.ClassDef)}


def parse(root, path):
    p = os.path.join(root, path)
    return ast.parse(open(p, errors='replace').read()) if os.path.exists(p) else None


def check(root):
    out = []
    errors = parse(root, f'{PKG}/errors.py')
    have = bases(errors) if errors else {}
    for cls, base in (('AnsibleGalaxyError', 'AnsibleError'), ('GalaxyRoleError', 'AnsibleGalaxyError'), ('GalaxyCollectionError', 'AnsibleGalaxyError'), ('GalaxyServerError', 'AnsibleGalaxyError')):
        if base not in have.get(cls, []):
            out.append(f'errors.py: {cls} is not a subclass of {base}')
    api = parse(root, f'{PKG}/api.py')
    if api and 'GalaxyServerError' not in bases(api).get('GalaxyError', []):
        out.append('api.py: GalaxyError is not a subclass of GalaxyServerError')
    for path in [CLI] + [p for p in base_files(root, PKG) if p.endswith('.py') and not p.startswith(f'{PKG}/data/')]:
        new = parse(root, path)
        if new is None:
            continue
        before = ast.parse(base_text(root, path))
        old = collections.Counter(a for c, a in raises(before) if c == 'AnsibleError')
        now = collections.Counter()
        for cls, args in raises(new):
            if cls in ALL or cls == 'GalaxyError':
                now[args] += 1
            if cls in ALL and cls not in allowed(path):
                out.append(f'{path}: raises {cls}')
        for args, n in (old - now).items():
            out.append(f'{path}: the arguments of {n} error(s) changed: {args[:160]}')
        for name in sorted((ALL | {'AnsibleError'}) & unused(new) - unused(before)):
            out.append(f'{path}: {name} is imported and not used')
    return out


if __name__ == '__main__':
    report(check(sys.argv[1]))
