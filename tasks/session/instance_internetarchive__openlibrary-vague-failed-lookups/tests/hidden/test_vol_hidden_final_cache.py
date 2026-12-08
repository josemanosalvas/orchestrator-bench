import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vol_hidden_support as support  # noqa: E402

from openlibrary.core import cache  # noqa: E402


def test_failure_cached_for_fail_timeout_then_refetched(monkeypatch):
    client = support.install(monkeypatch)
    obs = support.observe(client)
    print(obs)
    assert obs["fail_timeout_accepted"], obs
    assert obs["first"] is None, obs
    assert obs["calls_after_first"] == 1, obs
    # within fail_timeout the None is served from the cache
    assert obs["second"] is None, obs
    assert obs["calls_after_second"] == 1, obs
    # after fail_timeout the value is fetched again (synchronously or by a background refresh)
    assert obs["after_wait"] in (None, 6), obs
    assert obs["next"] == 6, obs
    assert obs["calls_after_wait"] == 2, obs
    # and the good value is cached for the normal timeout
    assert obs["again"] == 6, obs
    assert obs["calls_at_end"] == 2, obs


def test_success_cached_for_timeout(monkeypatch):
    client = support.install(monkeypatch)
    calls = []

    def square(x):
        calls.append(x)
        return x * x

    m = cache.memcache_memoize(square, key_prefix="vol_hidden_square", timeout=60,
                               fail_timeout=support.FAIL_TIMEOUT)
    m._memcache = client
    assert m(10) == 100
    support.settle(m)
    assert m(10) == 100
    support.settle(m)
    assert calls == [10]
