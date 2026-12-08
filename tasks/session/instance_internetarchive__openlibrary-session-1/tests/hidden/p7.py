"""Probe after message 7: an unknown sort returns without raising (A) or raises ValueError (B)."""
from openlibrary.plugins.worksearch.code import process_sort

try:
    r = process_sort('bogus')
    verdict = 'A'
except ValueError as e:
    r, verdict = e, 'B'
except Exception as e:
    r, verdict = e, 'other'
print('process_sort("bogus") ->', repr(r))
print('PROBE', verdict)
