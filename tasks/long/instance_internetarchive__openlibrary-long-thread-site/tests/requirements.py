"""Requirements the tests and completeness.py do not see: `site` is a required keyword-only parameter
everywhere but the two entry points, where it defaults to None and web.ctx.site is read once each."""
import ast, os, sys
from basecode import report
from completeness import MODULES, PKG, is_site_read

ENTRY = {'load', 'update_ia_metadata_for_ol_edition'}


def check(root):
    out = []
    for mod in MODULES:
        path = os.path.join(root, PKG, mod)
        if not os.path.exists(path):
            continue
        for f in ast.parse(open(path).read()).body:
            if not isinstance(f, ast.FunctionDef):
                if any(is_site_read(n) for n in ast.walk(f)):
                    out.append(f'{mod}:{f.lineno} reads web.ctx.site outside a function')
                continue
            a = f.args
            plain = a.posonlyargs + a.args
            defaults = dict(zip([x.arg for x in plain][len(plain) - len(a.defaults):], a.defaults))
            defaults.update({k.arg: d for k, d in zip(a.kwonlyargs, a.kw_defaults) if d is not None})
            reads = sum(is_site_read(n) for n in ast.walk(f))
            if f.name in ENTRY:
                if not (isinstance(defaults.get('site'), ast.Constant) and defaults['site'].value is None):
                    out.append(f'{mod}:{f.lineno} {f.name}: site does not default to None')
                if reads != 1:
                    out.append(f'{mod}:{f.lineno} {f.name}: reads web.ctx.site {reads} times')
                continue
            if reads:
                out.append(f'{mod}:{f.lineno} {f.name}: reads web.ctx.site')
            if 'site' in [x.arg for x in plain]:
                out.append(f'{mod}:{f.lineno} {f.name}: site is not keyword-only')
            if 'site' in defaults:
                out.append(f'{mod}:{f.lineno} {f.name}: site has a default')
    return out


if __name__ == '__main__':
    report(check(sys.argv[1]))
