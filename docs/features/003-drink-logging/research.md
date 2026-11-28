# 003 Drink logging: research

Research for [spec.md](spec.md). Gathered on 2026-11-27 by `researcher` subagents and reviewed by the orchestrator. Items marked **unverified** must be checked before the plan, or before the plan of the subfeature that depends on them, is approved.

## Storage

### expo-sqlite

- Supported on Android, iOS, macOS, tvOS, and web (expo-sqlite docs).
- **Web requirements:**
  - Metro must treat `.wasm` files as assets (`config.resolver.assetExts.push('wasm')`).
  - The page must be served with `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`, because the web build needs `SharedArrayBuffer`.
  - In development, the headers are added in `metro.config.js` with `config.server.enhanceMiddleware`. In production, the web host must send them.
- The web build is a prebuilt WebAssembly build of wa-sqlite without full-text search.
- Not available on web: `withExclusiveTransactionAsync()` and the `directory` option of `openDatabaseAsync()`.
- **Unverified:**
  - which browser storage the web build uses (the Origin Private File System (OPFS) or IndexedDB)
  - whether Expo labels web support alpha, beta, or stable
  - how it behaves with two browser tabs open
  - whether Safari supports `Cross-Origin-Embedder-Policy: credentialless`. If it doesn't, the stricter `require-corp` value may be needed.
- **Migrations:** expo-sqlite has no migration interface. Its docs show a manual pattern that tracks the schema version in `PRAGMA user_version` and runs migrations when the database opens.
- **Tests:** the docs don't describe running expo-sqlite in Jest. Migration tests need a SQLite engine that runs in Node.js. Choosing that engine is a plan decision.

### Alternatives considered

- **AsyncStorage** (`@react-native-async-storage/async-storage`): supported on web, where it uses IndexedDB (project README). It's a key-value store with no queries or schema, so it's a poor fit for versioned migrations and date-range queries.
- Expo's database guide covers only cloud databases (Convex, Supabase, Firebase). Those conflict with Principle I.

### Durability of browser storage

- Browser storage is best-effort by default. `navigator.storage.persist()` asks the browser to keep it, and "the browser may or may not honor the request" (MDN Web Docs (MDN)).
- Chromium grants persistence on its own to sites that look important (engagement, installation, notification permission). Firefox asks the user (web.dev).
- Safari deletes "all of a website's script-writable storage after seven days of Safari use without user interaction on the site", including IndexedDB. Web apps added to the Home Screen keep their own day counter (WebKit blog). A 2022 WebKit bug thread reports inconsistent behavior for Home Screen apps.
- So on the web, data can't be guaranteed to survive, whatever storage the app uses. Exporting and restoring data (planned feature 007) is the backstop that Principle II requires.

## Preset caffeine content

**How values were found.** Most values come from the United States Department of Agriculture (USDA) FoodData Central (FDC) database. It lists caffeine in mg per 100 g and gives a gram weight for common servings. The preset's value is:

```
mg per 100 g × serving weight in g ÷ 100
```

rounded to whole mg. For drinks, 1 g is about 1 mL. FDC records were read through the FDC application programming interface (API), because the public record pages returned errors.

**Status key**

- **Verified:** the number was read in the source.
- **Derived:** the number was calculated from verified numbers.
- **Unverified:** the number was seen only in a search snippet.

### Candidate presets

| Preset | Serving | mg | How it was found | Status |
|---|---|---|---|---|
| Brewed coffee | 8 fl oz (237 mL) | 95 | FDC 171890, "Beverages, coffee, brewed, prepared with tap water": 40.0 mg per 100 g; "cup (8 fl oz)" = 237 g. 40 × 2.37 = 94.8 | Derived |
| Espresso, single shot | 1 fl oz (30 mL) | 63 | FDC 171891, "Beverages, coffee, brewed, espresso, restaurant-prepared": 212 mg per 100 g; "fl oz" = 29.6 g. 212 × 0.296 = 62.8 | Derived |
| Espresso, double shot | 2 fl oz (60 mL) | 127 | FDC 2710378, "Coffee, espresso": 212 mg per 100 g; "1 espresso cup (2 fl oz)" = 60 g. 212 × 0.60 = 127.2 | Derived (from a search result record; reopen during planning) |
| Decaf coffee | 8 fl oz (237 mL) | 15 | U.S. Food and Drug Administration (FDA): "decaf coffee typically has 2 to 15 milligrams in an 8-fluid-ounce cup". The top of the range is used (spec decision D2). | Verified (range) |
| Black tea | 8 fl oz (237 mL) | 47 | FDC 173227, "Beverages, tea, black, brewed, prepared with tap water": 20.0 mg per 100 g; "cup (8 fl oz)" = 237 g. 20 × 2.37 = 47.4. Cross-check: the FDA lists 71 mg per 12 fl oz, which is about 47 mg per 8 fl oz. | Derived |
| Green tea | 8 fl oz (237 mL) | 25 | FDA: green tea 37 mg per 12 fl oz. 37 × 8 ÷ 12 = 24.7 | Derived |
| Cola | 12 fl oz can (355 mL) | 34 | FDC 2710541, "Soft drink, cola": 9.00 mg per 100 g; "1 can (12 fl oz)" = 372 g, about 33.5 mg. Cross-check: Coca-Cola says "Coke's caffeine content is 34mg for a 12-oz can." | Derived; manufacturer cross-check verified |
| Diet cola | 12 fl oz can (355 mL) | 45 | FDC 2710542, "Soft drink, cola, diet": 12 mg per 100 g × 372 g = 44.6 mg | Derived |
| Red Bull Energy Drink | 8.4 fl oz can (248 mL) | 80 | Red Bull: "Each 8.4 fl oz can of Red Bull Energy Drink contains 80 mg of caffeine." | Verified (manufacturer) |
| Dark chocolate, 70–85% cacao | 1 oz (28 g) | 23 | FDC 170273, "Chocolate, dark, 70-85% cacao solids": 80.0 mg per 100 g; "oz" = 28.35 g. 80 × 0.2835 = 22.7 | Derived |
| Caffeine tablet | 1 tablet (200 mg) | 200 | Product labels. The FDA over-the-counter (OTC) stimulant monograph M011 gives 100–200 mg per dose. | **Unverified.** Verify during planning, or drop the preset. |

