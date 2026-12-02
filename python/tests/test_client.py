"""Tests of the Python client against a local fake of api.search-ean.com (no network)."""

import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from searchean import SearchEan, SearchEanError  # noqa: E402

KEY = "se_live_test_test_test_test_test_test"


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *args):  # silence
        pass

    def _send(self, status, body, headers=None):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        for k, v in {"X-RateLimit-Limit": "100", "X-RateLimit-Remaining": "42", "X-RateLimit-Reset": "1798761600", **(headers or {})}.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def _auth(self):
        if self.headers.get("Authorization") != f"Bearer {KEY}":
            self._send(401, {"error": {"code": "unauthorized", "message": "Missing or invalid API key."}})
            return False
        return True

    def do_GET(self):
        if not self._auth():
            return
        if self.path.startswith("/v1/products/3017620422003"):
            return self._send(200, {"gtin14": "03017620422003", "ean13": "3017620422003", "title": "Nutella 400 g", "query": self.path})
        if self.path.startswith("/v1/products/"):
            return self._send(404, {"error": {"code": "not_found", "message": "No product."}})
        if self.path.startswith("/v1/search"):
            return self._send(200, {"query": "nutella", "page": 1, "results": [], "path": self.path})
        if self.path == "/v1/usage":
            return self._send(429, {"error": {"code": "quota_exceeded", "message": "Monthly quota reached."}}, {"Retry-After": "3600"})
        return self._send(404, {"error": {"code": "not_found", "message": "?"}})

    def do_POST(self):
        if not self._auth():
            return
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self._send(200, {"total": len(body["codes"]), "found": 1, "results": [{"code": c, "status": "found"} for c in body["codes"]], "country": body.get("country")})


class ClientTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), Fake)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.api = SearchEan(KEY, base_url=f"http://127.0.0.1:{cls.server.server_port}")

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def test_product_found_and_unknown(self):
        p = self.api.product(" 3017620422003 ", country="fr", lang="fr")
        self.assertEqual(p["title"], "Nutella 400 g")
        self.assertIn("country=fr", p["query"])
        self.assertIsNone(self.api.product("4006381333931"))
        self.assertEqual(self.api.last_rate_limit, {"limit": 100, "remaining": 42, "reset": 1798761600})

    def test_search_and_batch(self):
        self.assertIn("q=nutella+400", self.api.search("nutella 400")["path"])
        b = self.api.batch(["3017620422003", 5449000000996], country="fr")
        self.assertEqual(b["total"], 2)
        self.assertEqual(b["country"], "fr")

    def test_errors(self):
        with self.assertRaises(SearchEanError) as e:
            self.api.usage()
        self.assertEqual((e.exception.status, e.exception.code, e.exception.retry_after), (429, "quota_exceeded", 3600))
        bad = SearchEan("se_live_wrong", base_url=self.api.base_url)
        with self.assertRaises(SearchEanError) as e2:
            bad.search("x")
        self.assertEqual(e2.exception.code, "unauthorized")

    def test_missing_key(self):
        import os
        os.environ.pop("SEARCH_EAN_KEY", None)
        with self.assertRaises(ValueError):
            SearchEan()


if __name__ == "__main__":
    unittest.main()
