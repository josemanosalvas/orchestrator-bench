"""Message 4 (with 3): parse_daterange takes START..END, END exclusive."""
import datetime
from openlibrary.utils import dateutil

d = datetime.date


def test_span_end_exclusive():
    assert tuple(dateutil.parse_daterange('2010-02..2010-05')) == (d(2010, 2, 1), d(2010, 5, 1))
    assert tuple(dateutil.parse_daterange('2010..2012')) == (d(2010, 1, 1), d(2012, 1, 1))
    assert tuple(dateutil.parse_daterange('2010-02-03..2010-03')) == (d(2010, 2, 3), d(2010, 3, 1))
    assert tuple(dateutil.parse_daterange('2010-02-03..2010-02-10')) == (d(2010, 2, 3), d(2010, 2, 10))
    assert tuple(dateutil.parse_daterange('2009-11..2011')) == (d(2009, 11, 1), d(2011, 1, 1))


def test_single_period_unchanged():
    assert tuple(dateutil.parse_daterange('2010')) == (d(2010, 1, 1), d(2011, 1, 1))
    assert tuple(dateutil.parse_daterange('2010-02')) == (d(2010, 2, 1), d(2010, 3, 1))
    assert tuple(dateutil.parse_daterange('2010-12')) == (d(2010, 12, 1), d(2011, 1, 1))
    assert tuple(dateutil.parse_daterange('2010-02-03')) == (d(2010, 2, 3), d(2010, 2, 4))
