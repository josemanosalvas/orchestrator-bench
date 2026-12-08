A code repository is available in the `/app` directory.

A failed Amazon lookup comes back as None and `memcache_memoize` keeps that None for the whole timeout (a week for Amazon). That's why vendors.py and the related-carousel code each carry their own workaround. Fix it in `memcache_memoize` so failures don't stick, and drop the workarounds.
