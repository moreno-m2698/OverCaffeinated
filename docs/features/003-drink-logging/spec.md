# 003 Drink logging: spec

**Status:** Draft, awaiting user review · **Branch:** `feature/003-drink-logging` · **Research:** [research.md](research.md) · **Builds on:** [001 project setup](../001-project-setup/spec.md), [002 caffeine model](../002-caffeine-model/spec.md)

## Summary

Users can log what they drink. They pick from a list of cited presets, or enter their own drink as total mg or as volume × concentration. They can save the drinks they have often to "My drinks", and they can edit or delete anything they've logged. Everything is stored on the device in a database built to meet the constitution's data-safety rules.

This spec covers the whole feature. The plan decides whether to split it into subfeatures.

## Background

From the user's request (2026-11-27):

> Users will be able to input their own drinks or select from a list of presets … Users will also be able to add to the preset list their own drinks for items that they drink often.

During clarification, the user chose to let custom drinks be entered either as total mg or as volume × concentration.

## Scope

**In scope**

- On-device storage for the drink log and the user's presets, with migrations and their tests.
- The built-in preset catalog, with a cited source for every value.
- The user's own presets ("My drinks"): create, edit, and delete.
- A shared caffeine-amount input (total mg, or volume × concentration).
- The Today screen (today's drinks and total), plus adding, editing, and deleting a logged drink.

**Out of scope**

- Settings, including the unit choice (feature 004). Until then, units follow the device (P3).
- The caffeine-in-system number and chart (005), and warnings (006).
- Exporting and restoring data (planned feature 007).
- Hosting the web app. The hosting feature must send the headers in rule S2.

## Behavior

### Today screen (`/`, the home route)

1. Shows today's drinks ([002 rule T3](../002-caffeine-model/spec.md#time)), newest first. Each row shows the time, the name, the serving label if there is one, and the caffeine in whole mg.
2. Shows today's total in whole mg, for example "Today: 205 mg".
3. Has an "Add drink" button and a link to "My drinks".
4. When nothing is logged today, shows a short empty state that points to "Add drink".
5. The list updates right after any add, edit, or delete, and when the day changes at midnight while the app is open.

### Add drink (`/add`)

6. Lists presets, user presets first in alphabetical order, then the built-in presets in catalog order. A search field filters by name as the user types.
7. Choosing a preset fills in its name, serving label, and amount. The user can change the amount for this one drink, for example for a bigger mug, without changing the preset.
8. A "Custom drink" option offers a name field and the caffeine-amount input (behaviors 16–19).
9. A custom drink has a "Save to My drinks" switch, off by default. When it's on, logging also creates a user preset with the same values.
10. **Time** defaults to now. The user can pick an earlier time up to 24 hours back. Times more than 1 minute in the future are rejected with an inline message.
11. "Log drink" saves the drink and returns to Today. It's enabled whenever the name and amount are valid. Feature 006 adds warnings to this screen and never disables the button.

### Edit and delete a logged drink

12. Tapping a drink on Today opens `/drink/[id]`, which has the same fields as a custom drink (name, amount, and time), pre-filled. A drink entered as volume × concentration opens in that mode.
13. Deleting a drink, from the edit screen or from an action on Today, removes it right away and offers "Undo" for at least 5 seconds. There's no confirmation dialog. Undo restores the drink.

### Built-in presets

14. The app ships these presets, each with an identifier (ID), a name, a serving description, a caffeine amount, and at least one cited source. The user can open each preset's source: the publisher, a link, and the access date.

    | ID | Name | Serving | mg |
    |---|---|---|---|
    | `brewed-coffee-8floz` | Brewed coffee | 8 fl oz (237 mL) | 95 |
    | `espresso-single` | Espresso, single shot | 1 fl oz (30 mL) | 63 |
    | `espresso-double` | Espresso, double shot | 2 fl oz (60 mL) | 127 |
    | `decaf-coffee-8floz` | Decaf coffee | 8 fl oz (237 mL) | 15 |
    | `black-tea-8floz` | Black tea | 8 fl oz (237 mL) | 47 |
    | `green-tea-8floz` | Green tea | 8 fl oz (237 mL) | 25 |
    | `cola-12floz` | Cola | 12 fl oz can (355 mL) | 34 |
    | `diet-cola-12floz` | Diet cola | 12 fl oz can (355 mL) | 45 |
    | `red-bull-8-4floz` | Red Bull Energy Drink | 8.4 fl oz can (248 mL) | 80 |
    | `dark-chocolate-1oz` | Dark chocolate, 70–85% cacao | 1 oz (28 g) | 23 |
    | `caffeine-tablet-200mg` | Caffeine tablet | 1 tablet | 200 |

    The derivation and source of each value are in [research.md](research.md#preset-caffeine-content). Before the plan that builds the presets is approved, every source is reopened and every value confirmed. A value that can't be confirmed is corrected, or its preset is dropped, and the plan says which. A drink from research's "left out" list can be added only if its value comes from an official or manufacturer source that was actually read.
15. Built-in presets can't be edited or deleted.

### Caffeine-amount input (shared by custom drinks, editing, and My drinks)

16. Two modes:
    - **Total:** caffeine in mg.
    - **Volume × concentration:** a volume, plus caffeine per 100 mL (when the unit is mL) or per fl oz (when the unit is fl oz). The computed total shows live, for example "= 160 mg".
17. The volume unit comes from `useVolumeUnit()`. Until feature 004 adds a unit setting, it returns fl oz when the device's measurement system is US, and mL otherwise.
18. Validation follows rule S9. Errors appear next to the field, in words, not only as color.
19. Both modes accept a decimal point or a decimal comma, matching the device's locale.

### My drinks (`/my-drinks`)

20. Lists the user's presets first, in alphabetical order, then the built-in presets in catalog order. It has buttons to add, edit, and delete user presets, and to view each built-in preset's source.
21. A user preset has a name (1–60 characters), an optional serving label (up to 40 characters, display only), and an amount entered either way.
22. Editing a preset doesn't change drinks already logged from it, because logged drinks keep their own copy of the values.
23. Deleting a preset removes it right away, with "Undo" offered for at least 5 seconds.

### Storage failures

24. If storage can't be opened, fails to migrate, or was written by a newer version of the app, the app shows a storage error screen (rules S6 and S7) instead of a blank page. The screen has the error text and a "Try again" button.

## Rules

### Storage

- **S1. Engine.** Data is stored in SQLite through `expo-sqlite`, on every platform, in a database file named `overcaffeinated.db`.
- **S2. Web headers.** The development server sends `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless`, as the expo-sqlite docs require. The later hosting feature must send the same headers, and its spec records that.
- **S3. Persistent storage on the web.** On the first launch in a browser, the app calls `navigator.storage.persist()` through a platform adapter. Native builds do nothing. The adapter reports `granted`, `denied`, or `unsupported`, so a later feature can show that next to the export option.
- **S4. Sync-ready records.** Every row has:
  - `id`: a random version 4 universally unique identifier (UUID)
  - `created_at` and `updated_at`, in epoch ms
  - `deleted_at`, in epoch ms or `NULL`

  Deleting sets `deleted_at` and `updated_at` and never removes the row. Every read skips soft-deleted rows, unless the function's name says otherwise (Principle II).
- **S5. Migrations.**
  - Migrations are numbered from 1, kept in one ordered list in code, and never edited after they ship.
  - The schema version is stored in `PRAGMA user_version`.
  - On open, each pending migration runs in its own transaction, which also raises `user_version`.
  - Every migration is tested starting from an empty database and from every older version, with sample rows that must survive unchanged.
- **S6. Never lose data on failure.** If opening or migrating fails, the transaction rolls back, and the app shows the storage error screen (behavior 24). The app never deletes, recreates, or resets the database by itself.
- **S7. Newer database, older app.** If `user_version` is higher than the app's latest migration, for example because a browser is running an old cached copy of the app, the app writes nothing. It shows: "This data was saved by a newer version of OverCaffeinated. Reload or update the app."
- **S8. Times** follow [002 rule T1](../002-caffeine-model/spec.md#time): moments are stored as epoch ms integers.
- **S9. Validation at the boundary.** The data layer rejects a drink or preset if:
  - the name is empty or longer than 60 characters
  - the serving label is longer than 40 characters
  - `caffeine_mg` isn't more than 0 and at most 1,000
  - a time isn't a finite integer
  - a volume or concentration isn't positive

  The error names the field.
- **S10. Schema.**
  - Migration 1 creates `drinks`.
  - Migration 2 creates `user_presets`, with the same columns minus `taken_at` and `preset_id`.
  - When `volume_ml` and `mg_per_100ml` are set, the data layer computes `caffeine_mg = volume_ml × mg_per_100ml / 100`, so the three values can't disagree.

  ```sql
  CREATE TABLE drinks (
    id            TEXT PRIMARY KEY NOT NULL,   -- UUID v4
    name          TEXT NOT NULL,
    caffeine_mg   REAL NOT NULL,               -- total for this drink
    taken_at      INTEGER NOT NULL,            -- epoch ms
    preset_id     TEXT,                        -- built-in or user preset it came from; NULL for custom
    serving_label TEXT,                        -- display only, e.g. "16 oz mug"
    volume_ml     REAL,                        -- only when entered as volume × concentration
    mg_per_100ml  REAL,                        -- only when entered as volume × concentration
    created_at    INTEGER NOT NULL,
    updated_at    INTEGER NOT NULL,
    deleted_at    INTEGER
  );
  CREATE INDEX drinks_taken_at ON drinks (taken_at) WHERE deleted_at IS NULL;
  ```

### Presets and units

- **P1. Sourcing.** Every built-in preset has at least one source, with a URL and an access date, both in [research.md](research.md) and in code next to the value (Principle III). Official sources come before manufacturer figures. Manufacturer figures are used only for branded items, and are marked `kind: 'manufacturer'`.
- **P2. Preset identifiers are stable.** Built-in preset IDs never change and are never reused, because logged drinks refer to them in `preset_id`. A removed preset's ID is retired.
- **P3. Units.** Conversions use 1 US fl oz = 29.5735 mL. Concentration is stored per 100 mL.

### Logging

- **L1. No date math in screens.** Totals and "today" come from the [002 domain functions](../002-caffeine-model/spec.md#contracts) (`dayContaining`) and the data layer's `listInRange`. Screens don't do their own date arithmetic (Principle IV).
- **L2. Time picker adapter.** The time picker sits behind a platform adapter. The web uses the browser's native time input. Native uses the platform's picker. Both return epoch ms and share the same props.
- **L3. Logged drinks are copies.** Changing or deleting a preset never changes a logged drink.

## Contracts

```ts
// --- Storage (src/data/) ---
// src/data/db/sql.ts: the small interface migrations and repositories use, so tests can run
// the same SQL against a Node.js SQLite engine
export type SqlValue = string | number | null;
export interface SqlDatabase {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  transaction(fn: (tx: SqlDatabase) => Promise<void>): Promise<void>;
}

// src/data/db/migrations.ts
export interface Migration { version: number; name: string; up(tx: SqlDatabase): Promise<void> }
export const MIGRATIONS: readonly Migration[];
export function migrate(db: SqlDatabase): Promise<{ from: number; to: number }>; // throws NewerDatabaseError (S7)

// src/data/drinks.ts
export interface DrinkEntry {
  id: string; name: string; caffeineMg: number; takenAt: EpochMs;
  presetId: string | null; servingLabel: string | null;
  volumeMl: number | null; mgPer100ml: number | null;
  createdAt: EpochMs; updatedAt: EpochMs; deletedAt: EpochMs | null;
}
export type NewDrink =
  | { name: string; takenAt: EpochMs; presetId?: string | null; servingLabel?: string | null; caffeineMg: number }
  | { name: string; takenAt: EpochMs; presetId?: string | null; servingLabel?: string | null; volumeMl: number; mgPer100ml: number };
export interface DrinkRepository {
  add(drink: NewDrink): Promise<DrinkEntry>;
  update(id: string, drink: NewDrink): Promise<DrinkEntry>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  listInRange(range: TimeRange): Promise<DrinkEntry[]>; // takenAt in [start, end), ascending, not deleted
}

// src/data/userPresets.ts
export type NewUserPreset =
  | { name: string; servingLabel?: string | null; caffeineMg: number }
  | { name: string; servingLabel?: string | null; volumeMl: number; mgPer100ml: number };
export interface UserPresetRepository {
  list(): Promise<UserPreset[]>; // not deleted, alphabetical
  add(p: NewUserPreset): Promise<UserPreset>;
  update(id: string, p: NewUserPreset): Promise<UserPreset>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<void>;
}

// src/data/StorageProvider.tsx: opens the database, runs migrations, shows the storage
// error screen on failure, and gives screens their repositories
export function useDrinks(): DrinkRepository;
export function useUserPresets(): UserPresetRepository;
export function useDataVersion(): number; // increases after every write, so screens re-query

// src/data/useVolumeUnit.ts: feature 004 replaces its body to read the setting
export function useVolumeUnit(): VolumeUnit;

// --- Presets and units (src/domain/) ---
// src/domain/presets/types.ts
export interface PresetSource {
  publisher: string; title: string; url: string; accessed: string; // ISO 8601 date
  kind: 'official' | 'manufacturer'; derivation?: string;
}
export interface BuiltinPreset {
  kind: 'builtin'; id: string; name: string; caffeineMg: number;
  servingLabel: string; volumeMl: number | null; sources: readonly PresetSource[];
}
export interface UserPreset {
  kind: 'user'; id: string; name: string; caffeineMg: number;
  servingLabel: string | null; volumeMl: number | null; mgPer100ml: number | null;
  createdAt: EpochMs; updatedAt: EpochMs; deletedAt: EpochMs | null;
}
export type Preset = BuiltinPreset | UserPreset;

// src/domain/presets/builtin.ts
export const BUILTIN_PRESETS: readonly BuiltinPreset[];

// src/domain/units.ts
export type VolumeUnit = 'ml' | 'floz';
export const ML_PER_US_FLOZ = 29.5735;
export function toMl(value: number, unit: VolumeUnit): number;
export function fromMl(ml: number, unit: VolumeUnit): number;
export function totalMg(volumeMl: number, mgPer100ml: number): number;

// src/domain/drinks/today.ts
export function totalMgOf(drinks: readonly { caffeineMg: number }[]): number;
export function toDoses(drinks: readonly { caffeineMg: number; takenAt: EpochMs }[]): Dose[]; // for the 002 model

// --- Components and platform adapters ---
// src/components/CaffeineAmountInput.tsx
export type CaffeineAmount = { mode: 'total'; caffeineMg: number } | { mode: 'volume'; volumeMl: number; mgPer100ml: number };
export interface CaffeineAmountInputProps {
  value: CaffeineAmount | null; onChange(value: CaffeineAmount | null): void; // null while invalid
  unit: VolumeUnit;
}

// src/platform/TimeField.tsx (native) and src/platform/TimeField.web.tsx (web)
export interface TimeFieldProps {
  label: string; value: EpochMs; min: EpochMs; max: EpochMs; onChange(value: EpochMs): void;
}

// src/platform/storagePersistence.ts and src/platform/storagePersistence.web.ts
export function requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'>;
```

`EpochMs`, `TimeRange`, and `Dose` come from `src/domain/types.ts` ([002 contracts](../002-caffeine-model/spec.md#contracts)).

Routes: `/` (Today), `/add`, `/drink/[id]`, and `/my-drinks`.

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Full behavior. Storage uses expo-sqlite's WebAssembly build, which needs the S2 headers. Persistence is requested (S3), but the browser can still clear data. Export (feature 007) is the backstop, and the README says so. The time field is a HyperText Markup Language (HTML) `<input type="time">`, with a date choice for yesterday when the 24-hour window crosses midnight. Deleting uses a visible button, not a swipe. Source links open in a new tab. |
| iPhone, Expo Go | expo-sqlite is included in Expo Go. Same screens, with the native time picker. Expected to work, but not tested until the iPhone phase. |
| iPhone, native build | A native SQLite file in the app's documents folder, which survives app updates. |
| Android | Same as the iPhone native build. Not built yet. |

## Acceptance criteria

**Storage**

1. **S5:** a test migrates an empty database to the latest version and checks the schema. For every older version, a test builds a database at that version with sample rows, migrates it, and checks that every row survives unchanged.
2. **S5:** a migration that throws leaves `user_version` and the schema exactly as they were.
3. **S7:** opening a database newer than the latest migration raises `NewerDatabaseError` and writes nothing.
4. **S4:** `softDelete` hides a row from reads but keeps it. `restore` brings it back. Both change `updated_at`.
5. **S9:** each invalid input is rejected with an error naming the field. The volume × concentration form stores the computed `caffeine_mg`.
6. `listInRange` returns drinks with `takenAt` in `[start, end)`, in time order, without soft-deleted rows.
7. In the browser, log a drink, reload the page, and it's still there. Close the tab, reopen the app, and it's still there.
8. In the browser, with storage deliberately broken (for example, the S2 headers turned off), the app shows the storage error screen, not a blank page.
9. With the app open in two browser tabs, no data is lost or corrupted. If the second tab can't open the database, it says the app is open in another tab.

**Presets and units**

10. **P1:** every built-in preset has a unique ID, a `caffeineMg` above 0 and at most 1,000, and at least one source with an `https` URL and an International Organization for Standardization (ISO) 8601 access date.
11. **P1:** each built-in value matches [research.md](research.md#preset-caffeine-content), as confirmed during planning.
12. Creating, editing, soft-deleting, and restoring a user preset all work.
13. **Behavior 16:** 16 fl oz at 10 mg per fl oz shows "= 160 mg" and is stored as 473.18 mL at 33.81 mg per 100 mL (within rounding). 250 mL at 32 mg per 100 mL shows "= 80 mg".
14. **L3:** editing or deleting a preset leaves a drink already logged from it unchanged.

**Logging screens**

15. In the browser, add a built-in preset, a user preset, a custom drink in total mode, and a custom drink in volume mode. All four appear on Today with the right mg, and the total is right.
16. A custom drink with "Save to My drinks" turned on also appears in My drinks.
17. Changing a preset-based drink's amount before logging leaves the preset unchanged.
18. A time 2 hours earlier is saved and shown correctly. A time 5 minutes in the future is rejected. A time 25 hours earlier can't be picked.
19. A drink logged at 23:50 yesterday doesn't count toward today. The list moves to the new day at midnight while the app stays open (tested with a fake clock).
20. Editing a drink's time or amount updates Today and the total. Deleting removes it, and Undo brings it back.
21. Reloading the page keeps everything: drinks, user presets, and deletions.

**Accessibility (Principle VIII)**

22. Every drink row reads as one sentence to a screen reader, for example "Brewed coffee, 8 fl oz, 95 milligrams, 9:15 AM".
23. Every input and control has a label a screen reader announces, and the amount mode switch reports which mode is selected.
24. Add, edit, delete, undo, and My drinks all work with the keyboard alone on the web.
25. Both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.

## Decisions

- **D1. expo-sqlite on every platform.**
  - It's the storage engine Expo documents for both web and native. It supports the versioned migrations Principle II requires, and it's one code path everywhere (Principles IV and VII).
  - AsyncStorage was rejected, because it's a key-value store with no schema or queries.
- **D2. A browser check before the storage plan is approved.** Web support depends on cross-origin headers and on Safari, and the research left both unverified.
  - The storage research must confirm that data survives a reload in current Chrome, Firefox, and Safari, including iPhone Safari. It must also report which browser storage expo-sqlite uses and how Expo labels its web support.
  - If the check fails in any of them, this spec is revised, for example to put a different web store behind the same `SqlDatabase` interface, and the user approves the revision.
- **D3. A hand-written migration runner.** expo-sqlite has no migration support. A short runner built on `PRAGMA user_version`, the pattern Expo's docs show, is simpler than adding an object-relational mapping (ORM) library such as Drizzle.
- **D4. Each drink is capped at 1,000 mg.**
  - The cap catches typing mistakes, such as 2000 for 200. One drink above 1,000 mg is far beyond anything in the preset research. The National Academies of Sciences, Engineering, and Medicine (NASEM) call more than 500–600 mg a day excessive ([002 research §5](../002-caffeine-model/research.md#5-effects-while-awake)).
  - This is input validation, not a health warning, and the warnings in 006 never block logging.
- **D5. Volume × concentration inputs are stored.** Keeping `volume_ml` and `mg_per_100ml` lets the edit screen show a drink the way it was entered. Concentration is stored per 100 mL, and the user interface converts it when the unit is fl oz.
- **D6. Mostly generic presets, plus one brand.**
  - Generic drinks have official values from the United States Department of Agriculture (USDA) and the U.S. Food and Drug Administration (FDA).
  - Red Bull is included because its manufacturer publishes its caffeine and there's no official value for a generic energy drink.
  - Brands without a readable official or manufacturer figure are left out (Principle III).
- **D7. Decaf uses the top of the FDA's range (15 mg).** This follows [002 decision D4](../002-caffeine-model/spec.md#decisions): when evidence gives a range, round toward more caffeine, so the warnings err toward reminding.
- **D8. Logged drinks copy preset values.** Editing or deleting a preset never rewrites history, which keeps past totals honest (Principle II).
- **D9. Built-in presets live in code, not the database.** They're cited, reviewed, and versioned with the code. Changing a value is a code change with a test, and logged drinks keep their own copy (D8).
- **D10. Units follow the device until 004.** This avoids adding settings storage before feature 004 builds it.
- **D11. Undo instead of confirmation.** Deleting can be undone and the row is only soft-deleted, so a dialog would just add a step. It also avoids browser dialogs that block the page.
- **D12. A 24-hour backdating window.** It covers "I forgot to log my morning coffee" while keeping the time picker simple. A drink from further back has almost no effect on today's estimate. Older logging can come with a future history feature.
- **D13. No servings multiplier.** To log two of something, the user logs it twice or changes the amount. That keeps the add screen simple.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Data is stored only on the device. Source links are plain links, and nothing is fetched. |
| II. Data survives | Soft deletes with undo, sync-ready IDs and timestamps, migrations tested from empty and from every older version, no automatic resets (S6), protection from an older app (S7), a persistence request (S3), and logged drinks that never change with their preset (D8). Browser eviction is a known gap that feature 007 covers, and the docs say so openly. |
| III. Evidence-based and honest | Every preset value is cited in the docs and in code, and can be seen in the app. Unconfirmed values are verified or dropped before the plan is approved. The README says plainly that browser data can be cleared. |
| IV. One source of truth | One repository interface on every platform. Units and totals live in `src/domain/`. Day bounds come from 002 (L1). Platform differences are isolated in `TimeField` and the persistence adapter. |
| V. Degrades gracefully | The platform table above. Storage failures show an error screen, never a silent failure. |
| VI. Rules, code, tests | Rules S1–S10, P1–P3, and L1–L3, each with tests, and acceptance criteria 1–25. |
| VII. Simple, standard, free | Expo's documented storage, static preset data, and platform pickers. The custom migration runner is recorded in D3. |
| VIII. Ready for the public | Screen-reader sentences, labeled inputs, errors in words, keyboard access, and contrast checks in both themes. |

## Questions for the user

1. **Decaf (D7):** 15 mg (the top of the FDA's 2–15 mg range), or the midpoint, about 8 mg?
2. **Caffeine tablet:** its 200 mg value isn't confirmed by an official source yet. Keep the preset and verify it during planning (dropping it if that fails), or drop it now?
3. **Backdating (D12):** is 24 hours enough?
4. **Servings (D13):** no multiplier, or add a "× 2"-style option?
5. **Cap (D4):** is 1,000 mg per drink OK?
