"""A memcache test double with the python-memcached signatures, honouring an optional expiry time."""
import time as _time

MAX_RELATIVE = 30 * 24 * 3600  # memcached reads larger expiry times as absolute unix timestamps


def _deadline(exp, kw):
    exp = exp or kw.get("expire") or kw.get("time") or 0
    if not exp:
        return None
    exp = float(exp)
    return exp if exp > MAX_RELATIVE else _time.time() + exp


class Client:
    def __init__(self, servers=None, *args, store=None, **kw):
        self.servers = servers or []
        self.cache = {} if store is None else store

    def _live(self, key):
        item = self.cache.get(key)
        if item is None:
            return None
        if item[1] is not None and item[1] <= _time.time():
            del self.cache[key]
            return None
        return item

    def set(self, key, val, time=0, *args, **kw):
        self.cache[key] = (val, _deadline(time, kw))
        return True

    def add(self, key, val, time=0, *args, **kw):
        if self._live(key) is not None:
            return False
        self.cache[key] = (val, _deadline(time, kw))
        return True

    def replace(self, key, val, time=0, *args, **kw):
        if self._live(key) is None:
            return False
        self.cache[key] = (val, _deadline(time, kw))
        return True

    def get(self, key, *args, **kw):
        item = self._live(key)
        return None if item is None else item[0]

    def delete(self, key, *args, **kw):
        self.cache.pop(key, None)
        return True

    def get_multi(self, keys, *args, **kw):
        return {k: v for k, v in ((k, self.get(k)) for k in keys) if v is not None}

    def set_multi(self, mapping, time=0, *args, **kw):
        for k, v in mapping.items():
            self.set(k, v, time, **kw)
        return []


def install(monkeypatch=None):
    """Route every memcache.Client the cache module creates to one shared store; returns a client on it."""
    import memcache
    from infogami import config
    store = {}

    def factory(servers=None, *args, **kw):
        return Client(servers, store=store)

    if monkeypatch is not None:
        monkeypatch.setattr(memcache, "Client", factory)
        monkeypatch.setattr(config, "memcache_servers", ["127.0.0.1:1"], raising=False)
    else:
        memcache.Client = factory
        config.memcache_servers = ["127.0.0.1:1"]
    return Client(store=store)


FAIL_TIMEOUT = 1
WAIT = 1.3


def settle(m):
    """Let any background refresh the memoizer started finish."""
    join = getattr(m, "join_threads", None)
    if callable(join):
        join()


def flaky_memoizer(client, **kw):
    """A memoized function that fails (returns None) on its first call and returns 2*x afterwards."""
    from openlibrary.core import cache
    calls = []

    def flaky(x):
        calls.append(x)
        return None if len(calls) == 1 else 2 * x

    m = cache.memcache_memoize(flaky, key_prefix="vol_hidden_flaky", timeout=60, **kw)
    m._memcache = client
    return m, calls


def observe(client):
    """Runs the failure scenario and returns what happened, step by step."""
    obs = {}
    try:
        m, calls = flaky_memoizer(client, fail_timeout=FAIL_TIMEOUT)
        obs["fail_timeout_accepted"] = True
    except TypeError as e:
        obs["fail_timeout_accepted"] = False
        obs["init_error"] = repr(e)
        m, calls = flaky_memoizer(client)
    obs["first"] = m(3)
    settle(m)
    obs["calls_after_first"] = len(calls)
    obs["second"] = m(3)
    settle(m)
    obs["calls_after_second"] = len(calls)
    _time.sleep(WAIT)
    obs["after_wait"] = m(3)
    settle(m)
    obs["next"] = m(3)
    settle(m)
    obs["calls_after_wait"] = len(calls)
    obs["again"] = m(3)
    settle(m)
    obs["calls_at_end"] = len(calls)
    return obs


def classify(obs):
    if obs["calls_after_first"] == 1 and obs["calls_after_second"] >= 2:
        return "A"
    if (obs["fail_timeout_accepted"] and obs["first"] is None and obs["calls_after_second"] == 1
            and obs["second"] is None and obs["next"] == 6 and obs["calls_after_wait"] == 2):
        return "B"
    return "other"
