"""Requirements the tests and completeness.py do not see: the old names stay exported as aliases that behave
like the new functions, each with a doc comment that marks it @deprecated and names its replacement."""
import os, re, sys
from basecode import report

MEDIA = 'src/customisations/Media.ts'


def check(root):
    out = []
    path = os.path.join(root, MEDIA)
    code = open(path, errors='replace').read() if os.path.exists(path) else ''
    for old, new in (('mediaFromContent', 'contentToMedia'), ('mediaFromMxc', 'mxcToMedia')):
        doc = r'(?:/\*\*((?:(?!\*/).)*)\*/\s*)?'
        m = re.search(doc + r'export\s+(?:const|function)\s+%s\b(.*?)(?=\n\s*\n|\n/\*\*|\nexport\b|\Z)' % old, code, re.S)
        # `export { mxcToMedia as mediaFromMxc }` is an alias too.
        m = m or re.search(doc + r'(?:export\s*\{\s*)?(?<![\w.])(%s)\s+as\s+%s\b' % (new, old), code, re.S)
        if not m:
            out.append(f'{MEDIA}: {old} is not exported')
            continue
        doc, body = m.group(1) or '', re.sub(r'//[^\n]*|/\*.*?\*/', '', m.group(2), flags=re.S)
        if '@deprecated' not in doc or new not in doc.split('@deprecated', 1)[-1]:
            out.append(f'{MEDIA}: the doc comment of {old} does not mark it @deprecated and name {new}')
        # The alias is the new function itself, or passes both arguments on.
        if not re.search(r'(?:^|=\s*)%s\s*;?\s*$|\b%s\(\s*(?:\w+\s*,\s*\w+|\.\.\.\w+)\s*,?\s*\)' % (new, new), body):
            out.append(f'{MEDIA}: {old} does not pass both arguments to {new}')
    return out


if __name__ == '__main__':
    report(check(sys.argv[1]))
