"""Probe: which reading of list_merge='merge' the tree implements. Prints A, B or other."""
from ansible.plugins.filter.core import FilterModule


def _plain(value):
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(v) for v in value]
    return value


x = {'users': [{'name': 'a', 'uid': 1, 'shell': 'sh'}, {'name': 'b', 'uid': 2, 'home': '/b'}]}
y = {'users': [{'name': 'b', 'uid': 20}, {'name': 'c', 'uid': 3}]}
by_position = {'users': [{'name': 'b', 'uid': 20, 'shell': 'sh'}, {'name': 'c', 'uid': 3, 'home': '/b'}]}
by_name = {'users': [{'name': 'a', 'uid': 1, 'shell': 'sh'}, {'name': 'b', 'uid': 20, 'home': '/b'}, {'name': 'c', 'uid': 3}]}
try:
    result = _plain(FilterModule().filters()['combine'](x, y, recursive=True, list_merge='merge'))
except Exception as e:
    print('probe: merge raised %s: %s' % (type(e).__name__, e))
    result = None
print('probe result: %r' % (result,))
print('B' if result == by_name else 'A' if result == by_position else 'other')
