# 003 Drink logging: spec

**Status:** Approved by the user (2026-11-27). S2 revision (D18) approved by the user (2026-11-28). Storage-notice revision (S3, behavior 29, D19) approved by the user (2026-11-28) · **Branch:** `feature/003-drink-logging` · **Research:** [research.md](research.md) · **Builds on:** [001 project setup](../001-project-setup/spec.md), [002 caffeine model](../002-caffeine-model/spec.md)

## Summary

Users can log what they drink. They pick from a list of cited presets, or enter their own drink as total mg or as volume × concentration. They can save the drinks they have often to "My drinks", hide built-in presets they never use, log a drink again with one tap, and edit or delete anything they've logged. Everything is stored on the device in a database built to meet the constitution's data-safety rules.

This spec covers the whole feature. The plan decides whether to split it into subfeatures.

## Background

From the user's request (2026-11-27):

> Users will be able to input their own drinks or select from a list of presets … Users will also be able to add to the preset list their own drinks for items that they drink often.

During clarification, the user chose to let custom drinks be entered either as total mg or as volume × concentration.

During spec review (2026-11-27), the user also chose to:

- keep decaf at 15 mg
- drop the caffeine tablet preset
- keep 24-hour backdating, with no servings multiplier
- replace the 1,000 mg cap with an "Are you sure?" check
- show recently used presets first
- keep dark chocolate
- add "Log again" and hiding built-in presets

## Scope

**In scope**

