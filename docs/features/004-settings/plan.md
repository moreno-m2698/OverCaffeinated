# 004 Settings: plan

**Status:** Draft, awaiting user review · **Spec:** [spec.md](spec.md) (approved 2026-11-29) · **Research:** [research.md](research.md)

## Approach

**One pull request, no split.** The feature has five tasks on about the scale of 003c:

- one domain layer
- one storage change: a table, a repository, and the provider
- two new fields
- two screens

None of them needs a separately reviewed spec.

T1 builds the pure domain pieces. Then T2 (storage), T3 (fields), and T5 (About) run in parallel. T4 (the Settings screen and the Today changes) waits for T2 and T3.

```
T1 domain ──┬─► T2 storage and useSettings ──┐
            ├─► T3 clock and duration fields ┴─► T4 Settings screen and Today ─┐
            └─► T5 About the estimates ─────────────────────────────────────────┴─► integrate ─► PR
```

## Contracts (written by the orchestrator before any coder starts)

- **`src/domain/types.ts`:** adds `Settings` and `InstantSettingKey`, as in the spec.
- **`src/data/types.ts`:** adds `SettingsRepository`, as in the spec. It also adds `SettingsValue`, the return type of `useSettings()`: `{ settings, set, confirmSleep, clearBedtime }`.
- **`src/platform/fields.types.ts`:**
  - `ClockTimeFieldProps`, from the spec.
  - `DurationFieldProps`: `{ label: string; value: number; onChange(minutes: number): void }`. The value is in minutes, always within `SLEEP_MINUTES`.
  - Both platform files of each field import their props from here.

The function contracts in the spec (`DEFAULT_SETTINGS`, `SETTING_LIMITS`, `isValidSetting`, `settingsFromStored`, `roundToStep`) are implemented by T1 in `src/domain/settings.ts`, with exactly the spec's signatures.

## Plan decisions

