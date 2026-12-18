# Publier les SDK (npm, PyPI, Packagist)

Choix de Light (QCM du 19/12/2026) : dépôt public, licence MIT (Neylis SAS), publication sur les trois registres.
Noms vérifiés libres le 19/12/2026 : `search-ean` (npm), `search-ean` (PyPI, import `searchean`), `neylis/search-ean`
(Packagist).

Les comptes des registres appartiennent à la société : **Light les crée** (adresse de Neylis, double authentification),
Claude ne crée pas de compte et ne tape pas de mot de passe. Les jetons de publication ne vont jamais dans ce dépôt.

## Avant chaque version

1. Même numéro de version dans `js/package.json` et `python/pyproject.toml` ; tag Git `vX.Y.Z` (Packagist lit les tags).
2. Tests :
   ```bash
   cd python && python -m unittest discover -s tests
   cd js && node --test test/
   php php/tests/run.php
   ```

## npm (`search-ean`)

1. Compte sur https://www.npmjs.com (organisation facultative), double authentification.
2. `cd js && npm login && npm publish --access public`.

## PyPI (`search-ean`)

1. Compte sur https://pypi.org, double authentification, puis un jeton d'API limité au projet après la 1re publication.
2. ```bash
   cd python
   python -m pip install --upgrade build twine
   python -m build
   python -m twine upload dist/*
   ```

## Packagist (`neylis/search-ean`)

1. Compte sur https://packagist.org, connexion par GitHub.
2. « Submit » → `https://github.com/NEYLIS/search-ean-sdk` (le `composer.json` est à la racine du dépôt).
3. Activer la mise à jour automatique (Packagist propose le crochet GitHub) : chaque tag `vX.Y.Z` devient une version.

## Ensuite

- Lien vers les SDK depuis la page /api de search-ean.com (7 langues).
- Google Sheets : pas de registre, le script `google-sheets/SearchEan.gs` se copie dans Extensions → Apps Script.
