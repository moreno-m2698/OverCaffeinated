# 007 Caffeine sensitivity: research

**Gathered:** 2026-11-30 by a `researcher` subagent, reviewed by the orchestrator.

## Storing the setting

- **No migration is needed.** 004's `settings` table (migration version 3, `src/data/db/migrations.ts`) stores one row per key: `key` (text, primary key), `value` (JSON), and `updated_at`. A new key is one more row.
- **`Settings`** (`src/domain/types.ts`) has `bedtime`, `sleepMinutes`, `sleepThresholdMg`, `dailyLimitMg`, and `volumeUnit`. A comment there already says 007 adds `profile`. `ProfileId` is defined in the same file.
- **`InstantSettingKey`** is every `Settings` key except `bedtime` and `sleepMinutes`, so `profile` is picked up automatically. `useSettings().set('profile', …)` then works with no change to `StorageProvider`. `set` writes the row, then updates the settings in memory. It doesn't change the data version.
- **Three places list the keys explicitly.** Without `profile` in all three, a stored value is ignored or rejected:
  - `SETTING_KEYS` in `src/data/settings.ts`. Rows with other keys are filtered out when reading.
  - `isValidSetting` in `src/domain/settings.ts`. Its `default` case returns false.
  - `settingsFromStored` in `src/domain/settings.ts`, which builds each key in turn.
- **Fallbacks (004 G2)** are in `settingFromStored`. A missing key quietly uses the default. An invalid one logs a warning and uses the default. Neither deletes the stored row.

## The profiles

`src/domain/caffeine/profiles.ts`:

- `PROFILES`: `faster` 3.5 hours, `average` 5 hours, `slower` 8 hours. Each half-life has a comment citing its source.
- `DEFAULT_PROFILE = 'average'`.
- `paramsFor(profile)` returns the model parameters: the half-life, plus the shared absorption rate of 5 per hour. It throws on an unknown profile.

## Where estimates use a fixed profile

Each of these calls `paramsFor(DEFAULT_PROFILE)`:

- `src/app/index.tsx` (Today), once at module level. The result is used for `summarize` and the Log again check.
- `src/components/IntakeWarnings.tsx` (the add and edit warnings), once at module level.
- `src/app/about.tsx`, for the worked example: time to peak and the amount left at bedtime.

The domain tests (`model.test.ts`, `dashboard.test.ts`, `warnings.test.ts`) pass `paramsFor('average')` directly. They don't need to change.

## Settings screen

- **Section order** (`src/app/settings.tsx`):
  1. "Sleep"
  2. "Limits" (sleep threshold, then daily guideline). The daily guideline's note already has the sentence on pregnancy, trying to conceive, and breastfeeding.
  3. "Units" (volume unit)
  4. the "About the estimates" link
- **An instant setting** uses `ChoiceGroup` and `save(key, value)`. `save` clears any earlier error for that key, awaits `set`, and shows an error if it fails.
- **`ChoiceGroup`** (`src/components/ChoiceGroup.tsx`) takes `label`, `options` (`{ value, label, description? }`), `value`, and `onChange`. It's a labeled radio group. **It shows only each option's label.** It passes `description` to screen readers as a hint and doesn't show it. `onChange` fires only when the choice changes.
- **The screen test** (`src/__tests__/settings-screen.test.native.tsx`) mocks `useSettings`. It counts three "About the estimates" links, so a fourth link in the new section changes that number.

## About page and sources

- **The sentence to replace** (`src/app/about.tsx`, 004 behavior 8): every estimate assumes an average half-life of about 5 hours, which falls within the ranges reported by Lin 2022, Southward 2018, and Thorn 2012.
- **Both profile sources are already cited** on the page, for smoking and for oral contraceptives, and listed in `src/domain/sources.ts`. No new source entries are needed:
  - Parsons & Neims 1978, "Effect of smoking on caffeine clearance", *Clinical Pharmacology and Therapeutics* 24(1):40–45, [PMID 657717](https://pubmed.ncbi.nlm.nih.gov/657717/), [doi:10.1002/cpt197824140](https://doi.org/10.1002/cpt197824140). Smokers' half-life about 3.5 hours, against 6.0 hours for nonsmokers.
  - Abernethy & Todd 1985, "Impairment of caffeine clearance by chronic use of low-dose oestrogen-containing oral contraceptives", *European Journal of Clinical Pharmacology* 28(4):425–428, [PMID 4029248](https://pubmed.ncbi.nlm.nih.gov/4029248/), [doi:10.1007/BF00544361](https://doi.org/10.1007/BF00544361). Oral contraceptive users 7.88 hours, against 5.37 hours for controls.
- **The average's sources** ([002 research](../002-caffeine-model/research.md)): Lin 2022 (2.5–5 hours), Southward 2018 (4–6 hours), Thorn 2012 (4–5 hours), and Abernethy & Todd's controls (5.37 hours).
- **PubMed blocks automated fetching.** In 004, the orchestrator opened each link in a browser during integration ([004 research](../004-settings/research.md#sources-for-the-about-page)).
- **The About page test** checks that the page never mentions "profile" or "sensitivity". 007 changes that.

## Pregnancy note (002 D9)

002 doesn't model pregnancy. In settings and in the explanation of the daily guideline, the app says that people who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider, as the U.S. Food and Drug Administration (FDA) recommends.

## Tests a new required key affects

Type-checking fails until `profile` is added to each test fixture that builds a full `Settings` object:

- `src/domain/settings.ts` (`DEFAULT_SETTINGS`) and `src/domain/settings.test.ts`
- `src/domain/dashboard.test.ts` and `src/domain/warnings.test.ts`
- `src/components/DashboardSummary.test.native.tsx`
- `src/__tests__/index-screen.test.native.tsx` and `src/__tests__/settings-screen.test.native.tsx`
- `src/data/settings.test.node.ts`. A mapped type there needs a test case for every instant key.

Possibly affected (the fixtures aren't typed, so it depends on where they're passed):

- `src/__tests__/add-drink.test.native.tsx`
- `src/__tests__/edit-drink.test.native.tsx`
- `src/components/DrinkForm.test.native.tsx`

Tests whose expectations change:

- `settings.test.ts` checks that `profile` is not a valid setting.
- `settings.test.ts` also uses `profile` as its example of an ignored key.
- `about-screen.test.native.tsx` checks that the page never mentions a profile.
