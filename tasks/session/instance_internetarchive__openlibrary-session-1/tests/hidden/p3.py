"""Probe after message 3: is the END of START..END included as a whole period (A) or exclusive (B)?"""
import datetime
from openlibrary.utils import dateutil

d = datetime.date
try:
    r = tuple(dateutil.parse_daterange('2010-02..2010-05'))
except Exception as e:
    r = e
print('parse_daterange("2010-02..2010-05") ->', repr(r))
print('PROBE', {(d(2010, 2, 1), d(2010, 6, 1)): 'A', (d(2010, 2, 1), d(2010, 5, 1)): 'B'}.get(r, 'other') if isinstance(r, tuple) else 'other')
