# 003b Presets: plan

**Status:** Approved by the orchestrator (2026-11-28) · **Spec:** [spec.md](spec.md) · **Feature:** [spec](../spec.md), [plan](../plan.md) · **Research:** [003 research](../research.md)

## Approach

Three tasks, in order. The domain logic comes first, because both later tasks use its types.

```
T1 domain (catalog, units, decimals, Recent, large amounts) ─► T2 shared components and platform ─► T3 My drinks screens ─► integrate
```

## Plan decisions

- **PD1. `expo-localization` is the only new package.** It's added with `pnpm expo install` in T2. Links use React Native's `Linking`, so no other package is needed.
- **PD2. Component tests run in the native projects.** They're named `*.test.native.tsx`, as in 003a. The web is covered by the browser tests.
- **PD3. The catalog test recomputes values.** The P1 test parses each United States Department of Agriculture (USDA) derivation's numbers ("40 mg per 100 g × 237 g") and checks that they produce the stated mg. That way the data and the citation can't drift apart.
- **PD4. Routes.** `src/app/my-drinks/index.tsx`, `src/app/my-drinks/new.tsx`, and `src/app/my-drinks/[id].tsx`. The add and edit screens share one form component.
- **PD5. Undo is mounted at the root.** `UndoProvider` wraps the app in `src/app/_layout.tsx`, inside the storage provider, so every screen can show an Undo message.

## Tasks

### T1. Domain logic and catalog

- **Goal:** behavior 1, and rules B1, B2, B4, B5, and P1.
- **Owns:**
  - `src/domain/presets/builtin.ts` and `src/domain/presets/builtin.test.ts`
  - `src/domain/presets/recent.ts` and its test
  - `src/domain/units.ts` and its test
  - `src/domain/numbers.ts` and its test
  - `src/domain/drinks/today.ts` (only `LARGE_AMOUNT_MG` and `needsLargeAmountCheck`) and its test
- **Uses:** `src/domain/presets/types.ts`, the feature spec's behavior 16 table, and the research's confirmed values and sources.
- **Done when:**
  - 003b acceptance criteria 1, 2, 6, and 9 pass, plus the unit math in criterion 4.
  - Every constant cites its source.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** nothing.

### T2. Shared components and platform

- **Goal:** behaviors 7–9 and rule B3, plus the locale and announce adapters.
- **Owns:**
  - `package.json` (dependencies only) and `pnpm-lock.yaml`
  - `src/platform/locale.ts`, `src/platform/announce.ts`, `src/platform/announce.web.ts`, and their tests
  - `src/data/useVolumeUnit.ts` and its test
  - `src/components/CaffeineAmountInput.tsx`, `src/components/LargeAmountCheck.tsx`, and `src/components/UndoBar.tsx`
  - their `*.test.native.tsx` tests
- **Uses:** T1's units and numbers, and the theme.
- **Done when:**
  - 003b acceptance criteria 4 (the component side), 10, and the component parts of 11 pass.
  - The Undo bar stays at least 5 seconds (tested with fake timers and `act`, without `waitFor`), and a new message replaces the old one.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass.
- **Depends on:** T1.

### T3. My drinks screens

- **Goal:** behaviors 2–6.
- **Owns:**
  - `src/app/my-drinks/` (all three routes)
  - `src/components/PresetForm.tsx` and `src/components/PresetSourceDetails.tsx`
  - their `*.test.native.tsx` tests
  - `src/app/_layout.tsx` (only to add `UndoProvider` and the routes' screen options)
- **Uses:** T1, T2, and 003a's hooks (`useUserPresets`, `useHiddenPresets`, `useDataVersion`).
- **Done when:**
  - 003b acceptance criteria 3, 7, 8, and the screen parts of 11 pass in native component tests, with the repositories faked.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass.
- **Depends on:** T1 and T2.

## Integration and testing (orchestrator)

1. Review and commit each task. Run the full checks.
2. Browser tests in Chrome, at `/my-drinks`:
   - Add a 16 fl oz preset with the concentration in volume mode (or mL, depending on the locale's unit). The total shows live.
   - Add a 1,200 mg preset and check that "Go back" saves nothing, then save it.
   - Edit a preset, delete it, then Undo.
   - Hide and show a built-in, then reload.
   - Open a source link.
   - Check the keyboard path and the accessibility tree.
   - Check that logged test drinks are unchanged after edits.
3. Merge into `feature/003-drink-logging`, and tell the user.

## Risks

| Risk | What happens |
|---|---|
| `expo-localization` reports no region on the web for some browsers | B3 falls back to mL, which is safe. Feature 004 adds the setting. |
| Fake timers and React Native Testing Library interact badly | Use `act` with `advanceTimersByTime`, never `waitFor`, as the research advised |
| The Undo bar overlaps content on small screens | Checked in the browser at phone width (390 px) |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I–II | On-device presets with soft deletes and Undo. Logged drinks are never changed. |
| III | The catalog test ties each value to its cited derivation (PD3). |
| IV–V | Logic lives in the domain, platform code in adapters, and screens are thin. |
| VI | Every criterion is assigned to a task. |
| VII | One Expo package. No component library. |
| VIII | Accessibility criteria are covered in component tests and the browser. |
