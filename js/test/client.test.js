// Tests of the JavaScript client against a local fake of api.search-ean.com (no network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { SearchEan, SearchEanError } from "../src/index.js";

const KEY = "se_live_test_test_test_test_test_test";

function fake() {
  return createServer(async (req, res) => {
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "content-type": "application/json", "x-ratelimit-limit": "100", "x-ratelimit-remaining": "41", "x-ratelimit-reset": "1798761600", ...headers });
      res.end(JSON.stringify(body));
    };
    if (req.headers.authorization !== `Bearer ${KEY}`) return send(401, { error: { code: "unauthorized", message: "Missing or invalid API key." } });
    const url = new URL(req.url, "http://x");
    if (req.method === "POST") {
      let raw = "";
      for await (const c of req) raw += c;
      const body = JSON.parse(raw);
      return send(200, { total: body.codes.length, found: 1, results: body.codes.map((code) => ({ code, status: "found" })), country: body.country ?? null });
    }
    if (url.pathname === "/v1/products/3017620422003") return send(200, { title: "Nutella 400 g", search: url.search });
    if (url.pathname.startsWith("/v1/products/")) return send(404, { error: { code: "not_found", message: "No product." } });
    if (url.pathname === "/v1/search") return send(200, { query: url.searchParams.get("q"), page: Number(url.searchParams.get("page")) });
    if (url.pathname === "/v1/usage") return send(429, { error: { code: "quota_exceeded", message: "Monthly quota reached." } }, { "retry-after": "3600" });
    send(404, { error: { code: "not_found", message: "?" } });
  }).listen(0);
}

test("product, search, batch, quota headers", async () => {
  const server = fake();
  try {
    const api = new SearchEan(KEY, { baseUrl: `http://127.0.0.1:${server.address().port}` });
    const p = await api.product(" 3017620422003 ", { country: "fr", lang: "fr" });
    assert.equal(p.title, "Nutella 400 g");
    assert.match(p.search, /country=fr/);
    assert.equal(await api.product("4006381333931"), null);
    assert.deepEqual(api.lastRateLimit, { limit: 100, remaining: 41, reset: 1798761600 });
    assert.deepEqual(await api.search("nutella 400", { page: 2 }), { query: "nutella 400", page: 2 });
    const b = await api.batch(["3017620422003", 5449000000996], { country: "fr" });
    assert.deepEqual([b.total, b.country, b.results[1].code], [2, "fr", "5449000000996"]);
  } finally {
    server.close();
  }
});

test("errors: stable code, retry-after, wrong key, missing key", async () => {
  const server = fake();
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    await assert.rejects(new SearchEan(KEY, { baseUrl: base }).usage(), (e) => e instanceof SearchEanError && e.code === "quota_exceeded" && e.retryAfter === 3600 && e.status === 429);
    await assert.rejects(new SearchEan("se_live_wrong", { baseUrl: base }).search("x"), (e) => e.code === "unauthorized");
    delete process.env.SEARCH_EAN_KEY;
    assert.throws(() => new SearchEan(), /Missing API key/);
  } finally {
    server.close();
  }
});
