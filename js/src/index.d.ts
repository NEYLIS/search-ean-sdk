/** Types of the Search-EAN API client. Docs: https://search-ean.com/en/api */

export declare const VERSION: string;

export interface Codes {
  gtin14: string;
  ean13: string | null;
  upc: string | null;
  ean8: string | null;
  isbn13: string | null;
}

export interface Product extends Codes {
  title: string;
  brand: string | null;
  mpn: string | null;
  /** Google product category path, root first. */
  category: string[] | null;
  image: string | null;
  countries: string[];
}

export interface SearchResult extends Codes {
  title: string;
  brand: string | null;
  category: string | null;
  image: string | null;
}

export interface SearchPage {
  query: string;
  page: number;
  pages: number;
  total: number;
  total_capped: boolean;
  results: SearchResult[];
}

export type BatchRow =
  | ({ code: string; status: "found"; title: string | null; brand: string | null; category: string | null; image: string | null } & Codes)
  | { code: string; status: "not_found" | "invalid" };

export interface BatchResult {
  country: string | null;
  lang: string;
  total: number;
  found: number;
  not_found: number;
  invalid: number;
  /** Requests counted against the plan (found codes). */
  counted: number;
  results: BatchRow[];
}

export interface Usage {
  plan: string;
  period_end: string;
  requests: { used: number; limit: number; remaining: number };
  rate_per_second: number;
}

export type Lang = "en" | "fr" | "de" | "it" | "es" | "nl" | "pt";
export interface Options {
  /** Two-letter country (fr, uk, de…). Default: all countries. */
  country?: string;
  /** Language of category names. Default: en. */
  lang?: Lang;
}

export declare class SearchEanError extends Error {
  status: number;
  /** Stable code: unauthorized, not_found, invalid_code, quota_exceeded, rate_limited, too_many_codes… */
  code: string;
  retryAfter: number | null;
}

export declare class SearchEan {
  constructor(apiKey?: string, options?: { baseUrl?: string; timeoutMs?: number; fetch?: typeof fetch });
  lastRateLimit: { limit?: number; remaining?: number; reset?: number };
  product(code: string | number, options?: Options): Promise<Product | null>;
  search(query: string, options?: Options & { page?: number }): Promise<SearchPage>;
  batch(codes: Iterable<string | number>, options?: Options): Promise<BatchResult>;
  usage(): Promise<Usage>;
}
