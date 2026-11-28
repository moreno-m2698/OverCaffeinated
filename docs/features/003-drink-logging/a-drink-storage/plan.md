# 003a Drink storage: plan

**Status:** Approved by the orchestrator (2026-11-28); T5 added for feature D19 and approved by the orchestrator (2026-11-28) · **Spec:** [spec.md](spec.md) · **Feature:** [spec](../spec.md), [plan](../plan.md) · **Research:** [003 research](../research.md#planning-research), feature [spec D2](../spec.md#decisions) (browser check)

## Approach

Four tasks. T1 and T2 run in parallel, then T3, then T4.

```
contracts (orchestrator) ──┬─► T1 migrations + Node test database ──► T3 repositories ─┐
                           └─► T2 expo-sqlite adapter, error screen, platform, lint ───┴─► T4 provider + wiring ─► integrate
```

## Plan decisions

- **PD1. Tests use `node:sqlite` behind `SqlDatabase`.** A small test-only adapter wraps Node.js's built-in `node:sqlite` (no dependency) in the async `SqlDatabase` interface. Migrations and repositories run the same SQL against it.
  - Data-layer tests are named `*.test.node.ts`. jest-expo's Node project matches that pattern, but its iOS, Android, and web projects don't, so `node:sqlite` only ever loads under Node.js.
  - If `node:sqlite` doesn't load in Jest 30, T1 switches to `sql.js`, a WebAssembly SQLite with an MIT license that needs no build approval, and reports it.
- **PD2. The expo-sqlite adapter serializes every call.** Without an exclusive transaction, which expo-sqlite doesn't support on the web, two async calls could interleave inside a transaction. So `openAppDatabase()` puts every operation through one promise queue, and `transaction()` holds the queue until it commits or rolls back.
- **PD3. Migrations run inside `SqlDatabase.transaction`.** Each migration and its `PRAGMA user_version` bump share one transaction (feature rule S5). The runner reads `user_version` first, and throws `NewerDatabaseError` before changing anything when the database is newer (S7).
- **PD4. Packages.** `expo-sqlite` and `expo-crypto` are added with `pnpm expo install`, so their versions match the SDK (expo-sqlite 58.0.18 was tested in the browser check). No other runtime packages are added.
- **PD5. Lint rule for S2 and A6.** It's added to `eslint.config.js` for all of `src/`:
  - `no-restricted-syntax` with `CallExpression[callee.property.name=/Sync$/]`
  - `no-restricted-imports` for `openDatabaseSync` and `deleteDatabaseSync` from `expo-sqlite`

  It's added to the existing per-folder rule objects, so it doesn't override them (001 PD9). The existing lint-rule test gets cases for it.
- **PD6. The test button.** It's development-only, appears only when `__DEV__` is true, sits on the placeholder home screen, and adds a sample drink through `useDrinks()`. 003c removes it (spec D2).

## Contracts written by the orchestrator (before T1 and T2)

- `src/data/db/sql.ts`: `SqlValue` and `SqlDatabase`, as in the feature spec.
- `src/data/types.ts`:
  - `Migration`, `DrinkEntry`, `NewDrink`, `DrinkRepository`, `NewUserPreset`, `UserPresetRepository`, `HiddenPresetRepository`, as in the feature spec
  - `StorageErrorKind` and `RepositoryDeps`, as in the 003a spec
- `src/domain/presets/types.ts`: `PresetSource`, `BuiltinPreset`, `UserPreset`, `Preset`, as in the feature spec. 003b uses this file unchanged.

## Tasks

### T1. Migrations and the Node.js test database

- **Goal:** feature rules S5, S7, S10 (migrations 1 and 2), and PD1 and PD3.
- **Owns:**
  - `src/data/db/migrations.ts`
  - `src/data/db/testing/` (the `node:sqlite` adapter and test helpers)
  - `src/data/db/migrations.test.node.ts`
- **Uses:** `src/data/db/sql.ts`, `src/data/types.ts`, and the feature spec's schema.
- **Done when:** 003a acceptance criteria 1–3 pass. Also:
  - the schema test checks every column, type, and index, including the unique partial index on `hidden_builtin_presets`
  - the migration-failure test uses a throwaway failing migration injected into `migrate()`'s list (the runner takes the list as an optional argument)
  - lint, type-check, and `pnpm test` pass
  - the report says whether `node:sqlite` printed warnings or needed the PD1 fallback
- **Depends on:** the contracts.

### T2. expo-sqlite adapter, error screen, platform adapter, Metro, and lint

- **Goal:** rule A2, A6 and S2 (PD5), S3, behavior 2's screen, PD2, and PD4.
- **Owns:**
  - `package.json` (dependencies only) and `pnpm-lock.yaml`
  - `metro.config.js`
  - `eslint.config.js` and `tooling/lint-rules.node-test.js` (new cases only)
  - `src/data/db/expoSqlite.ts`
  - `src/data/errors.ts` and `src/data/errors.test.ts`
  - `src/platform/storagePersistence.ts` and `src/platform/storagePersistence.web.ts`
  - `src/components/StorageErrorScreen.tsx` and its native test
- **Uses:** `src/data/db/sql.ts`, `src/data/types.ts`, and the theme.
- **Done when:**
  - 003a acceptance criteria 10 and 15 pass.
  - The error screen shows the right wording for each kind, has a heading role and a labeled "Try again" button, and is tested in the native projects.
  - `pnpm run build:web` still passes, and the exported `dist/` contains expo-sqlite's `.wasm` file.
  - Lint, type-check, `pnpm test`, and `pnpm run doctor` pass.
- **Depends on:** the contracts.

### T3. Repositories

- **Goal:** rules A1, A3, A4, and A5, feature rules S4, S8, S9, S10 (the `caffeine_mg` computation), and S11 (no upper limit).
- **Owns:**
  - `src/data/repositories.ts`, `src/data/drinks.ts`, `src/data/userPresets.ts`, and `src/data/hiddenPresets.ts`
  - their `*.test.node.ts` tests
- **Uses:** the contracts, T1's migrations, and T1's Node.js test database.
- **Done when:**
  - 003a acceptance criteria 4–9 pass, using an injected clock and UUID generator.
  - Every write bumps `onWrite` exactly once.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** T1.

### T4. Storage provider and wiring

- **Goal:** behaviors 1, 3, and 4, and PD6. Wire everything into the app.
- **Owns:**
  - `src/data/StorageProvider.tsx` and `src/data/StorageProvider.test.tsx` (native projects, with a fake `SqlDatabase`)
  - `src/app/_layout.tsx` and `src/app/index.tsx` (the test button only)
- **Uses:** T2's adapter, errors, error screen, and persistence adapter, plus T3's `createRepositories`.
- **Done when:**
  - The provider shows the loading state, then either the app or the error screen with the right kind, and "Try again" retries.
  - The hooks return working repositories, and `useDataVersion()` increases after a write.
  - `requestPersistentStorage()` is called once on the web.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass.
- **Depends on:** T2 and T3.

### T5. Persistent storage status and the first-drink request (feature D19)

- **Goal:** 003a behavior 3 as revised, and feature rule S3 as revised.
- **Owns:**
  - `src/platform/storagePersistence.ts` and `src/platform/storagePersistence.web.ts`, plus a new `storagePersistence.web.test.ts` if it's testable in the web project
  - `src/data/StorageProvider.tsx` and `src/data/StorageProvider.test.native.tsx`
- **Uses:** the feature spec's revised contracts for the adapter and `usePersistentStorage`.
- **Done when:**
  - 003a acceptance criterion 16 passes.
  - The provider no longer calls `requestPersistentStorage()` at startup.
  - The web adapter's `persistentStorageStatus()` uses `navigator.storage.persisted()`. Dismissal uses `localStorage` under the key `overcaffeinated.storageNoticeDismissed`, and any `localStorage` error counts as not dismissed.
  - Native returns `unsupported`, and counts the notice as dismissed.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass.
- **Depends on:** T4.

## Integration and testing (orchestrator)

1. Review and commit each task. Run the full checks.
2. Browser tests in Chrome, for 003a acceptance criteria 11–14:
   - add with the test button, then reload, close and reopen the tab, and confirm the drink is still there
   - open a second tab and confirm the error screen, while the first tab keeps working
   - check the error screen's accessibility tree and contrast
3. Ask the user for a short Safari and Firefox pass on criteria 11–13: reload, second tab, and private window. Criterion 12's private window can only be checked in those two browsers.
4. Merge into `feature/003-drink-logging` (no PR) and tell the user.

## Risks

| Risk | What happens |
|---|---|
| `node:sqlite` fails in Jest 30 | Switch to `sql.js` (PD1) |
| expo-sqlite's web worker behaves differently inside the app than in the browser check | The browser tests in step 2 catch it before merging |
| A browser's error wording changes in a future version | The error falls back to `unknown`, which still shows the error screen and never loses data. Each newly seen wording gets added to A2 when it turns up. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I. Local-first and private | Only on-device storage. No network. |
| II. Data survives | Migrations are tested from empty and from version 1. A failure never resets anything. The browser checks cover reloads and restarts. |
| III. Evidence-based and honest | Error wording comes from the recorded browser results. |
| IV. One source of truth | One `SqlDatabase` interface for the app and tests. Platform code is limited to the persistence adapter and the expo-sqlite adapter. |
| V. Degrades gracefully | Every failure shows the error screen. iPhone Safari is a recorded gap. |
| VI. Rules, code, tests | Every 003a rule and criterion is assigned to a task, with tests. |
| VII. Simple, standard, free | Expo packages, the built-in `node:sqlite`, and no object-relational mapping (ORM) library. |
| VIII. Ready for the public | The error screen meets the accessibility criteria. |
