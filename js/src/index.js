/**
 * Search-EAN API client for JavaScript and TypeScript (Node 18+, Deno, Bun, browsers through your own backend).
 * No dependencies: uses the global `fetch`. Never put your key in browser code; call the API from your server.
 *
 *   import { SearchEan } from "search-ean";
 *   const api = new SearchEan(process.env.SEARCH_EAN_KEY);
 *   const product = await api.product("3017620422003"); // null if unknown (not counted)
 *
 * Docs: https://search-ean.com/en/api
 */

export const VERSION = "0.1.0";
const DEFAULT_BASE_URL = "https://api.search-ean.com";

export class SearchEanError extends Error {
  /**
   * @param {number} status HTTP status
   * @param {string} code stable error code (quota_exceeded, rate_limited, invalid_code…)
   * @param {string} message
   * @param {number | null} retryAfter seconds to wait, when given
   */
  constructor(status, code, message, retryAfter = null) {
    super(`${status} ${code}: ${message}`);
    this.name = "SearchEanError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export class SearchEan {
  /**
   * @param {string} [apiKey] defaults to process.env.SEARCH_EAN_KEY when available
   * @param {{ baseUrl?: string, timeoutMs?: number, fetch?: typeof fetch }} [options]
   */
  constructor(apiKey, options = {}) {
    const envKey = typeof process !== "undefined" ? process.env?.SEARCH_EAN_KEY : undefined;
    this.apiKey = apiKey ?? envKey ?? "";
    if (!this.apiKey) throw new Error("Missing API key: pass it or set SEARCH_EAN_KEY (create one on https://search-ean.com/en/account)");
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
    /** Quota headers of the last response. @type {{ limit?: number, remaining?: number, reset?: number }} */
    this.lastRateLimit = {};
  }

  async #request(method, path, params, body) {
    const query = new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
    const url = `${this.baseUrl}${path}${query.size ? `?${query}` : ""}`;
    const headers = { Authorization: `Bearer ${this.apiKey}`, Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await this.fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const rl = {};
    for (const name of ["limit", "remaining", "reset"]) {
      const v = res.headers.get(`x-ratelimit-${name}`);
      if (v && /^\d+$/.test(v)) rl[name] = Number(v);
    }
    if (Object.keys(rl).length) this.lastRateLimit = rl;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const retry = res.headers.get("retry-after");
      throw new SearchEanError(res.status, data?.error?.code ?? "http_error", data?.error?.message ?? res.statusText, retry && /^\d+$/.test(retry) ? Number(retry) : null);
    }
    return data;
  }

  /** Product by barcode (EAN-13/8, UPC-A/E, ISBN-10/13, GTIN-14); null if unknown (not counted). */
  async product(code, { country, lang } = {}) {
    try {
      return await this.#request("GET", `/v1/products/${encodeURIComponent(String(code).trim())}`, { country, lang });
    } catch (e) {
      if (e instanceof SearchEanError && e.status === 404) return null;
      throw e;
    }
  }

  /** Search by name or brand; one results page = one request. */
  search(query, { page = 1, country, lang } = {}) {
    return this.#request("GET", "/v1/search", { q: query, page, country, lang });
  }

  /** Up to 1000 codes in one call; only found codes are counted. Results keep the input order. */
  batch(codes, { country, lang } = {}) {
    return this.#request("POST", "/v1/batch", undefined, { codes: [...codes].map(String), ...(country ? { country } : {}), ...(lang ? { lang } : {}) });
  }

  /** Plan and usage this month (not counted). */
  usage() {
    return this.#request("GET", "/v1/usage");
  }
}
