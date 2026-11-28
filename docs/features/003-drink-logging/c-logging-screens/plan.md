# 003c Logging screens: plan

**Status:** Approved by the orchestrator (2026-11-28) · **Spec:** [spec.md](spec.md) · **Feature:** [spec](../spec.md), [plan](../plan.md)

## Approach

T1 builds the time logic, the time field, and the day hook. Then T2 (Today) and T3 (Add and Edit drink) run in parallel, because they own different files.

```
T1 time logic, time field, useToday, hasDrinks ──┬─► T2 Today screen ───────────┐
                                                 └─► T3 Add drink and Edit drink ┴─► integrate ─► merge into 003
```

## Plan decisions

- **PD1. `@expo/ui` is added back.** It was removed in 001 because nothing used it. T1 adds it with `pnpm expo install @expo/ui` for the native picker. Only `src/platform/TimeField.tsx` imports it, so the web bundle never includes it. Jest tests mock it.
- **PD2. The web time field uses plain DOM inputs.** `TimeField.web.tsx` renders `<select>` (Today or Yesterday) and `<input type="time">` through React DOM, which Expo documents for web-only files. It's labeled with `<label htmlFor>` and `useId`.
- **PD3. Screen tests are native, and the web is tested in the browser.** Same as 003a and 003b. `TimeField.web.tsx` is covered by the browser tests, and its date-and-time combining logic is a pure, tested helper in `src/domain/drinks/time.ts`.
- **PD4. Header titles.** Today keeps the header hidden, because the screen has its own heading. `/add` is "Add drink" and `/drink/[id]` is "Edit drink". T3 owns these lines in `_layout.tsx`.

## Tasks

### T1. Time logic, time field, day hook, and the "ever logged" flag

- **Goal:** rules C2 and C4, behavior 9 (the time field), and `useToday` (C3).
- **Owns:**
  - `src/domain/drinks/time.ts` and its test
  - `src/domain/drinks/today.ts` (adds `totalMgOf` and `toDoses`) and its test
  - `src/platform/TimeField.tsx` and `src/platform/TimeField.web.tsx`
  - `src/components/useToday.ts` and its native test
  - `src/data/StorageProvider.tsx` (only to expose `hasDrinks` read-only on `usePersistentStorage`) and its test
  - `package.json` and `pnpm-lock.yaml` (`@expo/ui` only)
- **Done when:**
  - 003c acceptance criterion 4 passes at the domain level.
  - `useToday` switches day with a fake clock (criterion 5).
  - `hasDrinks` becomes true after the first add.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass, and the web bundle doesn't contain `@expo/ui`.
- **Depends on:** nothing.

### T2. Today screen

- **Goal:** behaviors 1–5, 10, and 11.
- **Owns:**
  - `src/app/index.tsx`
  - `src/components/DrinkRow.tsx` and `src/components/StorageNotice.tsx`, and their native tests
  - `src/__tests__/index-screen.test.native.tsx`
- **Done when:**
  - 003c acceptance criteria 5, 8, 10, 11 (Today parts), and 12 pass in native tests.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** T1.

### T3. Add drink and Edit drink

- **Goal:** behaviors 6–8.
- **Owns:**
  - `src/app/add.tsx` and `src/app/drink/[id].tsx`
  - `src/components/DrinkForm.tsx` and `src/components/PresetPicker.tsx`, and their native tests
  - `src/__tests__/add-drink*.test.native.tsx` and `src/__tests__/edit-drink*.test.native.tsx`
  - `src/app/_layout.tsx` (only the two `Stack.Screen` titles, PD4)
- **Done when:**
  - 003c acceptance criteria 2, 3, 6, 9, and 11 (form parts) pass in native tests.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass.
- **Depends on:** T1.

## Integration and testing (orchestrator)

1. Review and commit each task. Run the full checks.
2. Browser tests in Chrome at 390 px, covering 003c acceptance criteria 1–12:
   - log four kinds of drinks
   - pick a time from yesterday
   - Log again and Undo
   - edit and delete
   - the storage notice (Chrome returns `denied`), including Dismiss and a reload
   - keyboard use
   - both themes
3. Then the whole-feature check (feature plan "Integration and testing"):
   - every acceptance criterion from 1 to 31
   - a Safari and Firefox pass by the user: logging, a reload, a second tab, a private window, and Firefox's prompt after the first drink
   - the USDA source link
4. Merge 003c into `feature/003-drink-logging`, and open the feature's one pull request (PR) against `main`.

## Risks

| Risk | What happens |
|---|---|
| The `@expo/ui` picker's API differs from the research | Native isn't tested until the iPhone phase. T1 type-checks it against the installed package, and the web is unaffected. |
| The midnight timer drifts while a laptop sleeps | `useToday` also re-checks when the app becomes visible again (C3) |
| `<select>` and `<input type="time">` look different in each browser | They're the browsers' own controls, which are accessible by default. Checked in the user's Safari and Firefox pass. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I–II | No new storage. Every change goes through 003a's repositories. |
| III–IV | Domain functions for time and totals, so screens stay thin. |
| V | The platform difference is limited to the time field and the notice. |
| VI | Every criterion is assigned to a task or the browser tests. |
| VII | One Expo package, added back. |
| VIII | Accessibility is checked in tests and in the browser. |
