"""Per-test results from a test run's output, as {"tests": [{"name", "status"}]}.
Usage: summarize.py go|pytest|mocha|mocha-spec|jest <test output> <output.json>"""
import json, re, sys

fmt, src, dst = sys.argv[1:4]
text = open(src, errors='replace').read()
tests = {}
if fmt == 'go':
    pkg = ''
    for line in text.splitlines():
        m = re.match(r'\s*--- (PASS|FAIL|SKIP): (\S+)', line)
        if m:
            tests[m.group(2) + '#' + str(len(tests))] = {'PASS': 'PASSED', 'FAIL': 'FAILED', 'SKIP': 'SKIPPED'}[m.group(1)]
        m = re.match(r'(FAIL|ok)\s+(\S+)\s', line)
        if m and m.group(1) == 'FAIL':
            tests['package ' + m.group(2)] = 'FAILED'
elif fmt == 'pytest':
    for m in re.finditer(r'^(\S+::\S.*?) (PASSED|FAILED|ERROR|SKIPPED|XFAIL|XPASS)\b', text, re.M):
        tests[m.group(1)] = {'XFAIL': 'SKIPPED', 'XPASS': 'PASSED'}.get(m.group(2), m.group(2))
    for m in re.finditer(r'^(PASSED|FAILED|ERROR|SKIPPED) (\S+::\S+)', text, re.M):
        tests.setdefault(m.group(2), m.group(1))
    for m in re.finditer(r'^\[gw\d+\] \[\s*\d+%\] (PASSED|FAILED|ERROR|SKIPPED) (\S+)', text, re.M):
        tests[m.group(2)] = m.group(1)
    for m in re.finditer(r'^ERROR (\S+)', text, re.M):
        tests.setdefault(m.group(1), 'ERROR')
elif fmt == 'mocha-spec':
    # The spec reporter's totals: other output of the application shares stdout, so no JSON report.
    for word, status in (('passing', 'PASSED'), ('failing', 'FAILED'), ('pending', 'SKIPPED')):
        m = re.search(r'^\s*(\d+) %s\b' % word, text, re.M)
        for i in range(int(m.group(1)) if m else 0):
            tests[f'{word} {i + 1}'] = status
    if not tests:
        tests['test report'] = 'ERROR'
elif fmt in ('mocha', 'jest'):
    # Both runs write a JSON report between these two marker lines.
    m = re.search(r'^=====JSON-BEGIN=====\n(.*?)\n=====JSON-END=====$', text, re.S | re.M)
    data = None
    if m:
        try:
            data = json.loads(m.group(1)[m.group(1).index('{'):])
        except ValueError:
            data = None
    if data and fmt == 'mocha':
        for t in data.get('passes', []):
            tests[t['fullTitle']] = 'PASSED'
        for t in data.get('failures', []):
            tests[t['fullTitle'] + '#' + str(len(tests))] = 'FAILED'
        for t in data.get('pending', []):
            tests[t['fullTitle']] = 'SKIPPED'
    elif data:
        for f in data.get('testResults', []):
            for t in f.get('assertionResults', []):
                key = f['name'] + ' | ' + t['fullName']
                if key in tests:  # two tests of one file may share a title
                    key += ' #' + str(len(tests))
                tests[key] = {'passed': 'PASSED', 'failed': 'FAILED'}.get(t['status'], 'SKIPPED')
            if f.get('status') == 'failed' and not f.get('assertionResults'):
                tests[f['name']] = 'ERROR'
    else:
        tests['test report'] = 'ERROR'
json.dump({'tests': [{'name': k, 'status': v} for k, v in tests.items()]}, open(dst, 'w'))
