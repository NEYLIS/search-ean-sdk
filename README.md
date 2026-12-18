# Search-EAN SDK

Small clients for the [Search-EAN API](https://search-ean.com/en/api): product data by barcode (EAN-13, EAN-8, UPC-A/E,
ISBN-10/13, GTIN-14), search by name, batches of up to 1,000 codes, monthly usage.

| Folder | What |
|---|---|
| [`python/`](python) | Python 3.9+, standard library only |
| [`js/`](js) | JavaScript / TypeScript (types included), Node 18+, Deno, Bun |
| [`php/`](php) | PHP 8.1+, no dependencies |
| [`google-sheets/`](google-sheets) | `=SEARCHEAN(A2)` formula for Google Sheets (Apps Script) |

Get a free key (100 requests a month) on https://search-ean.com/en/account. Only successful lookups count; unknown codes
are free. AI assistants can also use the MCP server at `https://api.search-ean.com/mcp`.

All clients share the same shape: `product(code)` (null/None if unknown), `search(query)`, `batch(codes)`, `usage()`,
and an error type with the HTTP `status`, a stable `code` (`quota_exceeded`, `rate_limited`, `invalid_code`…) and the
`Retry-After` value. Keep your key on the server side.

## License

MIT, © 2026 Neylis SAS. See [LICENSE](LICENSE).

## Tests

```bash
cd python && python -m unittest discover -s tests
cd js && node --test test/
cd php && php tests/run.php
```

Each suite runs against a local fake of the API (no network, no key needed).
