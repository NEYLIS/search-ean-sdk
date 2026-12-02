<?php
// Faux api.search-ean.com pour les tests (serveur intégré de PHP : php -S 127.0.0.1:PORT tests/fake-api.php).
const KEY = 'se_live_test_test_test_test_test_test';
function send(int $status, array $body, array $headers = []): void {
    http_response_code($status);
    header('Content-Type: application/json');
    header('X-RateLimit-Limit: 100');
    header('X-RateLimit-Remaining: 40');
    header('X-RateLimit-Reset: 1798761600');
    foreach ($headers as $h) header($h);
    echo json_encode($body);
}
if (($_SERVER['HTTP_AUTHORIZATION'] ?? '') !== 'Bearer ' . KEY) { send(401, ['error' => ['code' => 'unauthorized', 'message' => 'Missing or invalid API key.']]); return; }
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $b = json_decode(file_get_contents('php://input'), true);
    send(200, ['total' => count($b['codes']), 'country' => $b['country'] ?? null, 'results' => array_map(fn ($c) => ['code' => $c, 'status' => 'found'], $b['codes'])]);
} elseif ($path === '/v1/products/3017620422003') {
    send(200, ['title' => 'Nutella 400 g', 'query' => $_SERVER['QUERY_STRING'] ?? '']);
} elseif (str_starts_with($path, '/v1/products/')) {
    send(404, ['error' => ['code' => 'not_found', 'message' => 'No product.']]);
} elseif ($path === '/v1/search') {
    send(200, ['query' => $_GET['q'] ?? '', 'page' => (int) ($_GET['page'] ?? 0)]);
} else {
    send(429, ['error' => ['code' => 'quota_exceeded', 'message' => 'Monthly quota reached.']], ['Retry-After: 3600']);
}
