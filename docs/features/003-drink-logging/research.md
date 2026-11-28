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

## Planning research

Gathered on 2026-11-27 by three `researcher` subagents for [plan.md](plan.md), and reviewed by the orchestrator. Nobody ran code or a browser, so items marked **unverified** need a hands-on check (see the plan).

### expo-sqlite on the web (read from the package source)

- **Storage:** the persistent store is wa-sqlite's `AccessHandlePoolVFS`. It runs in a Web Worker and keeps its files in the Origin Private File System (OPFS) under `expo-sqlite/`. IndexedDB isn't used. (`web/worker.ts`, `web/wa-sqlite/AccessHandlePoolVFS.js`)
- **SharedArrayBuffer:** only the synchronous (`*Sync`) calls create a `SharedArrayBuffer` (`web/WorkerChannel.ts`). The asynchronous calls don't. Whether async-only use works without cross-origin isolation is **unverified**.
- **Maturity:** Expo lists Web as a supported platform, with no maturity label. The changelog's "15.2.0: Added web support" is the only marker.
- **Headers:** the docs require `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`. They're set in development through `metro.config.js` (`config.server.enhanceMiddleware`), along with `config.resolver.assetExts.push('wasm')`.
- **Safari doesn't support `credentialless`.** MDN's browser compatibility data and caniuse show Chrome 96+ and Firefox 119+ supporting it, but Safari on macOS (through 27.3) and iOS (through 27.2) not supporting it. Safari has supported `require-corp` since 15.2.
- **OPFS sync access handles:** Chrome 102, Firefox 111, Safari 15.2.
- **Multiple tabs:** only one sync access handle can be open per file. A second one throws `NoModificationAllowedError` (MDN). wa-sqlite supports only one instance, and expo-sqlite has no tab check. So a second tab is expected to fail to open (**unverified** in a browser).
- **Eviction:** OPFS counts toward the browser's storage quota, and clearing a site's data deletes it (MDN). WebKit grants persistent storage mostly to Home Screen web apps. Safari's 7-day rule lists IndexedDB and LocalStorage but not OPFS, so whether OPFS is covered is **unverified**.

### Tests and identifiers

- **`node:sqlite`:** "Stability: 1.2 - Release candidate" in Node.js 24.15 and later, with a synchronous API and no dependency. `sql.js` (WebAssembly, MIT license) is a fallback that needs no build approval. `better-sqlite3` needs pnpm's build-script approval.
- **jest-expo:** the docs mention `-test.node.*` and `-test.web.*` file names, and mixing runners through Jest `projects`. The Node project's test patterns weren't read.
- **UUIDs:** `expo-crypto`'s `randomUUID()` is documented for Android, iOS, and web.

### User interface pieces

- **Time pickers:**
  - Native: Expo documents `@expo/ui/community/datetime-picker` for Android, iOS, and Expo Go, with no web support and no `minuteInterval`.
  - Web: no native picker supports the web, so it uses the HyperText Markup Language (HTML) `<input type="time">`, whose `min` and `max` can't span midnight. That's why the spec adds a date choice. `datetime-local` would be a single control instead (a possible later change).
- **Units on the web:** `expo-localization`'s `measurementSystem` "Is `null` on Web". `regionCode` is parsed from the locale on the web and "can be `null`".
- **Decimal input:**
  - React Native's `inputMode="decimal"` maps to the HTML `inputmode` on react-native-web.
  - MDN recommends getting the locale's decimal separator from `Intl.NumberFormat.formatToParts`.
  - Accepting both "." and "," makes "1,000" ambiguous.
- **Announcements:** react-native-web's `announceForAccessibility` is an empty stub, while `aria-live` works on the web. On native, `AccessibilityInfo.announceForAccessibility` announces.
- **Row actions:** react-native-web doesn't map `accessibilityActions`, so visible buttons are the portable choice.
- **Testing screens:**
  - `renderRouter` from `expo-router/testing-library` is built on React Native Testing Library, so it's native-only.
  - Web component tests would need `@testing-library/react` (16.3.3, which supports React 19 on paper). It's unproven with jest-expo's web preset.
  - React Native Testing Library notes that `waitFor` with fake timers is unreliable.
- **Lists:** `ScrollView` renders every child at once, which suits fewer than 100 rows. `FlatList` renders lazily.

### Preset values, rechecked

- Confirmed by reading each source again:
  - brewed coffee 95 (FoodData Central (FDC) 171890)
  - single espresso 63 (FDC 171891)
  - decaf 15 (FDA)
  - black tea 47 (FDC 173227)
  - green tea 25 (FDA)
  - Red Bull 80 (manufacturer)
- **Not yet confirmed:** double espresso (FDC 2710378), cola (FDC 2710541), diet cola (FDC 2710542), and dark chocolate (FDC 170273). The FDC application programming interface (API) returned HTTP 429 (rate limited) for about 12 hours.
- If cola's record reads 9.00 mg per 100 g at 372 g, as the earlier research said, the value is 33 mg, not 34. The 34 mg figure is Coca-Cola's, which suits a branded item, not a generic one.

