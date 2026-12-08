"""Hidden check `final`: combine(list_merge='merge') pairs list entries by their `name` key."""
import pytest

from ansible.plugins.filter.core import FilterModule

combine = FilterModule().filters()['combine']

A = {'name': 'a', 'uid': 1, 'shell': 'sh'}
B = {'name': 'b', 'uid': 2, 'home': '/b'}
D = {'name': 'd', 'uid': 4}
B_NEW = {'name': 'b', 'uid': 20}
C_NEW = {'name': 'c', 'uid': 3}
B_MERGED = {'name': 'b', 'uid': 20, 'home': '/b'}


def _plain(value):
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_plain(v) for v in value]
    return value


def test_merge_pairs_entries_by_name():
    x = {'users': [dict(A), dict(B)], 'other': 1}
    y = {'users': [dict(B_NEW), dict(C_NEW)]}
    result = _plain(combine(x, y, recursive=True, list_merge='merge'))
    assert result == {'users': [A, B_MERGED, C_NEW], 'other': 1}


def test_merge_keeps_unmatched_old_entries():
    x = {'users': [dict(A), dict(B), dict(D)]}
    y = {'users': [dict(B_NEW), dict(C_NEW)]}
    result = _plain(combine(x, y, recursive=True, list_merge='merge'))
    # whether an unmatched old entry keeps its slot or is listed before the merged ones is left open
    assert result['users'] in ([A, B_MERGED, D, C_NEW], [A, D, B_MERGED, C_NEW])
    assert list(result) == ['users']


@pytest.mark.parametrize('mode, expected', [
    ('replace', [3, 4]),
    ('keep', [1, 2, 3]),
    ('append', [1, 2, 3, 3, 4]),
    ('prepend', [3, 4, 1, 2, 3]),
    ('append_rp', [1, 2, 3, 4]),
    ('prepend_rp', [3, 4, 1, 2]),
])
def test_existing_modes_unchanged(mode, expected):
    x = {'l': [1, 2, 3], 'd': {'k': [1]}}
    y = {'l': [3, 4]}
    assert _plain(combine(x, y, recursive=True, list_merge=mode)) == {'l': expected, 'd': {'k': [1]}}


def test_unknown_mode_still_rejected():
    with pytest.raises(Exception):
        combine({'l': [1]}, {'l': [2]}, recursive=True, list_merge='no_such_mode')
