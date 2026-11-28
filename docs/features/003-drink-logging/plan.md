# 003 Drink logging: plan

**Status:** Approved by the user (2026-11-27) · **Spec:** [spec.md](spec.md) (approved 2026-11-27) · **Research:** [research.md](research.md), see [Planning research](research.md#planning-research)

## Should the feature be split?

**Yes.** The spec has 28 behaviors, 18 rules, and 29 acceptance criteria. It covers three layers that are each worth reviewing on their own:

- on-device storage with migrations
- cited preset data with the user's own presets
- the logging screens

A single pull request (PR) would be too large to review carefully. The parts also have separate gates. Storage needs a hands-on check in three browsers, and the presets need their last four sources confirmed. Splitting lets each part wait for its own gate.

Following [Split features](../../../CLAUDE.md#split-features), this plan lists the subfeatures and has no coder tasks. Once the user approves it, the orchestrator writes, reviews, and approves each subfeature's spec and plan, and tells the user as each is approved and merged.

## Subfeatures, in build order

| Order | Folder and branch | What it delivers | Depends on |
|---|---|---|---|
| a | `a-drink-storage/`, `feature/003a-drink-storage` | The database, migrations, repositories, storage provider, and error screen | 001, 002 |
| b | `b-presets/`, `feature/003b-presets` | Built-in presets, units, Recent, the amount input, and the My drinks screen | a |
| c | `c-logging-screens/`, `feature/003c-logging-screens` | Today, Log again, Add drink, edit and delete, Undo, and the time field | a, b |

### a. Drink storage

- **Covers:**
  - behaviors 24 (the data side of copies) and 28
  - rules S1–S11
  - the data parts of behaviors 4, 7, 15, 23, 25, and 27: `logAgain`, `recentPresetIds`, soft delete and restore, and the hidden-preset rows
- **Acceptance criteria:** 1–9; the data-layer parts of 5, 12, and 14; the storage part of 23; and 30 (when to ask for permanent storage, added with D19).
- **Contracts it provides:** from the spec's contracts, `PersistentStorageStatus`, `persistentStorageStatus`, `isStorageNoticeDismissed`, `dismissStorageNotice`, `usePersistentStorage`, `SqlDatabase`, `Migration`/`MIGRATIONS`/`migrate`, `DrinkEntry`/`NewDrink`/`DrinkRepository`, `NewUserPreset`/`UserPresetRepository`, `HiddenPresetRepository`, the storage provider hooks (`useDrinks`, `useUserPresets`, `useHiddenPresets`, `useDataVersion`), and `requestPersistentStorage`.
- **Uses from 002:** `EpochMs` and `TimeRange`.
- **Gate (spec D2):** before the orchestrator approves 003a's plan, a hands-on browser check must pass (see [Browser check](#browser-check-for-spec-d2)).

### b. Presets

- **Covers:**
  - behaviors 16–23, 25–27, and the Recent section of behavior 7
  - rules P1–P4 and L3
- **Acceptance criteria:** 10–16, plus 25 for saving presets, and 26–29 for My drinks.
- **Contracts it provides:** `PresetSource`, `BuiltinPreset`, `UserPreset`, `Preset`, `BUILTIN_PRESETS`, `VolumeUnit` and the unit functions, `recentPresets`, `RECENT_DAYS`, `RECENT_LIMIT`, `LARGE_AMOUNT_MG`, `needsLargeAmountCheck`, `useVolumeUnit`, `CaffeineAmountInput`, and a shared `LargeAmountCheck` component (which c also uses).
- **Gate (spec behavior 16):** before the orchestrator approves 003b's plan, the four unconfirmed values (double espresso, cola, diet cola, and dark chocolate) are read from their FoodData Central records and confirmed, corrected, or dropped. If one can't be read in time, its preset is dropped, as the spec allows, and the user is told.

### c. Logging screens

- **Covers:**
  - behaviors 1–15 (with behavior 13's check used again in 26), and 29 (the storage notice, added with D19)
  - rules L1 and L2
- **Acceptance criteria:** 17–25 and 31, plus 26–29 for its screens.
- **Contracts it provides:** `TimeFieldProps` and its native and web adapters, `totalMgOf`, `toDoses`, and the routes `/`, `/add`, and `/drink/[id]`.

### Contracts shared between subfeatures

The shared contracts are the spec's [Contracts](spec.md#contracts) section, unchanged. The orchestrator writes each contract file at the start of the subfeature that provides it. Later subfeatures treat those files as read-only. A change to any of them is a change to the feature's contracts, so it needs the user's approval.

## Decisions the subfeatures will follow

These stay within the approved spec. Each subfeature's plan applies them.

- **PD1. Tests use a Node.js SQLite engine through `SqlDatabase`.** The data layer is tested with `node:sqlite` (a release candidate in Node.js 24, with no dependency), in a Jest project limited to Node.js. If it doesn't load under Jest 30, `sql.js` is the fallback. Component tests use the same interface over an in-memory database.
- **PD2. Units on the web come from the language region.** `expo-localization` reports no measurement system on the web. So "the device's measurement system is US" (behavior 19) is read from `measurementSystem` on native and from the locale's region on the web, for example `en-US`. A missing value means mL.
- **PD3. Decimals use only the locale's separator.** "Matching the device's locale" (behavior 21) means the input accepts the locale's decimal separator, found with `Intl.NumberFormat.formatToParts`, and rejects the other one. That way "1,000" can't be misread on its way to the 1,000 mg check.
- **PD4. Pickers.** Native uses Expo's documented `@expo/ui` date-time picker. The web uses `<input type="time">` with a date choice, as the spec says.
- **PD5. A small built-in Undo message.** It's built in-house, with no library. It announces itself through `aria-live` on the web and `AccessibilityInfo.announceForAccessibility` on native, behind a platform adapter. It stays at least 5 seconds.
- **PD6. Visible row buttons.** "Log again", "Edit", and "Delete" are visible buttons whose labels include the drink's name, because react-native-web doesn't support `accessibilityActions`.
- **PD7. Screen tests run on native, with browser checks for the web.** React Native Testing Library and `renderRouter` only work in jest-expo's iOS and Android projects. Web screens are covered by the browser acceptance tests. Logic is kept out of components so it can be unit-tested in every project.
- **PD8. `ScrollView` lists.** Lists here are short, and `ScrollView` has the most predictable keyboard and screen-reader behavior on the web.
- **PD9. UUIDs from `expo-crypto`.** Its `randomUUID()` is Expo's documented option for iOS, Android, and web.

## Browser check for spec D2

> Done 2026-11-28 in Chrome, Safari, and Firefox on macOS. The results and the resulting S2 revision are in [spec D2 and D18](spec.md#decisions). iPhone Safari is a recorded known gap (no Xcode yet).

Before 003a's plan is approved, the orchestrator builds a small throwaway test page with expo-sqlite, outside the repository in its scratch folder, served with the development server's headers. It then checks, in each browser:

- that `crossOriginIsolated` is `true` and the database opens
- that a saved row survives a reload, closing and reopening the tab, and restarting the browser
- what a second tab sees
- what `navigator.storage.persist()` returns
- what happens in private browsing

The orchestrator runs Chrome through the browser extension. **The user runs Firefox, Safari on the Mac, and Safari on the iPhone**, using a short checklist.

Spec rule S2 says `Cross-Origin-Embedder-Policy: credentialless`, which Safari doesn't support. So the check also tries `require-corp`. If `require-corp` is needed for Safari, rule S2 changes, and that needs the user's approval.

## Integration and testing (after all three are merged)

1. On `feature/003-drink-logging`, run `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web`.
2. Run the browser acceptance tests for every criterion in the spec (1–29), in Chrome, and ask the user to repeat the key ones in Safari and Firefox:
   - logging, then a reload
   - the error screen when storage is broken
   - two tabs
3. Open one PR against `main`. It links the spec, this plan, and the three subfeature specs and plans, and lists every check and browser test with its result.

## Risks

| Risk | What happens |
|---|---|
| expo-sqlite doesn't work in Safari, even with `require-corp` | Spec D2 applies: the spec is revised, for example to put a different web store behind `SqlDatabase`, and the user approves before 003a goes ahead |
| `node:sqlite` doesn't run under Jest 30 | Use `sql.js` (PD1) |
| A FoodData Central record stays unreadable | That preset is dropped, as the spec allows, and the user is told |
| OPFS data is cleared by Safari's 7-day rule | It's already documented as a gap that export (feature 007) covers. The browser check records the dates so the gap can be watched over time. |
| The second tab can't open the database | Expected. The storage error screen explains that the app is open in another tab (acceptance criterion 9). |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I. Local-first and private | All data stays on the device. The browser check page runs locally and saves nothing beyond its own test row. |
| II. Data survives | The storage gate checks survival in real browsers before any storage code is built. Migrations are tested from empty and from every version. |
| III. Evidence-based and honest | Preset values are confirmed from their sources, or dropped, before the presets are built. Research marks what's unverified. |
| IV. One source of truth | Logic lives in `src/domain/` and `src/data/`. Platform differences live in adapters (PD4, PD5). |
| V. Degrades gracefully | Each subfeature's spec states its behavior on every platform. Safari is checked by hand. |
| VI. Rules, code, tests | Every rule and acceptance criterion is assigned to a subfeature, and a spec change (such as S2) comes before code. |
| VII. Simple, standard, free | Expo's documented storage, pickers, and crypto. No new libraries except what testing proves necessary. |
| VIII. Ready for the public | Accessibility criteria 26–29 are assigned to the subfeatures that own the screens. |
