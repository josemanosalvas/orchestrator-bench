A code repository is available in the `/app` directory. Your task is to make the following change.

# Pass the site explicitly in the book-import code

The package `openlibrary/catalog/add_book` (`__init__.py`, `load_book.py` and `match.py`) reads the global `web.ctx.site` in 19 places, which ties the import logic to a web request.

Give every module-level function of the package that uses the site, directly or through a function it calls, a parameter named `site`, and pass it as `site=...` on every call of such a function inside the package.

- `load()` and `update_ia_metadata_for_ol_edition()` are called from other packages. There `site` defaults to `None`, which means `web.ctx.site`. They are the only two places that still read `web.ctx.site`, once each.
- In every other function `site` is a required keyword-only parameter.

Behaviour must not change otherwise. Update the package's own tests (`openlibrary/catalog/add_book/tests/`) so that they pass the `mock_site` fixture explicitly wherever they call a changed function, and update the stand-ins they monkeypatch in. Leave all other tests as they are.
