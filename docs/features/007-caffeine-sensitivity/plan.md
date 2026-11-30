# 007 Caffeine sensitivity: plan

**Status:** Draft, awaiting user approval · **Spec:** [spec.md](spec.md) (approved 2026-11-30)

## Approach

**One pull request, no split.** The feature adds one setting and passes it to the estimates that already exist. The work is three tasks:

- storing and reading the setting
- the Settings and About screens
- making the estimates use it

The orchestrator first adds `profile` to `Settings` (the contract). That breaks type-checking in every place that builds a full `Settings` object, so T1 runs first and fixes them all. T2 and T3 then run in parallel, because they own different files.

```
contract ─► T1 setting storage + test fixtures ─┬─► T2 Settings and About screens ─┬─► integrate ─► PR
                                                └─► T3 estimates use the profile ───┘
```

## Research summary

Findings from a `researcher` subagent (2026-11-30):

- **No migration is needed.** 004's `settings` table stores one row per key (version 3). A new key is one more row.
- **Three places list the keys explicitly:**
  - `SETTING_KEYS` in `src/data/settings.ts`
  - `isValidSetting` in `src/domain/settings.ts`
  - `settingsFromStored` in `src/domain/settings.ts`

  Without `profile` in all three, the stored value is ignored or rejected.
- **`InstantSettingKey` picks up `profile` automatically,** so `useSettings().set('profile', …)` works with no change to `StorageProvider`.
- **Estimates use a fixed profile in three places:** `src/app/index.tsx`, `src/components/IntakeWarnings.tsx`, and `src/app/about.tsx`. Each uses `paramsFor(DEFAULT_PROFILE)`.
- **`ChoiceGroup` shows only the label.** It passes `description` to screen readers as a hint and doesn't show it.
- **The About page already cites both sources:** Parsons & Neims 1978 for smoking and Abernethy & Todd 1985 for oral contraceptives. Both are in `src/domain/sources.ts`, so no new source entries are needed.
- **Tests to update:**
  - `settings.test.ts` checks that `profile` is not a setting.
  - `about-screen.test.native.tsx` checks that the page never mentions a profile.
  - About 8 test files build full `Settings` objects.

## Contract (written by the orchestrator before any coder starts)

- **`src/domain/types.ts`:** `Settings` gains `profile: ProfileId`, as the spec says.

## Plan decisions

- **PD1. One PR.** It's smaller than 005 or 006, with no new dependencies.
- **PD2. The half-life is part of each choice's label.** The spec asks for plain visible descriptions, and `ChoiceGroup` doesn't show `description`. The labels read "Faster (about 3.5-hour half-life)", "Average (about 5 hours)", and "Slower (about 8 hours)". The numbers come from `PROFILES`, so nothing is typed twice, and `ChoiceGroup` doesn't change.
- **PD3. The section sits after "Limits" and before "Units".** Its heading is "How fast you clear caffeine". Under the choices are:
  - the explanation of what speeds and slows clearance
  - the pregnancy note
  - the line about what a change does (spec D2)
  - an "About the estimates" link
- **PD4. Each screen works out the parameters on each render.** It calls `paramsFor(settings.profile)` where it used to call `paramsFor(DEFAULT_PROFILE)`. Settings come from `useSettings()`, so a change updates the screen at once, without a reload (spec behavior 2).
- **PD5. The About page names all three profiles.** The sentence on a single half-life is replaced. The new text gives each profile's half-life from `PROFILES`, with its source:
  - Faster: Parsons & Neims 1978
  - Average: the 002 sources
  - Slower: Abernethy & Todd 1985

  The worked example (time to peak, amount at bedtime) keeps the average profile and says so.

## Tasks

### T1. Setting storage and test fixtures

