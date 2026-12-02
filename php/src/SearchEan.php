<?php

declare(strict_types=1);

namespace SearchEan;

/**
 * Search-EAN API client for PHP 8.1+ (no dependencies: PHP streams, `allow_url_fopen`, `openssl` for HTTPS).
 *
 *   $api = new \SearchEan\SearchEan(getenv('SEARCH_EAN_KEY'));
 *   $product = $api->product('3017620422003');   // null if unknown (not counted)
 *
 * Docs: https://search-ean.com/en/api
 */
final class SearchEan
{
    public const VERSION = '0.1.0';

    private string $apiKey;
    private string $baseUrl;
    private float $timeout;
    /** @var array{limit?: int, remaining?: int, reset?: int} Quota headers of the last response. */
    public array $lastRateLimit = [];

    public function __construct(?string $apiKey = null, string $baseUrl = 'https://api.search-ean.com', float $timeout = 30.0)
    {
        $key = $apiKey ?? (getenv('SEARCH_EAN_KEY') ?: '');
        if ($key === '') {
            throw new \InvalidArgumentException('Missing API key: pass it or set SEARCH_EAN_KEY (create one on https://search-ean.com/en/account)');
        }
        $this->apiKey = $key;
        $this->baseUrl = rtrim($baseUrl, '/');
        $this->timeout = $timeout;
    }

    /** Product by barcode (EAN-13/8, UPC-A/E, ISBN-10/13, GTIN-14); null if unknown (not counted). */
    public function product(string $code, ?string $country = null, ?string $lang = null): ?array
    {
        try {
            return $this->request('GET', '/v1/products/' . rawurlencode(trim($code)), ['country' => $country, 'lang' => $lang]);
        } catch (SearchEanError $e) {
            if ($e->status === 404) {
                return null;
            }
            throw $e;
        }
    }

    /** Search by name or brand; one results page = one request. */
    public function search(string $query, int $page = 1, ?string $country = null, ?string $lang = null): array
    {
        return $this->request('GET', '/v1/search', ['q' => $query, 'page' => $page, 'country' => $country, 'lang' => $lang]);
    }

    /**
     * Up to 1000 codes in one call; only found codes are counted. Results keep the input order.
     * @param iterable<string|int> $codes
     */
    public function batch(iterable $codes, ?string $country = null, ?string $lang = null): array
    {
        $body = ['codes' => array_map('strval', is_array($codes) ? array_values($codes) : iterator_to_array($codes, false))];
        if ($country !== null) {
            $body['country'] = $country;
        }
        if ($lang !== null) {
            $body['lang'] = $lang;
        }
        return $this->request('POST', '/v1/batch', [], $body);
    }

    /** Plan and usage this month (not counted). */
    public function usage(): array
    {
        return $this->request('GET', '/v1/usage');
    }

    private function request(string $method, string $path, array $params = [], ?array $body = null): array
    {
        $query = http_build_query(array_filter($params, static fn ($v) => $v !== null));
        $url = $this->baseUrl . $path . ($query !== '' ? '?' . $query : '');
        $headers = ['Authorization: Bearer ' . $this->apiKey, 'Accept: application/json', 'User-Agent: search-ean-php/' . self::VERSION];
        $options = ['method' => $method, 'timeout' => $this->timeout, 'ignore_errors' => true];
        if ($body !== null) {
            $headers[] = 'Content-Type: application/json';
            $options['content'] = json_encode($body, JSON_THROW_ON_ERROR);
        }
        $options['header'] = implode("\r\n", $headers);
        $raw = @file_get_contents($url, false, stream_context_create(['http' => $options]));
        $responseHeaders = $http_response_header ?? [];
        if ($raw === false || $responseHeaders === []) {
            throw new SearchEanError(0, 'network_error', 'Could not reach ' . $this->baseUrl);
        }
        $status = (int) (explode(' ', $responseHeaders[0])[1] ?? 0);
        $named = [];
        foreach (array_slice($responseHeaders, 1) as $line) {
            $parts = explode(':', $line, 2);
            if (count($parts) === 2) {
                $named[strtolower(trim($parts[0]))] = trim($parts[1]);
            }
        }
        $rate = [];
        foreach (['limit', 'remaining', 'reset'] as $name) {
            if (isset($named["x-ratelimit-$name"]) && ctype_digit($named["x-ratelimit-$name"])) {
                $rate[$name] = (int) $named["x-ratelimit-$name"];
            }
        }
        if ($rate !== []) {
            $this->lastRateLimit = $rate;
        }
        $data = json_decode($raw, true);
        if ($status < 200 || $status >= 300) {
            $retry = isset($named['retry-after']) && ctype_digit($named['retry-after']) ? (int) $named['retry-after'] : null;
            throw new SearchEanError($status, $data['error']['code'] ?? 'http_error', $data['error']['message'] ?? "HTTP $status", $retry);
        }
        return is_array($data) ? $data : [];
    }
}

/** API error: HTTP status, stable error code (quota_exceeded, rate_limited, invalid_code…), message, Retry-After. */
final class SearchEanError extends \RuntimeException
{
    public function __construct(public readonly int $status, public readonly string $errorCode, string $message, public readonly ?int $retryAfter = null)
    {
        parent::__construct("$status $errorCode: $message", $status);
    }
}
