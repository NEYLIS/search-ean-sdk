# Search-EAN for Google Sheets

1. In your sheet: **Extensions > Apps Script**, paste `SearchEan.gs`, save.
2. Reload the sheet, then **Search-EAN > Set API key** and paste your key (create it on https://search-ean.com/en/account).
3. Use the formula:

| Formula | Result |
|---|---|
| `=SEARCHEAN(A2)` | title |
| `=SEARCHEAN(A2; "brand")` | brand (also `category`, `image`, `ean13`, `gtin14`, `upc`, `isbn13`, `mpn`, `countries`) |
| `=SEARCHEAN(A2; "title"; "fr")` | title for France |
| `=SEARCHEAN(A2:A50)` | one title per row |

Each found product counts as 1 request of your plan. Results are cached 6 hours, so recalculating does not spend your
quota again; unknown codes are free. The key stays in your Google user properties, never in the sheet.