- On-device storage for the drink log and the user's presets, with migrations and their tests.
- The built-in preset catalog, with a cited source for every value.
- The user's own presets ("My drinks"): create, edit, and delete. Hiding and showing built-in presets.
- "Log again" on Today.
- A shared caffeine-amount input (total mg, or volume × concentration).
- The Today screen (today's drinks and total), plus adding, editing, and deleting a logged drink.

**Out of scope**

- Settings, including the unit choice (feature 004). Until then, units follow the device (P3).
- The caffeine-in-system number and chart (005), and warnings (006).
- Exporting and restoring data (planned feature 007).
- Hosting the web app. No special response headers are needed (S2), so any static host works.

## Behavior

### Today screen (`/`, the home route)

1. Shows today's drinks ([002 rule T3](../002-caffeine-model/spec.md#time)), newest first. Each row shows the time, the name, the serving label if there is one, and the caffeine in whole mg.
2. Shows today's total in whole mg, for example "Today: 205 mg".
3. Has an "Add drink" button and a link to "My drinks".
4. **Log again.** Each row has a "Log again" action. It logs a copy of that drink right away, at the current time, with the same name, amount, serving label, preset, and volume inputs. A "Logged again · Undo" message stays for at least 5 seconds, and Undo soft-deletes the copy. How feature 006's warnings appear for this one-tap path is decided in 006's spec.
5. When nothing is logged today, shows a short empty state that points to "Add drink".
6. The list updates right after any add, edit, or delete, and when the day changes at midnight while the app is open.

### Add drink (`/add`)

7. Lists presets in three sections:
   - **Recent:** up to 5 presets, built-in or user, most recently logged first. They're taken from drinks logged in the last 30 days that aren't deleted (rule P4).
   - **My drinks:** the user's presets, in alphabetical order.
   - **Built-in:** the built-in presets, in catalog order.

   A preset in Recent also appears in its own section. Hidden built-in presets (behavior 27) appear nowhere on this screen. A search field filters every section by name as the user types.
8. Choosing a preset fills in its name, serving label, and amount. The user can change the amount for this one drink, for example for a bigger mug, without changing the preset.
9. A "Custom drink" option offers a name field and the caffeine-amount input (behaviors 18–21).
10. A custom drink has a "Save to My drinks" switch, off by default. When it's on, logging also creates a user preset with the same values.
11. **Time** defaults to now. The user can pick any earlier time today or yesterday, from the first moment of yesterday ([002 T3](../002-caffeine-model/spec.md#time)). Times more than 1 minute in the future, or before yesterday, are rejected with an inline message. (Revised from a 24-hour window, D12.)
12. "Log drink" saves the drink and returns to Today. It's enabled whenever the name and amount are valid. Feature 006 adds warnings to this screen and never disables the button.
13. **Large amounts.** If the amount is 1,000 mg or more, pressing "Log drink" first shows an inline check in place of the button, for example: "That's 1,200 mg in one drink. Are you sure?", with "Yes, log it" and "Go back". The check is part of the page, not a browser dialog. The same check runs before saving an edited drink, and before saving a preset with 1,000 mg or more (rule S11).

### Edit and delete a logged drink

14. Tapping a drink on Today opens `/drink/[id]`, which has the same fields as a custom drink (name, amount, and time), pre-filled. A drink entered as volume × concentration opens in that mode.
15. Deleting a drink, from the edit screen or from an action on Today, removes it right away and offers "Undo" for at least 5 seconds. There's no confirmation dialog. Undo restores the drink.

### Built-in presets

16. The app ships these presets, each with an identifier (ID), a name, a serving description, a caffeine amount, and at least one cited source. The user can open each preset's source: the publisher, a link, and the access date.

    | ID | Name | Serving | mg |
    |---|---|---|---|
    | `brewed-coffee-8floz` | Brewed coffee | 8 fl oz (237 mL) | 95 |
    | `espresso-single` | Espresso, single shot | 1 fl oz (30 mL) | 63 |
    | `espresso-double` | Espresso, double shot | 2 fl oz (60 mL) | 127 |
    | `decaf-coffee-8floz` | Decaf coffee | 8 fl oz (237 mL) | 15 |
    | `black-tea-8floz` | Black tea | 8 fl oz (237 mL) | 47 |
    | `green-tea-8floz` | Green tea | 8 fl oz (237 mL) | 25 |
    | `cola-12floz` | Cola | 12 fl oz can (355 mL) | 33 |
    | `diet-cola-12floz` | Diet cola | 12 fl oz can (355 mL) | 43 |
    | `red-bull-8-4floz` | Red Bull Energy Drink | 8.4 fl oz can (248 mL) | 80 |
    | `dark-chocolate-1oz` | Dark chocolate, 70–85% cacao | 1 oz (28 g) | 23 |

    The derivation and source of each value are in [research.md](research.md#preset-caffeine-content). Cola (34 → 33 mg) and diet cola (45 → 43 mg) were corrected during planning, as this behavior allows. See [research](research.md#preset-values-confirmed-from-usdas-dataset-files-2026-11-28). Before the plan that builds the presets is approved, every source is reopened and every value confirmed. A value that can't be confirmed is corrected, or its preset is dropped, and the plan says which. A drink from research's "left out" list can be added only if its value comes from an official or manufacturer source that was actually read.
17. Built-in presets can't be edited or deleted, but they can be hidden (behavior 27).

### Caffeine-amount input (shared by custom drinks, editing, and My drinks)

18. Two modes:
    - **Total:** caffeine in mg.
    - **Volume × concentration:** a volume, plus caffeine per 100 mL (when the unit is mL) or per fl oz (when the unit is fl oz). The computed total shows live, for example "= 160 mg".
19. The volume unit comes from `useVolumeUnit()`. Until feature 004 adds a unit setting, it returns fl oz when the device's measurement system is US, and mL otherwise.
20. Validation follows rule S9. Errors appear next to the field, in words, not only as color.
21. Both modes accept a decimal point or a decimal comma, matching the device's locale.

### My drinks (`/my-drinks`)

22. Lists the user's presets first, in alphabetical order, then the built-in presets in catalog order. It has buttons to add, edit, and delete user presets, and to view each built-in preset's source.
23. A user preset has a name (1–60 characters), an optional serving label (up to 40 characters, display only), and an amount entered either way.
24. Editing a preset doesn't change drinks already logged from it, because logged drinks keep their own copy of the values.
25. Deleting a preset removes it right away, with "Undo" offered for at least 5 seconds.
26. Saving a preset of 1,000 mg or more first shows the inline check from behavior 13.
27. **Hide built-in presets.** Each built-in preset has a "Hide" action. Hidden presets move to a "Hidden" section at the bottom of My drinks, where "Show" brings them back. Hiding never changes logged drinks (L3).

### Storage failures

28. If storage can't be opened, fails to migrate, or was written by a newer version of the app, the app shows a storage error screen (rules S6 and S7) instead of a blank page. The screen has the error text and a "Try again" button. On the web, when storage can't be opened, it explains that the app may already be open in another tab, or that this may be a private window, where browsers block this storage.

### Storage notice (web only)

29. When the browser hasn't granted permanent storage (rule S3 status `denied`) and at least one drink is logged, Today shows a notice above the list. The notice doesn't block anything. It reads: "Your browser hasn't agreed to keep OverCaffeinated's data permanently, so it could clear your data if your device runs low on space." It has two buttons:
    - **"Ask again"** asks the browser again. Firefox may show its prompt.
    - **"Dismiss"** hides the notice on this device.

    When feature 007 adds export, the notice also suggests exporting a backup. Until then, it doesn't mention export.

## Rules

### Storage

- **S1. Engine.** Data is stored in SQLite through `expo-sqlite`, on every platform, in a database file named `overcaffeinated.db`.
- **S2. Async only, no cross-origin headers.**
  - The data layer uses only expo-sqlite's asynchronous API (`openDatabaseAsync`, `runAsync`, `getAllAsync`, and similar). It never calls a method whose name ends in `Sync`, and a lint rule blocks those calls.
  - On the web, the async API doesn't need cross-origin isolation, so neither the development server nor the host sends `Cross-Origin-Opener-Policy` or `Cross-Origin-Embedder-Policy`.
  - Metro is configured to serve expo-sqlite's `.wasm` file as an asset.
- **S3. Persistent storage on the web.**
  - **Status.** At startup, the app checks the current status with `navigator.storage.persisted()`, through a platform adapter. That doesn't prompt the user. The status is `granted`, `denied`, or `unsupported`. Native builds always report `unsupported`, because their storage is already permanent.
  - **When the app asks.** The first time a drink is logged into an empty log, the app calls `navigator.storage.persist()` once. Firefox may show its prompt then, and Chrome and Safari decide on their own. The notice's "Ask again" button (behavior 29) calls it again.
  - **Denied never blocks.** The app keeps working either way, because a denial only means the browser *may* clear the data under storage pressure (D19).
  - **Remembering a dismissal.** "Dismiss" is remembered on this device in the browser's `localStorage`, through the platform adapter. It's a display preference, not user data.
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
- **S6. Never lose data on failure.** If opening or migrating fails, the transaction rolls back, and the app shows the storage error screen (behavior 28). The app never deletes, recreates, or resets the database by itself.
- **S7. Newer database, older app.** If `user_version` is higher than the app's latest migration, for example because a browser is running an old cached copy of the app, the app writes nothing. It shows: "This data was saved by a newer version of OverCaffeinated. Reload or update the app."
- **S8. Times** follow [002 rule T1](../002-caffeine-model/spec.md#time): moments are stored as epoch ms integers.
- **S9. Validation at the boundary.** The data layer rejects a drink or preset if:
  - the name is empty or longer than 60 characters
  - the serving label is longer than 40 characters
  - `caffeine_mg` isn't a finite number greater than 0 (there's no upper limit; see S11)
  - a time isn't a finite integer
  - a volume or concentration isn't positive

  The error names the field.
- **S10. Schema.**
  - Migration 1 creates `drinks`.
  - Migration 2 creates `user_presets`, with the same columns as `drinks` minus `taken_at` and `preset_id`. It also creates `hidden_builtin_presets`, with `id` (UUID), `preset_id`, `created_at`, `updated_at`, and `deleted_at`, plus a unique index on `preset_id` where `deleted_at IS NULL`.
  - Hiding a preset inserts a row, or restores the soft-deleted one. Showing it again soft-deletes the row.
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
- **S11. Large amounts need confirming, not blocking.** The data layer accepts any finite amount above 0. The user interface asks for confirmation at 1,000 mg or more (behaviors 13 and 26) before calling it.

### Presets and units

- **P1. Sourcing.** Every built-in preset has at least one source, with a URL and an access date, both in [research.md](research.md) and in code next to the value (Principle III). Official sources come before manufacturer figures. Manufacturer figures are used only for branded items, and are marked `kind: 'manufacturer'`.
- **P2. Preset identifiers are stable.** Built-in preset IDs never change and are never reused, because logged drinks refer to them in `preset_id`. A removed preset's ID is retired.
- **P3. Units.** Conversions use 1 US fl oz = 29.5735 mL. Concentration is stored per 100 mL.
- **P4. Recently used.**
  - The Recent section lists the distinct `preset_id`s of non-deleted drinks logged in the last 30 days, ordered by each preset's latest `taken_at`, newest first, up to 5.
  - Presets that no longer exist are skipped: a deleted user preset, a hidden built-in preset, or a retired built-in ID.
  - Custom drinks that weren't saved as presets don't appear. "Log again" covers those.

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
  recentPresetIds(since: EpochMs, limit: number): Promise<string[]>; // P4, before hidden or missing presets are filtered
  logAgain(id: string, at: EpochMs): Promise<DrinkEntry>; // behavior 4: a copy at `at`
}

// src/data/hiddenPresets.ts
export interface HiddenPresetRepository {
  list(): Promise<string[]>; // hidden built-in preset IDs
  hide(presetId: string): Promise<void>;
  show(presetId: string): Promise<void>; // soft-deletes the hidden row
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
export function useHiddenPresets(): HiddenPresetRepository;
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
export const LARGE_AMOUNT_MG = 1000; // S11: confirm at or above this
export function needsLargeAmountCheck(caffeineMg: number): boolean;

// src/domain/presets/recent.ts
export const RECENT_DAYS = 30;
export const RECENT_LIMIT = 5;
export function recentPresets(ids: readonly string[], all: readonly Preset[], hidden: readonly string[]): Preset[]; // P4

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
export type PersistentStorageStatus = 'granted' | 'denied' | 'unsupported';
export function persistentStorageStatus(): Promise<PersistentStorageStatus>;  // persisted(), no prompt
export function requestPersistentStorage(): Promise<PersistentStorageStatus>; // persist(), may prompt
export function isStorageNoticeDismissed(): boolean;  // native: always true
export function dismissStorageNotice(): void;

// src/data/StorageProvider.tsx: the storage status for behavior 29
export function usePersistentStorage(): {
  status: PersistentStorageStatus | null; // null until checked
  request(): Promise<void>;               // "Ask again"
  dismissed: boolean; dismiss(): void;
  hasDrinks: boolean;                     // read-only: any drink ever logged (added for behavior 29; approved by the user 2026-11-28)
};
```

`EpochMs`, `TimeRange`, and `Dose` come from `src/domain/types.ts` ([002 contracts](../002-caffeine-model/spec.md#contracts)).

Routes: `/` (Today), `/add`, `/drink/[id]`, and `/my-drinks`.

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Full behavior. Storage uses expo-sqlite's WebAssembly build through its async API only, so no special headers are needed (S2). A second tab, or a private window in Safari or Firefox, can't open storage and shows the error screen. Persistence is requested (S3), but the browser can still clear data. Export (feature 007) is the backstop, and the README says so. The time field is a HyperText Markup Language (HTML) `<input type="time">`, with a date choice for yesterday when the 24-hour window crosses midnight. Deleting uses a visible button, not a swipe. Source links open in a new tab. |
| iPhone, Expo Go | expo-sqlite is included in Expo Go. Same screens, with the native time picker. Expected to work, but not tested until the iPhone phase. |
| iPhone, native build | A native SQLite file in the app's documents folder, which survives app updates. |
| Android | Same as the iPhone native build. Not built yet. |

## Acceptance criteria

**Storage**

1. **S5:** a test migrates an empty database to the latest version and checks the schema. For every older version, a test builds a database at that version with sample rows, migrates it, and checks that every row survives unchanged.
2. **S5:** a migration that throws leaves `user_version` and the schema exactly as they were.
3. **S7:** opening a database newer than the latest migration raises `NewerDatabaseError` and writes nothing.
4. **S4:** `softDelete` hides a row from reads but keeps it. `restore` brings it back. Both change `updated_at`.
5. **S9 and S11:** each invalid input is rejected with an error naming the field. 5,000 mg is accepted by the data layer. The volume × concentration form stores the computed `caffeine_mg`.
6. `listInRange` returns drinks with `takenAt` in `[start, end)`, in time order, without soft-deleted rows.
7. In the browser, log a drink, reload the page, and it's still there. Close the tab, reopen the app, and it's still there.
8. In the browser, when storage can't be opened (for example, in a Safari or Firefox private window), the app shows the storage error screen, not a blank page.
9. With the app open in two browser tabs, no data is lost or corrupted. If the second tab can't open the database, it says the app is open in another tab.

**Presets and units**

10. **P1:** every built-in preset has a unique ID, a `caffeineMg` above 0, and at least one source with an `https` URL and an International Organization for Standardization (ISO) 8601 access date.
11. **P1:** each built-in value matches [research.md](research.md#preset-caffeine-content), as confirmed during planning.
12. Creating, editing, soft-deleting, and restoring a user preset all work.
13. **Behavior 18:** 16 fl oz at 10 mg per fl oz shows "= 160 mg" and is stored as 473.18 mL at 33.81 mg per 100 mL (within rounding). 250 mL at 32 mg per 100 mL shows "= 80 mg".
14. **L3:** editing, deleting, or hiding a preset leaves a drink already logged from it unchanged.
15. **P4:**
    - With drinks from presets A (today), B (yesterday), A (2 days ago), and C (31 days ago), Recent shows A, then B, and not C.
    - A hidden or deleted preset never appears in Recent.
    - At most 5 appear.
16. **Behavior 27:** hiding a built-in removes it from Add drink, including Recent and search, and lists it under Hidden. Showing it puts it back. Both survive a reload.

**Logging screens**

17. In the browser, add a built-in preset, a user preset, a custom drink in total mode, and a custom drink in volume mode. All four appear on Today with the right mg, and the total is right.
18. A custom drink with "Save to My drinks" turned on also appears in My drinks.
19. Changing a preset-based drink's amount before logging leaves the preset unchanged.
20. A time 2 hours earlier is saved and shown correctly. A time 5 minutes in the future is rejected. Yesterday at the current time of day, or any earlier time yesterday, is accepted. A time on the day before yesterday is rejected.
21. A drink logged at 23:50 yesterday doesn't count toward today. The list moves to the new day at midnight while the app stays open (tested with a fake clock).
22. Editing a drink's time or amount updates Today and the total. Deleting removes it, and Undo brings it back.
23. Reloading the page keeps everything: drinks, user presets, hidden presets, and deletions.
24. **Behavior 4:** "Log again" on a volume-mode drink from yesterday logs a copy at the current time with the same values, and Undo removes the copy only.
25. **Behavior 13 and S11:**
    - A 1,200 mg custom drink shows the inline check. "Go back" saves nothing, and "Yes, log it" saves it.
    - 999 mg saves with no check.
    - The same check appears when editing a drink to 1,000 mg and when saving a 1,000 mg preset.
    - No browser dialog is ever opened.

**Accessibility (Principle VIII)**

26. Every drink row reads as one sentence to a screen reader, for example "Brewed coffee, 8 fl oz, 95 milligrams, 9:15 AM".
27. Every input and control has a label a screen reader announces, and the amount mode switch reports which mode is selected.
28. Add, edit, delete, undo, Log again, hide and show, and My drinks all work with the keyboard alone on the web. The inline check moves keyboard focus to "Go back".
29. Both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.

**Storage notice**

30. **S3:**
    - With an empty log, logging the first drink calls `persist()` exactly once. Logging a second drink doesn't call it again.
    - Startup uses `persisted()` and never `persist()`.
31. **Behavior 29:**
    - When the status is `denied` and a drink is logged, Today shows the notice. It's hidden when the status is `granted` or `unsupported`, or when no drink is logged.
    - "Ask again" calls `persist()` and updates the status.
    - "Dismiss" hides the notice, and it stays hidden after a reload.
    - The notice never blocks logging.
    - In the browser, Firefox shows the notice after you choose "Block" in its prompt. Chrome shows it if Chrome declines on its own.

## Decisions

- **D1. expo-sqlite on every platform.**
  - It's the storage engine Expo documents for both web and native. It supports the versioned migrations Principle II requires, and it's one code path everywhere (Principles IV and VII).
  - AsyncStorage was rejected, because it's a key-value store with no schema or queries.
- **D2. A browser check before the storage plan is approved.** Web support depended on cross-origin headers and on Safari, and the research left both unverified. So the browser check was run on 2026-11-28, before 003a's plan.
  - **Setup:** a throwaway build of expo-sqlite 58.0.18, served from a static export three ways: with no headers, with `require-corp`, and with `credentialless`.
  - **Results** (Chrome 158 run by the orchestrator; Safari and Firefox on macOS run by the user):

    | | Chrome | Safari | Firefox |
    |---|---|---|---|
    | Async API with no headers: open, save, reload | ✅ | ✅ | ✅ |
    | Survives a browser restart (no headers) | (not run) | ✅ | ✅ |
    | `require-corp` isolates the page | ✅ | ✅ | ✅ |
    | `credentialless` isolates the page | ✅ | ❌ | ✅ |
    | Sync API without isolation | ❌ | ❌ | ❌ |
    | Second tab | fails ("Access Handles cannot be created…") | fails ("invalid state") | fails ("No modification allowed") |
    | Private window | (not run) | fails ("invalid state") | fails ("Security error when calling GetDirectory") |
    | `persist()` | false | false | true if the user allows it, false if blocked (data still survived a reload) |

  - **iPhone Safari** wasn't checked. Its storage only works on a secure page address, and the user has no iOS Simulator (Xcode) yet. It shares Safari's engine, so the risk is low. It's recorded as a known gap, to be checked once the app has a secure address (the hosting feature) or in the iPhone phase, whichever comes first.
  - Expo's development server also turned out not to send the headers to the page itself, only to the JavaScript bundle.
  - These results led to the revised S2 (D18).
- **D3. A hand-written migration runner.** expo-sqlite has no migration support. A short runner built on `PRAGMA user_version`, the pattern Expo's docs show, is simpler than adding an object-relational mapping (ORM) library such as Drizzle.
- **D4. No cap on amounts, but large ones need confirming.** An earlier draft rejected anything above 1,000 mg to catch typos. During spec review (2026-11-27), the user chose no upper limit, with an inline "Are you sure?" check at 1,000 mg or more (S11).
  - That still catches typos such as 2000 for 200, without blocking a real high-caffeine product.
  - The check is input confirmation, not a health warning. The warnings in 006 stay non-blocking.
  - The check sits in the page instead of a browser dialog, because dialogs block the page (D11).
  - Feature 005's draft justifies its 72-hour lookback with the old cap, so its spec gets revisited before it's planned.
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
- **D12. Backdating: today or yesterday.** The user can log a drink at any time today or yesterday. That covers "I forgot to log my morning coffee" or last night's drink. A drink from further back has almost no effect on today's estimate. Older logging can come with a future history feature.
  - The first version allowed exactly 24 hours back. In the user's Safari test (2026-11-28), choosing "Yesterday" kept the current time of day, which was just over 24 hours ago, so the form rejected it. Most of "yesterday" couldn't be picked, which was confusing.
  - The user chose to allow all of yesterday, which matches the Today and Yesterday choice in the form. That's at most about 48 hours back.
- **D13. No servings multiplier.** To log two of something, the user logs it twice or changes the amount, or uses "Log again". That keeps the add screen simple. The user confirmed this choice.
- **D14. No caffeine tablet preset.** Its 200 mg value came only from product labels, and no official source was read. The user chose to drop it (2026-11-27). Users can add their own tablet as a My drinks preset.
- **D15. Recently used presets first.** The user chose this for faster repeat logging. A preset in Recent also stays in its normal section, so the lists never shift around in confusing ways.
- **D16. "Log again" logs right away, with Undo.** It's meant for the common case of "same again", so it skips the add screen. Undo covers a mis-tap.
- **D17. Hiding built-ins is stored as sync-ready rows.** Hidden built-in presets get their own small table with random IDs and soft deletes, like every other record (Principle II), rather than a settings value. Feature 004's settings store doesn't exist yet.
- **D18. Async only, so no cross-origin headers (S2).** The first version of S2 followed Expo's docs, which ask for `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`. Those headers exist only so expo-sqlite's *synchronous* API can use `SharedArrayBuffer`. The D2 browser check showed that:
  - the async API stores and keeps data in Chrome, Safari, and Firefox with no headers at all
  - `credentialless` doesn't isolate the page in Safari
  - Expo's development server doesn't send the headers to the page

  Using only the async API is a deliberate departure from Expo's docs (Principle VII, standard over custom), justified by these results. It removes a Safari failure, a development-server workaround, and a hosting requirement. It also keeps later features free to embed content from other sites. The user approved this revision on 2026-11-28.
- **D19. A notice, not a block, when storage isn't permanent.** The user asked that a refused storage prompt be handled visibly (2026-11-28).
  - The browser check showed that `persist()` returns only `true` or `false`, so the app can't tell a user's "Block" from a browser's own refusal. Chrome and Safari returned `false` without asking.
  - It also showed that data survives normal use either way. Firefox kept the row after you blocked the prompt.
  - So the user chose a notice that doesn't block (behavior 29), with the request made after the first logged drink, so Firefox's prompt has context.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Data is stored only on the device. Source links are plain links, and nothing is fetched. |
| II. Data survives | Soft deletes with undo (including Log again and hiding), sync-ready IDs and timestamps, migrations tested from empty and from every older version, no automatic resets (S6), protection from an older app (S7), a persistence request (S3), and logged drinks that never change with their preset (D8). Browser eviction is a known gap that feature 007 covers, and the docs say so openly. |
| III. Evidence-based and honest | Every preset value is cited in the docs and in code, and can be seen in the app. Unconfirmed values are verified or dropped before the plan is approved. The README says plainly that browser data can be cleared. |
| IV. One source of truth | One repository interface on every platform. Units and totals live in `src/domain/`. Day bounds come from 002 (L1). Platform differences are isolated in `TimeField` and the persistence adapter. |
| V. Degrades gracefully | The platform table above. Storage failures show an error screen, never a silent failure. |
| VI. Rules, code, tests | Rules S1–S11, P1–P4, and L1–L3, each with tests, and acceptance criteria 1–31. |
| VII. Simple, standard, free | Expo's documented storage, static preset data, and platform pickers. The custom migration runner is recorded in D3. |
| VIII. Ready for the public | Screen-reader sentences, labeled inputs, errors in words, keyboard access, and contrast checks in both themes. |