### Left out for now

These drinks have no official or manufacturer figure that was actually read. Users can add them as their own presets.

| Drink | Why it's left out |
|---|---|
| Instant coffee | Secondary sources disagree (30–112 mg per 8 fl oz). The USDA record could not be read because of rate limiting. |
| Cold brew | No official figure. Only third-party figures for branded drinks. |
| Matcha | Values vary widely (19–44 mg per gram of powder, from snippets only). |
| Yerba mate | The USDA records found have no caffeine value. |
| Latte or cappuccino | Depends on the number of espresso shots. Users can log espresso shots. |
| Energy drink, 16 fl oz (for example Monster) | 160 mg is reported only by a third party quoting the manufacturer. The FDA's range is 54–328 mg per 16 fl oz. |
| Coffee-shop brewed coffee (for example Starbucks) | No official figure. Third-party values range from 280 to 330 mg for a 16 fl oz cup. |

### Cross-checks and disagreements

- FDA table of 12 fl oz drinks: caffeinated soft drink 23–83 mg, green tea 37 mg, black tea 71 mg, regular brewed coffee 113–247 mg, energy drink 41–246 mg. The page says "Content current as of: 08/28/2024" and cites *Food and Chemical Toxicology*, June 2015.
- USDA brewed coffee (95 mg per 8 fl oz) falls inside the FDA's 12 fl oz range once scaled to 8 fl oz (about 75–165 mg).
- The Mayo Clinic caffeine table could not be read (HTTP 403). A copy hosted by another health system conflicts with search snippets, so Mayo isn't used.

## Sources

All accessed 2026-11-27.

### Storage

- expo-sqlite: https://docs.expo.dev/versions/latest/sdk/sqlite.md
- AsyncStorage (Expo): https://docs.expo.dev/versions/latest/sdk/async-storage.md
- AsyncStorage (project README): https://github.com/react-native-async-storage/async-storage
- Expo database guide: https://docs.expo.dev/develop/database.md
- MDN, `StorageManager.persist()`: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist
- web.dev, persistent storage: https://web.dev/articles/persistent-storage
- WebKit, "Full Third-Party Cookie Blocking and More": https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- WebKit bug 237350: https://bugs.webkit.org/show_bug.cgi?id=237350
- GitHub Pages custom headers (community discussion): https://github.com/orgs/community/discussions/13309

### Presets

- FDA, "Spilling the Beans: How Much Caffeine Is Too Much?": https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much
- USDA FDC 171890 (brewed coffee): https://api.nal.usda.gov/fdc/v1/food/171890
- USDA FDC 171891 (espresso, restaurant-prepared): https://api.nal.usda.gov/fdc/v1/food/171891
- USDA FDC 2710378 (espresso; search output): https://api.nal.usda.gov/fdc/v1/foods/search?query=espresso
- USDA FDC 173227 (black tea): https://api.nal.usda.gov/fdc/v1/food/173227
- USDA FDC 2710541 (cola): https://api.nal.usda.gov/fdc/v1/food/2710541
- USDA FDC 2710542 (diet cola; search output): https://api.nal.usda.gov/fdc/v1/foods/search?query=cola%20caffeine%20soft%20drink
- USDA FDC 170273 (dark chocolate): https://api.nal.usda.gov/fdc/v1/food/170273
- Coca-Cola Company, "What is caffeine?": https://www.coca-colacompany.com/about-us/faq/what-is-caffeine
- Red Bull, ingredients list: https://www.redbull.com/us-en/energydrink/red-bull-energy-drink-ingredients-list
- FDA OTC monograph M011 (search snippet only): https://www.accessdata.fda.gov/drugsatfda_docs/omuf/monographs/OTC%20Monograph_M011-Stimulant%20Drug%20Products%20for%20OTC%20Human%20Use%2010.14.2022.pdf
- Mayo Clinic caffeine table (not readable): https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/in-depth/caffeine/art-20049372
