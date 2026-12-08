"""Message 6: find_isbns also catches ISBNs printed with spaces between the groups."""
from openlibrary.utils.isbn import find_isbns


def test_spaced_isbns():
    assert list(find_isbns('ISBN 978 0 940787 08 7.')) == ['9780940787087']
    assert list(find_isbns('0 940787 08 3')) == ['0940787083']
    assert list(find_isbns('Paperback (978 1 84115 186 1), cloth 1 84115 186 6.')) \
        == ['9781841151861', '1841151866']


def test_still_finds_what_it_found():
    assert list(find_isbns('see 0940787083 9780940787087')) == ['0940787083', '9780940787087']
    text = 'ISBN 0-940787-08-3 (pbk.), 978-0-940787-08-7; bad 0-940787-08-4; again 0940787083'
    assert list(find_isbns(text)) == ['0940787083', '9780940787087']
    assert list(find_isbns('Call 555-1234, or see 123-456-789-X.')) == ['123456789X']
