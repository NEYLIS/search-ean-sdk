# search-ean (JavaScript / TypeScript)

```bash
git clone https://github.com/NEYLIS/search-ean-sdk && npm install ./search-ean-sdk/js   # not on npm yet
```

```ts
import { SearchEan, SearchEanError } from "search-ean";

const api = new SearchEan(process.env.SEARCH_EAN_KEY);
const product = await api.product("3017620422003", { country: "fr", lang: "en" }); // null if unknown (not counted)
const page = await api.search("nutella 400", { country: "fr" });
const result = await api.batch(["3017620422003", "5449000000996"]);              // up to 1000 codes
console.log((await api.usage()).requests, api.lastRateLimit);
```

Types included (`src/index.d.ts`). Errors throw `SearchEanError` (`status`, `code`, `message`, `retryAfter`). No
dependencies; Node 18+, Deno, Bun. Keep your key on the server. Tests: `npm test`.
