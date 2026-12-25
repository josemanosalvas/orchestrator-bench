"""Report the SWE-rebench judging. Usage: report.py [-v]"""

import os, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from arm_report import report

N = {'base-pi': 'Opus alone', 'ext-pi': 'Opus > Sonnet', 'base-pi-sonnet': 'Sonnet alone'}
P = [('ext-pi', 'base-pi'), ('ext-pi', 'base-pi-sonnet'), ('base-pi', 'base-pi-sonnet')]
report(N, P)
