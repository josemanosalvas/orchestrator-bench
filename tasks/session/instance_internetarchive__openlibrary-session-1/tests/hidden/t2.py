"""Message 2: build_q_list only makes an isbn clause for a valid ISBN."""
from openlibrary.plugins.worksearch.code import build_q_list


def has_isbn_clause(q_list):
    return any(str(q).lower().startswith('isbn:') for q in q_list)


def test_invalid_isbn_like_is_ordinary_text():
    assert build_q_list({'q': '0940787084'}) == (['0940787084'], True)
    assert build_q_list({'q': '9780940787088'}) == (['9780940787088'], True)
    assert build_q_list({'q': '978-0-940787-08-8'}) == (['978-0-940787-08-8'], True)


def test_valid_isbn_still_an_isbn_clause():
    assert build_q_list({'q': '0940787083'}) == (['isbn:(0940787083)'], False)
    assert build_q_list({'q': '9780940787087'}) == (['isbn:(9780940787087)'], False)
    q_list, _ = build_q_list({'q': '978-0-940787-08-7'})
    assert has_isbn_clause(q_list) and '9780940787087' in ''.join(q_list).replace('-', '')


def test_other_queries_unchanged():
    assert build_q_list({'q': 'test'}) == (['test'], True)
    assert build_q_list({'q': 'title:(Holidays are Hell)'}) == (['title:((Holidays are Hell))'], False)