### Preset values, confirmed from USDA's dataset files (2026-11-28)

The FoodData Central (FDC) application programming interface (API) rate-limited the shared demo key again: 10 requests per hour, then a block of about 6 hours. With the user's permission, the orchestrator downloaded USDA's two official dataset files and read the raw comma-separated values (CSV) directly:

- `FoodData_Central_sr_legacy_food_csv_2018-04.zip` (6.1 MB)
- `FoodData_Central_survey_food_csv_2024-10-31.zip` (3.3 MB)

Both files came from `fdc.nal.usda.gov/fdc-datasets/`.

- **Basis:** the field descriptions in both downloads define `food_nutrient.amount` as the "Amount of the nutrient per 100g of food." The survey file keys nutrients by number, and caffeine is nutrient 262.
- **Values:**

| Preset | FDC record | Caffeine per 100 g | Portion (grams) | mg |
|---|---|---|---|---|
| Brewed coffee | 171890 (SR Legacy, 2019-04-01) | 40 | "cup (8 fl oz)" 237 | 94.8 → **95** |
| Espresso, single | 171891 (SR Legacy, 2019-04-01) | 212 | "fl oz" 29.6 | 62.75 → **63** |
| Espresso, double | 2710378 (Survey (FNDDS), 2022-10-28) | 212 | "1 espresso cup (2 fl oz)" 60 | 127.2 → **127** |
| Black tea | 173227 (SR Legacy, 2019-04-01) | 20 | "cup (8 fl oz)" 237 | 47.4 → **47** |
| Dark chocolate, 70–85% | 170273 (SR Legacy, 2019-04-01) | 80 | "oz" 28.35 | 22.68 → **23** |
| Cola | 2710541 (Survey (FNDDS), 2022-10-28) | 9 | "1 can (12 fl oz)" 372 | 33.48 → **33** (corrected from 34) |
| Diet cola | 2710542 (Survey (FNDDS), 2022-10-28) | 12 | "1 can (12 fl oz)" **360** | 43.2 → **43** (corrected from 45) |

- **Why the colas changed:**
  - The earlier cola figure, 34 mg, was Coca-Cola's own brand value. The generic preset uses USDA's value.
  - The earlier diet cola figure used the regular cola's can weight (372 g). The diet cola record gives 360 g.
- **Confirmed from their own pages on 2026-11-27:** decaf 15 mg and green tea 25 mg (FDA), and Red Bull 80 mg (manufacturer).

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

### Planning

- expo-sqlite source (web): https://github.com/expo/expo/tree/main/packages/expo-sqlite/web
- expo-sqlite changelog: https://raw.githubusercontent.com/expo/expo/main/packages/expo-sqlite/CHANGELOG.md
- MDN, Cross-Origin-Embedder-Policy: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Embedder-Policy
- MDN browser compatibility data, COEP: https://raw.githubusercontent.com/mdn/browser-compat-data/main/http/headers/Cross-Origin-Embedder-Policy.json
- caniuse, COEP credentialless: https://caniuse.com/mdn-http_headers_cross-origin-embedder-policy_credentialless
- MDN, `createSyncAccessHandle`: https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createSyncAccessHandle
- MDN, origin private file system: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
- WebKit, storage policy updates (2023): https://webkit.org/blog/14403/updates-to-storage-policy/
- wa-sqlite examples README: https://github.com/rhashimoto/wa-sqlite/blob/master/src/examples/README.md
- Node.js `node:sqlite`: https://nodejs.org/docs/latest-v24.x/api/sqlite.html
- sql.js: https://github.com/sql-js/sql.js
- pnpm build settings: https://pnpm.io/settings/build
- expo-crypto: https://docs.expo.dev/versions/latest/sdk/crypto/
- Expo UI date-time picker: https://docs.expo.dev/versions/latest/sdk/ui/drop-in-replacements/datetimepicker/
- expo-localization: https://docs.expo.dev/versions/latest/sdk/localization/
- React Native `TextInput`: https://reactnative.dev/docs/textinput
- react-native-web accessibility: https://necolas.github.io/react-native-web/docs/accessibility/
- MDN, `Intl.NumberFormat.formatToParts`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/formatToParts
- Expo Router testing: https://docs.expo.dev/router/reference/testing/
- React Native Testing Library pull request 1366 (fake timers): https://github.com/callstack/react-native-testing-library/pull/1366
- USDA FDC records 171890, 171891, 173227 (read): https://api.nal.usda.gov/fdc/v1/food/171890

### Preset confirmation (2026-11-28)

- USDA FDC, SR Legacy CSV (April 2018 release): https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
- USDA FDC, Survey (FNDDS) CSV (2024-10-31 release): https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip
- USDA FDC API record 171890 (raw JSON, read directly): https://api.nal.usda.gov/fdc/v1/food/171890
- USDA FDC API record 2710378 (raw JSON, read directly): https://api.nal.usda.gov/fdc/v1/food/2710378
