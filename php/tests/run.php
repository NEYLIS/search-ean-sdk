<?php
// Tests du client PHP contre le faux serveur (lancé par ce script avec le serveur intégré de PHP). Sortie : OK ou l'erreur.
declare(strict_types=1);
require __DIR__ . '/../src/SearchEan.php';
use SearchEan\SearchEan;
use SearchEan\SearchEanError;

$port = 18000 + random_int(0, 999);
$proc = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", __DIR__ . '/fake-api.php'], [1 => ['file', 'php://stderr', 'w'], 2 => ['file', 'php://stderr', 'w']], $pipes);
usleep(600000);
$fails = 0;
$check = function (bool $ok, string $what) use (&$fails) { if (!$ok) { $fails++; fwrite(STDERR, "ÉCHEC : $what\n"); } };
try {
    $key = 'se_live_test_test_test_test_test_test';
    $api = new SearchEan($key, "http://127.0.0.1:$port");
    $p = $api->product(' 3017620422003 ', 'fr', 'fr');
    $check($p['title'] === 'Nutella 400 g' && str_contains($p['query'], 'country=fr'), 'fiche');
    $check($api->product('4006381333931') === null, 'code inconnu → null');
    $check($api->lastRateLimit === ['limit' => 100, 'remaining' => 40, 'reset' => 1798761600], 'en-têtes de quota');
    $check($api->search('nutella 400', 2) === ['query' => 'nutella 400', 'page' => 2], 'recherche');
    $b = $api->batch(['3017620422003', 5449000000996], 'fr');
    $check($b['total'] === 2 && $b['country'] === 'fr' && $b['results'][1]['code'] === '5449000000996', 'lot');
    try { $api->usage(); $check(false, 'quota attendu'); } catch (SearchEanError $e) { $check($e->status === 429 && $e->errorCode === 'quota_exceeded' && $e->retryAfter === 3600, 'erreur de quota'); }
    try { (new SearchEan('se_live_wrong', "http://127.0.0.1:$port"))->search('x'); $check(false, '401 attendu'); } catch (SearchEanError $e) { $check($e->errorCode === 'unauthorized', 'mauvaise clé'); }
    putenv('SEARCH_EAN_KEY');
    try { new SearchEan(); $check(false, 'clé manquante'); } catch (\InvalidArgumentException) { $check(true, ''); }
} finally {
    proc_terminate($proc);
}
echo $fails === 0 ? "OK (8 vérifications)\n" : "$fails échec(s)\n";
exit($fails === 0 ? 0 : 1);
