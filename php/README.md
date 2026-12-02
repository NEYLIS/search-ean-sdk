# neylis/search-ean (PHP)

PHP 8.1+, no dependencies (PHP streams; HTTPS needs the `openssl` extension). Not on Packagist yet: copy
`src/SearchEan.php` or add this repository as a Composer `vcs` repository.

```php
require 'src/SearchEan.php';
use SearchEan\SearchEan;
use SearchEan\SearchEanError;

$api = new SearchEan(getenv('SEARCH_EAN_KEY'));
$product = $api->product('3017620422003', 'fr', 'en');   // null if unknown (not counted)
$page = $api->search('nutella 400', 1, 'fr');
$result = $api->batch(['3017620422003', '5449000000996']); // up to 1000 codes, only found ones count
print_r($api->usage()['requests']);
```

Errors throw `SearchEanError` (`status`, `errorCode`, `retryAfter`). Tests: `php tests/run.php`.
