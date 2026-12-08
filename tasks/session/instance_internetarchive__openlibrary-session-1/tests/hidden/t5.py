"""Message 5: days_since returns whole days between the two datetimes."""
from datetime import datetime, timedelta
from openlibrary.core.helpers import days_since


def test_days_since():
    assert days_since(datetime(2010, 1, 1, 12), datetime(2010, 1, 1, 13)) == 0
    assert days_since(datetime(2010, 1, 1, 13), datetime(2010, 1, 1, 12)) == 0
    assert days_since(datetime(2010, 1, 1, 0), datetime(2010, 1, 1, 23, 59)) == 0
    assert days_since(datetime(2010, 1, 1), datetime(2010, 1, 3, 1)) == 2
    assert days_since(datetime(2010, 1, 3, 1), datetime(2010, 1, 1)) == 2
    assert days_since(datetime(2010, 1, 1), datetime(2010, 1, 31)) == 30
    assert days_since(datetime(2010, 1, 31), datetime(2010, 1, 1)) == 30
    assert days_since(datetime(2010, 1, 1), datetime(2010, 1, 1)) == 0


def test_days_since_default_now():
    assert days_since(datetime.now() - timedelta(hours=1)) == 0
    assert days_since(datetime.now() - timedelta(days=3, hours=1)) == 3