- **PD1. One PR.** See Approach.
- **PD2. Settings writes don't bump `dataVersion`.**
  - 003a's `commitWrite` always calls `onWrite`, which bumps `dataVersion`.
  - The settings repository calls `db.transaction` directly instead, and the provider updates its settings state after the write succeeds (G5).
  - This departs from [003a A4](../003-drink-logging/a-drink-storage/spec.md#rules-specific-to-this-subfeature) ("…then bumps the data version"). The constitution's documentation standards require the newer spec to say so. With the user's approval of this plan, the orchestrator will:
    - add "This overrides 003a A4 for settings writes" to 004 G5
    - add a one-line pointer at 003a A4
- **PD3. Upsert.** Writes use `INSERT INTO settings … ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`. SQLite has supported this since 3.24 (2018). Node tests run it on `node:sqlite`, and the browser check confirms it on the web build.
- **PD4. Time to peak.**
  - T1 adds `timeToPeakHours(params)` to `src/domain/caffeine/model.ts`, using the closed form `ln(kₐ/kₑ) / (kₐ − kₑ)`, where `kₑ = ln 2 / half-life`.
  - That gives 40.3, 44.3, and 49.5 minutes for the three profiles.
  - The About page shows the `average` profile's value rounded to the nearest 5 minutes ("about 45 minutes"). A test checks the page text against the function.
  - This adds to 002's model contract without changing anything in it.
- **PD5. Validity helpers in 002's sleep module.** `sleep.ts` exports `isValidBedtime(time)` and `isValidSleepMinutes(minutes)`, built on its existing private checks. `isValidSetting` uses them, so the 5-minute rule lives in one place (Principle IV).
- **PD6. Clock-time display.**
  - `formatClockTime(time, locale?)`, in a new file `src/domain/time/clock.ts`, formats a `ClockTime` with `Intl.DateTimeFormat` (`hour: 'numeric', minute: '2-digit'`), like `DrinkRow`.
  - It uses a fixed reference date in Coordinated Universal Time (UTC), so daylight saving can't shift the displayed time.
  - Tests pass an explicit locale.
- **PD7. The fields on each platform.**
  - **Web:** the bedtime field is `<input type="time" step="300">`, rounded with `roundToStep` (G7). The duration field is two `<select>`s: hours 0–24 and minutes 0–55 in steps of 5, with only 0 offered when hours is 24. Both are built with React DOM, `<label htmlFor>`, and `useId`, like `TimeField.web.tsx`.
  - **Native:** the bedtime field uses `@expo/ui`'s `DateTimePicker` with `mode="time"`. The installed version has no minute-interval prop, so G7 rounding is the only control. React Native has no built-in select, so the native duration field is two −/+ pairs (hours, and minutes by 5).
  - Native isn't tested until the iPhone phase, as before.
- **PD8. Steppers.**
  - A `Stepper` component has − and + buttons labeled "Decrease …" and "Increase …".
  - The value and unit are shown as text in a polite live region.
  - At the minimum or maximum, the matching button is disabled, with an explicit `aria-disabled`.
- **PD9. Choice groups.** The unit choice uses a `ChoiceGroup` component, which 007 can reuse for the profile. It follows `CaffeineAmountInput`'s radio pattern: `radiogroup`, `radio`, and explicit `aria-checked`.
- **PD10. Messages on the web.** `announce()` does nothing on the web, so the G6 messages use `accessibilityLiveRegion="polite"`, as `DrinkForm` does.
- **PD11. Unconfirmed sleep changes are local state.** The Sleep section keeps its draft bedtime and duration in component state. Leaving the screen unmounts it, which discards the draft (behavior 1).
- **PD12. Sources for the About page.**
  - The page reads a typed source list in `src/domain/sources.ts`. It reuses `FDA_SPILLING_THE_BEANS` from `builtin.ts` instead of copying it.
  - Each entry has a title, a stable link (PubMed or DOI, as verified in research), and an access date.
  - The About page's sentence on how half-lives vary uses only what a verified source supports (see research).

## Tasks

### T1. Domain

- **Goal:** the pure logic for G2, G7, PD4, PD5, and PD6.
- **Owns:**
  - `src/domain/settings.ts` and its test
  - `src/domain/time/clock.ts` and its test
  - `src/domain/time/sleep.ts` (only the two exported helpers, PD5) and its test
  - `src/domain/caffeine/model.ts` (only `timeToPeakHours`, PD4) and its test
- **Contracts:** `src/domain/types.ts`.
- **Done when:**
  - Acceptance criteria 2 (domain parts) and 7 (`roundToStep`) pass.
  - `formatClockTime` and `timeToPeakHours` are tested.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** nothing.

### T2. Storage and `useSettings`

- **Goal:** rules G1–G6 at the data level, and behavior 4's "without a reload".
- **Owns:**
  - `src/data/db/migrations.ts` and `migrations.test.node.ts`. That test has these fixes:
    - the failing-migration test moves to version `MIGRATIONS.length + 1`
    - the hardcoded `2`s go
    - presets and hidden presets are seeded for G1
  - `src/data/settings.ts` and `settings.test.node.ts`
  - `src/data/repositories.ts`
  - `src/data/StorageProvider.tsx` and `StorageProvider.test.native.tsx`
  - `src/data/useVolumeUnit.ts` and its test
  - existing test files, only to add `useSettings` to their mocks of `@/data/StorageProvider` where needed
- **Contracts:** `src/data/types.ts`, `src/domain/types.ts`.
- **Done when:**
  - Acceptance criteria 1, 2 (repository parts), 3, 4 (through `useVolumeUnit`), 5, and 6 (data parts) pass.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** T1.

### T3. Clock-time and duration fields

- **Goal:** the bedtime and duration pickers (behavior 1, G7, PD7).
- **Owns:** `src/platform/ClockTimeField.tsx`, `ClockTimeField.web.tsx`, `DurationField.tsx`, and `DurationField.web.tsx`, and native tests for the native files.
- **Contracts:** `src/platform/fields.types.ts`.
- **Done when:**
  - The native files' tests cover rounding and the 24-hour rule.
  - Lint, type-check, `pnpm test`, and `pnpm run build:web` pass.
  - The web bundle still doesn't contain `@expo/ui`.
- **Depends on:** T1.

### T4. Settings screen and Today

- **Goal:** behaviors 1–7 on screen, including G6 messages.
- **Owns:**
  - `src/app/settings.tsx`
  - `src/components/SleepSchedule.tsx`, `Stepper.tsx`, and `ChoiceGroup.tsx`, and their native tests
  - `src/__tests__/settings-screen.test.native.tsx`
  - `src/app/index.tsx` and `src/__tests__/index-screen.test.native.tsx` (the Settings button and the About link)
  - `src/app/_layout.tsx` (only the `settings` and `about` screen titles)
- **Contracts:** `src/data/types.ts`, `src/platform/fields.types.ts`.
- **Done when:**
  - Acceptance criteria 5 (confirmed versus unconfirmed), 6 (screen parts), 8, and 12 pass in native tests.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** T2 and T3.

### T5. About the estimates

- **Goal:** behaviors 8 and 9.
- **Owns:**
  - `src/app/about.tsx`
  - `src/domain/sources.ts` and its test
  - `src/__tests__/about-screen.test.native.tsx`
- **Contracts:** none new. It reads the 002 constants and T1's `timeToPeakHours`.
- **Done when:**
  - Acceptance criterion 11 passes: every number on the page matches the constants.
  - Every source has a stable link and an access date.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** T1.

## Integration and testing (orchestrator)

1. Review and commit each task, then run the full checks: lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web`.
2. In Chrome at 390 px, run acceptance criteria 8–10 and 12:
   - the preview cases
   - confirm, Cancel, and reload
   - Clear bedtime
   - every instant save surviving a reload
   - a typed off-step bedtime getting rounded
   - unit switching on Add drink and My drinks
   - keyboard use
   - both themes
3. A Safari and Firefox pass by the user:
   - the bedtime field's step behavior (D7 is unconfirmed in those browsers)
   - confirm and reload
   - the duration selects
4. Open the feature's pull request against `main`.

## Risks

| Risk | What happens |
|---|---|
| Rounding while the user types a bedtime feels jumpy in some browser | It's checked in the browser pass. If it's awkward, rounding moves to blur, which needs a small G7 revision and the user's approval. |
| `@expo/ui`'s time mode differs from its type definitions | Native isn't tested until the iPhone phase. T3 type-checks against the installed package. |
| Upsert isn't supported by the web build's SQLite | It's confirmed in the browser check. The fallback is an update, then an insert, inside the same transaction. |
| Screen tests that mock `StorageProvider` break when `useVolumeUnit` starts calling `useSettings` | T2 owns adding `useSettings` to those mocks. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I. Local-first and private | Settings are stored in the same on-device database. |
| II. Data survives | Migration 3 is tested from every older version, with drinks, presets, and hidden presets seeded. |
| III. Evidence-based and honest | The About page uses verified, stable sources (PD12). The time to peak is computed, not typed in (PD4). |
| IV. One source of truth | The 5-minute rule lives in 002's sleep module (PD5). The page's numbers come from constants, and the FDA source is reused, not copied. |
| V. Degrades gracefully | Platform differences are limited to the two fields (PD7). |
| VI. Rules, code, tests | Every acceptance criterion is assigned to a task or to the browser tests. |
| VII. Simple, standard, free | No new packages. The fields use the platforms' own controls. |
| VIII. Ready for the public | Radio groups, accessible steppers, live regions on the web (PD10), keyboard use, and both themes. |
| Documentation standards | PD2 records the override of 003a A4, with a pointer. |
