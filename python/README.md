# searchean (Python)

```bash
pip install git+https://github.com/NEYLIS/search-ean-sdk#subdirectory=python   # not on PyPI yet
```

```python
from searchean import SearchEan, SearchEanError

api = SearchEan()  # reads SEARCH_EAN_KEY
product = api.product("3017620422003", country="fr", lang="en")   # None if unknown (not counted)
page = api.search("nutella 400", country="fr")
result = api.batch(["3017620422003", "5449000000996"])           # up to 1000 codes, only found ones count
print(api.usage()["requests"], api.last_rate_limit)
```

Errors raise `SearchEanError` with `status`, `code` (`quota_exceeded`, `rate_limited`, `invalid_code`…), `message` and
`retry_after`. No dependencies (standard library only). Tests: `python -m unittest discover -s tests`.
