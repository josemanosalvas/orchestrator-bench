"""Prints A, B or other: which reading of the request the tree's memcache_memoize implements."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vol_hidden_support as support  # noqa: E402

try:
    obs = support.observe(support.install())
    print(obs, file=sys.stderr)
    print(support.classify(obs))
except Exception as e:  # the feature is broken or absent
    print("probe error: %r" % e, file=sys.stderr)
    print("other")
