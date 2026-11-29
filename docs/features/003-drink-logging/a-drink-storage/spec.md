# 003a Drink storage: spec

**Status:** Approved by the orchestrator (2026-11-28); revised for feature D19, approved by the orchestrator (2026-11-28) · **Branch:** `feature/003a-drink-storage` · **Part of:** [003 drink logging](../spec.md) ([plan](../plan.md#a-drink-storage)) · **Research:** [003 research](../research.md)

## Summary

The on-device database that holds the drink log, the user's presets, and hidden built-in presets. It includes the migration system, the repositories that screens call, the storage provider, and the storage error screen.

This subfeature has no screens beyond the error screen. It covers only its part of the [feature spec](../spec.md). Where this document and the feature spec differ, the feature spec wins, and the difference is a bug in this document.

## Scope

From the [feature plan](../plan.md#a-drink-storage):

- **Rules:** S1–S11 of the feature spec, as written there.
- **Behaviors:** 28 (the storage error screen), and the data side of:
  - behavior 4 (`logAgain`)
  - behavior 7 (`recentPresetIds`)
  - behaviors 15, 23, and 25 (soft delete and restore)
  - behavior 27 (hidden-preset rows)
- **Acceptance criteria:** 1–9; the data-layer parts of 5, 12, and 14; and the storage part of 23.

**Not in scope:** presets and units (003b), screens other than the error screen (003c), and hosting.

## Behavior

1. **Startup.** `StorageProvider` wraps the app in `src/app/_layout.tsx`. While the database opens and migrates, it shows a plain loading state. When that succeeds, it renders the app. When it fails, it renders the storage error screen.
2. **Storage error screen** (feature behavior 28, rules S6 and S7). It shows a heading, a plain-language explanation, the technical error text in a smaller style, and a "Try again" button that repeats the open. The explanation depends on the failure:
   - **Newer database** (S7): "This data was saved by a newer version of OverCaffeinated. Reload or update the app."
   - **Storage unavailable** (feature behavior 28, acceptance criteria 8 and 9): "OverCaffeinated couldn't open its storage. It may already be open in another tab, or this may be a private window, where browsers block storage. Close other OverCaffeinated tabs or use a normal window, then try again."
   - **Anything else:** "OverCaffeinated couldn't open its storage. Your data hasn't been changed."
3. **Persistent storage** (feature rule S3, D19).
   - After the database opens, the provider checks `persistentStorageStatus()`, which never prompts.
   - After the first successful `add` into an empty drink log, it calls `requestPersistentStorage()` once and updates the status.
   - `usePersistentStorage()` exposes `status`, `request()` (for "Ask again"), `dismissed`, and `dismiss()` for 003c's notice.
   - A failed check or request counts as `unsupported` and never affects storage.
   - Native always reports `unsupported`, and treats the notice as dismissed.
4. **Writes notify readers.** Every successful write increases `useDataVersion()`, so screens re-query.

## Rules (specific to this subfeature)

- **A1. Repository details.**
  - `listInRange` returns non-deleted drinks with `takenAt` in `[start, end)`, ordered by `takenAt` ascending, then by `createdAt`.
  - `recentPresetIds(since, limit)` returns the distinct non-null `preset_id`s of non-deleted drinks with `taken_at ≥ since`. They're ordered by each preset's latest `taken_at`, descending, with at most `limit` of them. It doesn't filter out hidden or missing presets; 003b does that (feature rule P4).
  - `logAgain(id, at)` copies a non-deleted drink's name, amount, serving label, preset identifier (ID), and volume inputs into a new drink at `at`.
  - `update` and `logAgain` on a deleted or unknown ID throw an error naming the ID.
- **A2. Error classification.** Open errors are sorted into three kinds, and the error screen uses the kind (behavior 2):
  - `newer-database`: a `NewerDatabaseError`.
  - `storage-unavailable`: the errors the browser check recorded for a second tab or a private window ([feature spec D2](../spec.md#decisions)). The match is on the error's name or message, ignoring case:
    - `NoModificationAllowedError` or "no modification allowed" (Firefox, second tab)
    - `InvalidStateError` or "invalid state" (Safari, second tab and private window)
    - `SecurityError` or "security error" (Firefox, private window)
    - "Access Handles cannot be created" (Chrome, second tab)

    One kind covers them all, because Safari reports the same error for a second tab and a private window.
  - `unknown`: anything else.
- **A2a. Retrying the page-load race.** On a full page load, the previous page's storage worker can still hold the database's file handles for a moment, so the first open fails as `storage-unavailable` even with one tab open. The provider retries only that kind, after 150, 300, 600, and 1,200 ms, before showing the error screen. A real second tab still gets the error screen, about 2.25 s later. (Found in the 003c browser test: 2 of about 6 page loads failed before the fix, and 0 of 8 after. Approved by the orchestrator, 2026-11-28.)
- **A3. Hidden presets.**
  - `hide(presetId)` inserts a row, or restores the soft-deleted one, so there's at most one live row per preset ID.
  - `show(presetId)` soft-deletes the live row.
  - `list()` returns live preset IDs.
  - Hiding or showing twice in a row is harmless.
- **A4. One write path.** Every repository write goes through `SqlDatabase.run` or `transaction`, sets `updated_at` to the current time, and then bumps the data version.
  > Superseded in part by [004 G5](../../004-settings/spec.md#rules): settings writes don't bump the data version.
- **A5. Time and IDs are injectable.** Repositories take a clock (`now(): EpochMs`) and an ID generator (`uuid(): string`), so tests are deterministic. In the app, they're `Date.now` and `expo-crypto`'s `randomUUID`.
- **A6. Async only (feature rule S2).**
  - Only `src/data/db/expoSqlite.ts` imports expo-sqlite, and it uses only async methods.
  - A lint rule in `src/` reports any call to a method whose name ends in `Sync` on an expo-sqlite object, and any import of `openDatabaseSync` or `deleteDatabaseSync`.
  - `metro.config.js` adds `wasm` to Metro's asset extensions. It sends no cross-origin headers.

## Contracts

The feature spec's storage contracts, unchanged: `SqlValue`, `SqlDatabase`, `Migration`, `MIGRATIONS`, `migrate`, `DrinkEntry`, `NewDrink`, `DrinkRepository` (including `recentPresetIds` and `logAgain`), `NewUserPreset`, `UserPresetRepository`, `HiddenPresetRepository`, `useDrinks`, `useUserPresets`, `useHiddenPresets`, `useDataVersion`, and `requestPersistentStorage`.

`UserPreset` (returned by `UserPresetRepository`) is defined by 003b's contract file `src/domain/presets/types.ts`. Because 003a is built first, the orchestrator writes that one type file during 003a's contracts step, exactly as the feature spec gives it.

From the feature spec, also: `PersistentStorageStatus`, `persistentStorageStatus`, `requestPersistentStorage`, `isStorageNoticeDismissed`, `dismissStorageNotice`, and `usePersistentStorage`.

Additions internal to this subfeature, not shared:

```ts
// src/data/errors.ts
export class NewerDatabaseError extends Error { constructor(public found: number, public latest: number) }
export type StorageErrorKind = 'newer-database' | 'storage-unavailable' | 'unknown';
export function classifyStorageError(error: unknown): StorageErrorKind; // A2

// src/data/repositories.ts: builds the repositories (A5)
export interface RepositoryDeps { db: SqlDatabase; now(): EpochMs; uuid(): string; onWrite(): void }
export function createRepositories(deps: RepositoryDeps): {
  drinks: DrinkRepository; userPresets: UserPresetRepository; hiddenPresets: HiddenPresetRepository;
};

// src/data/db/expoSqlite.ts: adapts expo-sqlite's async database to SqlDatabase
export function openAppDatabase(): Promise<SqlDatabase>;
```

## Platform behavior (Principle V)

As in the feature spec's platform table, for storage:

| Platform | Behavior |
|---|---|
| Web | expo-sqlite's WebAssembly build in a worker, storing in the Origin Private File System (OPFS), through the async API only, with no cross-origin headers (feature rule S2). A second tab, or a private window in Safari or Firefox, gets the storage-unavailable error screen. Persistence is requested. iPhone Safari is a known gap ([feature spec D2](../spec.md#decisions)). |
| iPhone, Expo Go and native | expo-sqlite's native SQLite. Persistence isn't requested. Not tested until the iPhone phase. |
| Android | Same as iPhone. Not built yet. |

## Acceptance criteria

These map to the feature spec's acceptance criteria. Each test names its feature criterion.

1. (Feature 1) Migrating an empty database gives the full schema for migrations 1 and 2, including the indexes. Migrating a version-1 database with sample drinks keeps every drink unchanged and adds the migration 2 tables.
2. (Feature 2) A migration that throws leaves `user_version` and the schema as they were.
3. (Feature 3) A database newer than the latest migration raises `NewerDatabaseError`, writes nothing, and is classified `newer-database`.
4. (Feature 4) For drinks, user presets, and hidden presets: soft delete hides the row from reads but keeps it, restore brings it back, and both change `updated_at`.
5. (Feature 5) Every S9 rule rejects bad input with an error naming the field. A 5,000 mg drink is accepted. Volume × concentration stores the computed `caffeine_mg`.
6. (Feature 6) `listInRange` returns drinks in `[start, end)`, in order, without deleted ones.
7. (A1) `recentPresetIds` returns distinct preset IDs by latest use, respects `since` and `limit`, and ignores deleted drinks and drinks without a preset.
8. (A1) `logAgain` copies every field except `id`, `taken_at`, and the timestamps, and leaves the original drink unchanged. It throws for a deleted ID.
9. (A3) Hide, then hide again, leaves one live row. Show soft-deletes it. Hide after show restores the same row.
10. (A2) Each recorded browser error (by name and by message) is classified `storage-unavailable`. A `NewerDatabaseError` is classified `newer-database`. Anything else is `unknown`.
11. (Feature 7 and 21) In the browser, a drink added through a temporary development-only test button (removed before 003c, or replaced by 003c's screens) survives a reload, a closed and reopened tab, and a browser restart.
12. (Feature 8) In a Firefox or Safari private window, the storage-unavailable error screen appears, not a blank page.
13. (Feature 9) In the browser, a second tab shows the storage-unavailable screen, and the first tab keeps working.
14. The error screen passes the accessibility criteria: a heading role, a labeled button, keyboard focus, and contrast in both themes.
15. (A6) A lint test shows that `db.runSync(...)` and `import { openDatabaseSync } from 'expo-sqlite'` in `src/` are reported, and that async calls aren't.
16. (Feature 30) Startup calls `persistentStorageStatus()` and never `requestPersistentStorage()`. The first `add` into an empty log calls `requestPersistentStorage()` exactly once, and later adds don't. `request()` calls it again and updates `status`. `dismiss()` sets `dismissed` and calls `dismissStorageNotice()`. On the web, a dismissal survives a reload.

## Decisions

- **D1. Startup gate in the root layout.** Opening the database before rendering the app keeps every screen simple: screens can assume storage is ready. The provider is the one place that handles failure (Principle IV).
- **D2. A temporary test button for the browser criteria.** Until 003c's screens exist, acceptance criteria 11–13 need a way to write a row in the browser. A development-only button behind `__DEV__` does that, and 003c removes it. It isn't shipped to users.
- **D3. Injected clock and IDs (A5).** This makes the repository tests deterministic without global fakes.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Data is stored only on the device. |
| II. Data survives | Feature rules S4–S7: soft deletes, tested migrations, no resets, protection from newer data, plus the browser survival checks (criteria 11–13). |
| III. Evidence-based and honest | Error messages say plainly what happened, and that data wasn't changed. |
| IV. One source of truth | One repository layer. The only platform code is the persistence adapter and the expo-sqlite adapter. |
| V. Degrades gracefully | The platform table above. Every failure shows the error screen. |
| VI. Rules, code, tests | Feature rules S1–S11 and A1–A6, each with tests. |
| VII. Simple, standard, free | expo-sqlite, as Expo documents it. The migration runner is the documented `user_version` pattern. |
| VIII. Ready for the public | The error screen meets the accessibility criteria (criterion 14). |
