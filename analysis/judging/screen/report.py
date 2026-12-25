"""Report the thinking-level screen judging. Usage: report.py [-v]"""

import os, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from arm_report import report

N = {
    'base-pi': 'Opus high alone',
    'ext-pi': 'Opus high > Sonnet medium',
    'base-pi-opus-medium': 'Opus medium alone',
    'ext-pi-opus-sonnet-high': 'Opus high > Sonnet high',
    'ext-pi-opus-medium-sonnet-high': 'Opus medium > Sonnet high',
    'base-pi-sonnet-high': 'Sonnet high alone',
}
P = [
    ('ext-pi-opus-medium-sonnet-high', 'base-pi'),
    ('ext-pi-opus-medium-sonnet-high', 'base-pi-opus-medium'),
    ('ext-pi-opus-medium-sonnet-high', 'ext-pi-opus-sonnet-high'),
    ('ext-pi-opus-medium-sonnet-high', 'ext-pi'),
    ('ext-pi-opus-sonnet-high', 'base-pi'),
    ('ext-pi-opus-sonnet-high', 'ext-pi'),
    ('base-pi-opus-medium', 'base-pi'),
    ('base-pi-sonnet-high', 'ext-pi-opus-medium-sonnet-high'),
    ('base-pi-sonnet-high', 'base-pi-opus-medium'),
    ('ext-pi', 'base-pi'),
]
report(N, P)
