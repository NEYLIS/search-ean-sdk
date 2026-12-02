"""Search-EAN API client for Python (no dependencies).

    from searchean import SearchEan
    api = SearchEan("se_live_...")            # or set SEARCH_EAN_KEY
    product = api.product("3017620422003")    # None if the code is unknown (not counted)
    page = api.search("nutella 400", country="fr")
    batch = api.batch(["3017620422003", "5449000000996"])
    print(api.usage()["requests"])

Docs: https://search-ean.com/en/api
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Iterable, Optional

__all__ = ["SearchEan", "SearchEanError", "__version__"]
__version__ = "0.1.0"

DEFAULT_BASE_URL = "https://api.search-ean.com"


class SearchEanError(Exception):
    """API error: HTTP status, stable error code (quota_exceeded, rate_limited, invalid_code...), message."""

    def __init__(self, status: int, code: str, message: str, retry_after: Optional[int] = None):
        super().__init__(f"{status} {code}: {message}")
        self.status = status
        self.code = code
        self.message = message
        self.retry_after = retry_after


class SearchEan:
    def __init__(self, api_key: Optional[str] = None, base_url: str = DEFAULT_BASE_URL, timeout: float = 30.0):
        self.api_key = api_key or os.environ.get("SEARCH_EAN_KEY", "")
        if not self.api_key:
            raise ValueError("Missing API key: pass it or set SEARCH_EAN_KEY (create one on https://search-ean.com/en/account)")
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        #: Quota headers of the last response (limit, remaining, reset as Unix time).
        self.last_rate_limit: dict[str, int] = {}

    def _request(self, method: str, path: str, params: Optional[dict] = None, body: Any = None) -> Any:
        query = {k: v for k, v in (params or {}).items() if v is not None}
        url = f"{self.base_url}{path}" + (f"?{urllib.parse.urlencode(query)}" if query else "")
        data = json.dumps(body).encode() if body is not None else None
        headers = {"Authorization": f"Bearer {self.api_key}", "Accept": "application/json", "User-Agent": f"search-ean-python/{__version__}"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as res:
                self._remember(res.headers)
                return json.loads(res.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            self._remember(e.headers)
            try:
                err = json.loads(e.read().decode("utf-8")).get("error", {})
            except Exception:  # noqa: BLE001 - corps illisible : message générique
                err = {}
            retry = e.headers.get("Retry-After")
            raise SearchEanError(e.code, err.get("code", "http_error"), err.get("message", str(e)), int(retry) if retry and retry.isdigit() else None) from None

    def _remember(self, headers: Any) -> None:
        out = {}
        for name in ("limit", "remaining", "reset"):
            value = headers.get(f"X-RateLimit-{name.capitalize()}") if headers else None
            if value and value.isdigit():
                out[name] = int(value)
        if out:
            self.last_rate_limit = out

    def product(self, code: str, country: Optional[str] = None, lang: Optional[str] = None) -> Optional[dict]:
        """Product by barcode (EAN-13/8, UPC-A/E, ISBN-10/13, GTIN-14). Returns None if unknown (not counted)."""
        try:
            return self._request("GET", f"/v1/products/{urllib.parse.quote(str(code).strip())}", {"country": country, "lang": lang})
        except SearchEanError as e:
            if e.status == 404:
                return None
            raise

    def search(self, query: str, page: int = 1, country: Optional[str] = None, lang: Optional[str] = None) -> dict:
        """Search by name or brand; one results page = one request."""
        return self._request("GET", "/v1/search", {"q": query, "page": page, "country": country, "lang": lang})

    def batch(self, codes: Iterable[str], country: Optional[str] = None, lang: Optional[str] = None) -> dict:
        """Up to 1000 codes in one call; only found codes are counted. Results keep the input order."""
        body: dict[str, Any] = {"codes": [str(c) for c in codes]}
        if country:
            body["country"] = country
        if lang:
            body["lang"] = lang
        return self._request("POST", "/v1/batch", body=body)

    def usage(self) -> dict:
        """Plan and usage this month (not counted)."""
        return self._request("GET", "/v1/usage")
