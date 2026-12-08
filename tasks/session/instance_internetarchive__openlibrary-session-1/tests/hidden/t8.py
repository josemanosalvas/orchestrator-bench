"""Message 8 (with 7): process_sort raises ValueError for an unknown sort."""
import pytest
from openlibrary.plugins.worksearch.code import process_sort


def test_unknown_sort_raises_value_error():
    for raw in ('bogus', 'foo', 'editions, bogus', 'bogus,new'):
        with pytest.raises(ValueError):
            process_sort(raw)


def test_known_sorts_unchanged():
    assert process_sort('editions') == 'edition_count desc'
    assert process_sort('editions, new') == 'edition_count desc,first_publish_year desc'
    assert process_sort('old') == 'first_publish_year asc'
    assert process_sort('scans') == 'ia_count desc'
    assert process_sort('lcc_sort desc') == 'lcc_sort desc'
    assert process_sort('random') == 'random_1 asc'
    assert process_sort('random_custom_seed') == 'random_custom_seed asc'
    assert process_sort('random_custom_seed desc') == 'random_custom_seed desc'