- **Goal:** spec acceptance criterion 1, PD1.
- **Owns:**
  - `src/domain/settings.ts` and its test: `DEFAULT_SETTINGS.profile = DEFAULT_PROFILE`, `isValidSetting` for `profile` (one of the `PROFILES` keys), and `settingsFromStored`.
  - `src/data/settings.ts` and `src/data/settings.test.node.ts`: `SETTING_KEYS`.
  - Adding `profile: 'average'` to every test fixture that builds a full `Settings` object, and nothing else in those files:
    - `src/domain/dashboard.test.ts`
    - `src/domain/warnings.test.ts`
    - `src/components/DashboardSummary.test.native.tsx`
    - `src/__tests__/index-screen.test.native.tsx`
    - `src/__tests__/settings-screen.test.native.tsx`
    - `src/__tests__/add-drink.test.native.tsx`
    - `src/__tests__/edit-drink.test.native.tsx`
    - `src/components/DrinkForm.test.native.tsx`
    - `src/data/StorageProvider.test.native.tsx` and `src/data/useVolumeUnit.test.native.tsx`, if needed
- **Contracts:** `src/domain/types.ts`, `src/domain/caffeine/profiles.ts`.
- **Done when:**
  - A stored profile survives a reload (a repository test with the Node.js SQLite engine).
  - A missing profile falls back to `average`. An invalid one falls back with a warning and isn't deleted (004 G2).
  - `set('profile', …)` rejects a value that isn't a profile.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** the contract.

### T2. Settings and About screens

- **Goal:** spec behaviors 1 and 3, acceptance criteria 4 and 5, PD2, PD3, and PD5.
- **Owns:**
  - `src/app/settings.tsx` and `src/__tests__/settings-screen.test.native.tsx`
  - `src/app/about.tsx` and `src/__tests__/about-screen.test.native.tsx`
- **Contracts:** `useSettings`, `ChoiceGroup`, `PROFILES`, `SOURCES`.
- **Done when:**
  - The three choices work as a labeled radio group, and a change calls `set('profile', …)` once.
  - Every half-life shown on both screens matches `PROFILES` (the tests read `PROFILES`, not typed numbers).
  - The About page cites each profile's source, and its test no longer forbids the word "profile".
  - Lint, type-check, its own tests, and `pnpm run build:web` pass.
- **Depends on:** T1.

### T3. Estimates use the profile

- **Goal:** spec behavior 2, acceptance criteria 2 and 3, PD4.
- **Owns:**
  - `src/app/index.tsx` and `src/__tests__/index-screen.test.native.tsx`
  - `src/components/IntakeWarnings.tsx` and `src/components/IntakeWarnings.test.native.tsx`
- **Contracts:** `useSettings`, `paramsFor`.
- **Done when:**
  - With the same drinks, changing the settings' `profile` from `average` to `slower` raises the "now" amount and the sleep line on Today, and can turn on a sleep warning. The daily total doesn't change.
  - A warning on the add screen depends on the profile in the same way.
  - Lint, type-check, its own tests, and `pnpm run build:web` pass.
- **Depends on:** T1.

## Integration and testing (orchestrator)

1. Review and commit each task. Then run lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web`.
2. In Chrome:
   - Change the profile in Settings, go back to Today, and check that the curve, "now", and the sleep line change without a reload.
   - Check that the daily total stays the same.
   - Check that an add-screen warning appears or disappears with the profile.
   - Reload, and check that the profile was kept.
   - Check the radio group with the keyboard (arrow keys and Space).
   - Read the About page.
   - Open both PubMed links in the browser, as 004 did.
   - Set the profile back to what it was.
3. A Safari and Firefox pass by the user.
4. Open the pull request against `main`.

## Risks

| Risk | What happens |
|---|---|
| A test fixture is missed and type-checking fails | T1 owns every fixture and runs the full type-check before it reports. |
| The longer labels wrap badly on a narrow phone | Checked in the browser at a narrow width where it allows. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I. Local-first and private | One more key, stored on the device. No health questions are asked. |
| II. Data survives | No migration. A missing or invalid value falls back to the default without deleting anything (004 G2). |
| III. Evidence-based and honest | Each profile names its source on the About page. Settings says what a change does (spec D2). |
| IV. One source of truth | The half-lives come from `PROFILES`, and the screens only call `paramsFor`. |
| V. Degrades gracefully | No platform-specific behavior. |
| VI. Rules, code, tests | Every acceptance criterion is assigned to a task or the browser tests. |
| VII. Simple, standard, free | It reuses `ChoiceGroup`, the settings table, and `useSettings`. |
| VIII. Ready for the public | A labeled radio group, with text that doesn't depend on color. |
