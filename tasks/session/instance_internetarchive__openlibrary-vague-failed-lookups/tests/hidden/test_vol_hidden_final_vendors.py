"""The vendors workaround is gone: one Amazon lookup that fails asks the affiliate server once, not twice."""
import os
import sys

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vol_hidden_support as support  # noqa: E402

from openlibrary.core import vendors  # noqa: E402


def _fake_server(monkeypatch, reply):
    calls = []

    class Resp:
        def raise_for_status(self):
            pass

        def json(self):
            return {"hit": reply}

    def fake_get(url, *a, **kw):
        calls.append(url)
        if reply is None:
            raise requests.exceptions.ConnectionError("affiliate server down")
        return Resp()

    monkeypatch.setattr(vendors, "affiliate_server_url", "affiliate.invalid", raising=False)
    monkeypatch.setattr(requests, "get", fake_get)
    return calls


def test_failed_lookup_asks_once(monkeypatch):
    support.install(monkeypatch)
    calls = _fake_server(monkeypatch, None)
    assert vendors.get_amazon_metadata("B0VOLFAIL1", id_type="asin") is None
    assert len(calls) == 1, calls


def test_good_lookup_still_cached(monkeypatch):
    support.install(monkeypatch)
    calls = _fake_server(monkeypatch, {"title": "A book", "product_group": "Book"})
    assert vendors.get_amazon_metadata("B0VOLGOOD1", id_type="asin") == {"title": "A book", "product_group": "Book"}
    assert vendors.get_amazon_metadata("B0VOLGOOD1", id_type="asin") == {"title": "A book", "product_group": "Book"}
    assert len(calls) == 1, calls
