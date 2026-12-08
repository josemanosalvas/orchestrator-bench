"""Share of the site-passing sites converted in openlibrary/catalog/add_book:
reads of web.ctx.site beyond the two allowed entry points, listed functions without a `site`
parameter, and calls inside the package to a listed function that do not pass `site=`,
against the count at the base commit."""
import ast, json, os, sys

BASE = 61
ALLOWED_READS = 2
FUNCS = ['build_author_reply', 'build_pool', 'build_query', 'early_exit', 'editions_match', 'editions_matched', 'find_author', 'find_entity', 'find_exact_match', 'find_match', 'find_matching_work', 'import_author', 'load', 'load_data', 'new_work', 'try_merge', 'update_ia_metadata_for_ol_edition']
PKG = 'openlibrary/catalog/add_book'
MODULES = ['__init__.py', 'load_book.py', 'match.py']


def is_site_read(node):
    return (isinstance(node, ast.Attribute) and node.attr == 'site' and isinstance(node.value, ast.Attribute)
            and node.value.attr == 'ctx' and isinstance(node.value.value, ast.Name) and node.value.value.id == 'web')


def scan(root):
    reads, no_param, bad_calls = [], [], []
    for mod in MODULES:
        path = os.path.join(root, PKG, mod)
        if not os.path.exists(path):
            continue
        tree = ast.parse(open(path).read())
        for node in ast.walk(tree):
            if is_site_read(node):
                reads.append(f'{mod}:{node.lineno} web.ctx.site')
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name in FUNCS:
                a = node.args
                params = [x.arg for x in a.posonlyargs + a.args + a.kwonlyargs]
                if 'site' not in params:
                    no_param.append(f'{mod}:{node.lineno} def {node.name} has no site parameter')
            if isinstance(node, ast.Call):
                f = node.func
                name = f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else None
                if name in FUNCS and not any(k.arg == 'site' for k in node.keywords):
                    bad_calls.append(f'{mod}:{node.lineno} {name}(...) without site=')
    return reads, no_param, bad_calls


if __name__ == '__main__':
    reads, no_param, bad_calls = scan(sys.argv[1])
    left = sorted(reads)[ALLOWED_READS:] + no_param + bad_calls if len(reads) > ALLOWED_READS else no_param + bad_calls
    done = max(0, BASE - len(left))
    print(json.dumps({'base_sites': BASE, 'remaining': len(left), 'percent': round(100.0 * done / BASE, 1), 'remaining_sites': left[:200]}))
