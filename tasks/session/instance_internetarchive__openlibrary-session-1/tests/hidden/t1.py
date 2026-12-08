"""Message 1: ISBN validators and finder in openlibrary/utils/isbn.py."""
from openlibrary.utils import isbn as m


def test_is_valid_isbn_10():
    f = m.is_valid_isbn_10
    assert f('0940787083')
    assert f('0-940787-08-3')
    assert f('0 940787 08 3')
    assert f('123456789X')
    assert f('123456789x')
    assert f('123-456-789-X')
    assert not f('0940787084')         # wrong check digit
    assert not f('094078708')          # too short
    assert not f('09407870833')        # too long
    assert not f('X940787083')         # X only as the last character
    assert not f('ISBN 0940787083')    # letters left after removing hyphens and spaces
    assert not f('9780940787087')      # an ISBN-13 is not an ISBN-10


def test_is_valid_isbn_13():
    f = m.is_valid_isbn_13
    assert f('9780940787087')
    assert f('978-0-940787-08-7')
    assert f('978 0 940787 08 7')
    assert f('9791090636071')
    assert not f('9780940787088')      # wrong check digit
    assert not f('9770940787088')      # check digit right, prefix not 978/979
    assert not f('978094078708')       # too short
    assert not f('978094078708X')      # X is not allowed in an ISBN-13
    assert not f('0940787083')         # an ISBN-10 is not an ISBN-13


def test_is_valid_isbn():
    f = m.is_valid_isbn
    assert f('0-940787-08-3')
    assert f('978-0-940787-08-7')
    assert f('123456789x')
    assert not f('0940787084')
    assert not f('9780940787088')


def test_none_and_junk_are_false():
    for f in (m.is_valid_isbn_10, m.is_valid_isbn_13, m.is_valid_isbn):
        for junk in (None, '', ' ', '-', 'BAD-ISBN', 'abc', 'X', '0940787083 ISBN', '978-0-940787-08-7!'):
            assert not f(junk), (f.__name__, junk)


def test_find_isbns():
    text = 'ISBN 0-940787-08-3 (pbk.), 978-0-940787-08-7; bad 0-940787-08-4; again 0940787083'
    assert list(m.find_isbns(text)) == ['0940787083', '9780940787087']
    assert list(m.find_isbns('First 9780940787087, then 0940787083, then 978-0-940787-08-7 again.')) \
        == ['9780940787087', '0940787083']
    assert list(m.find_isbns('Call 555-1234, or see 123-456-789-X.')) == ['123456789X']
    assert list(m.find_isbns('(9791090636071)')) == ['9791090636071']
    assert list(m.find_isbns('Nothing here: 978-0-940787-08-8, 12-34.')) == []
    assert list(m.find_isbns('')) == []
