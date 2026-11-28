# 004 Settings: spec

**Status:** Draft, awaiting user review · **Branch:** `feature/004-settings` · **Builds on:** [002 caffeine model](../002-caffeine-model/spec.md), [003 drink logging](../003-drink-logging/overview.md)

## Summary

The settings the caffeine model and the warnings depend on: bedtime, sleep duration, sensitivity profile, sleep threshold, daily guideline, and volume unit. The settings are stored on the device and take effect right away. This feature also adds an "About the estimates" screen that explains in plain language how the numbers are worked out and where they come from, as Principle III requires.

## Settings

| Key | Type | Default | Allowed values | Used by |
|---|---|---|---|---|
| `bedtime` | `ClockTime \| null` | `null` (not set) | any time of day | 005 chart, 006 sleep warning |
| `sleepMinutes` | number | 480 (8 hours) | 0–1,440 minutes (0 to 24 hours), in steps of 5 ([002 T4](../002-caffeine-model/spec.md#time)) | the sleep window and inferred wake time ([002 T4](../002-caffeine-model/spec.md#time), [D8](../002-caffeine-model/spec.md#decisions)) |
| `profile` | `ProfileId` | `average` | `faster`, `average`, `slower` ([002 M6](../002-caffeine-model/spec.md#caffeine-in-the-body)) | every estimate |
| `sleepThresholdMg` | number | 30 ([002 Z2](../002-caffeine-model/spec.md#thresholds-and-zones)) | 5–150, in steps of 5 | 005, 006 |
| `dailyLimitMg` | number | 400 ([002 Z3](../002-caffeine-model/spec.md#thresholds-and-zones)) | 50–1,000, in steps of 25 | 005, 006 |
| `volumeUnit` | `'ml' \| 'floz' \| null` | `null` (follow the device) | `ml`, `floz`, or `null` | the amount input ([003b](../003-drink-logging/b-preset-catalog/spec.md)) |

Defaults come from the domain constants in 002, never from numbers copied into this feature (Principle IV).

## Behavior

### Settings screen (`/settings`)

1. **Sleep.**
   - A bedtime picker, using the [003c `TimeField`](../003-drink-logging/c-log-drink/spec.md#contracts) adapter's clock-time mode.
   - A sleep-duration picker in hours and minutes, which only offers 5-minute steps from 0 minutes to 24 hours.
   - The inferred wake time appears under the pickers, for example "You'll wake around 7:00 AM". It's worked out with the 002 sleep-window function, so it matches the chart and the warnings.
   - Bedtime starts as "Not set" and can be cleared again. While it's not set, the screen says the sleep warning is off.
2. **How fast you clear caffeine.**
   - Three choices, with plain descriptions:
     - Faster: about a 3.5-hour half-life
     - Average: about 5 hours
     - Slower: about 8 hours
   - One sentence explains that smoking tends to speed clearance and that some medications (including oral contraceptives) and pregnancy slow it, with a link to "About the estimates".
   - A note says that people who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider about caffeine ([002 D9](../002-caffeine-model/spec.md#decisions)).
3. **Warnings.**
   - The sleep threshold and the daily guideline, each with a stepper, its unit, a "Reset to default" action, and one sentence on where the default comes from, linked to "About the estimates".
   - The sleep threshold is described as "estimated caffeine still in your body at bedtime".
   - The daily guideline is described as "total caffeine consumed in a day".
4. **Units.** "Match my device", "Milliliters (mL)", or "Fluid ounces (fl oz)".
5. Every change is saved right away. There's no Save button. The Today screen, chart, and warnings use the new value without a reload.

### Today screen

6. A Settings link in the header.
7. While `bedtime` is not set, a short card says "Set your bedtime to get sleep warnings" and links to the Sleep section. It goes away once bedtime is set.

### About the estimates (`/about`)

8. A plain-language page, linked from Settings and the Today screen footer, that covers:
   - These are estimates, not medical advice.
   - How the model works: absorption over about 45 minutes, then clearing by half every half-life. What it leaves out: food, medications, health conditions, differences between drinks, and very large doses.
   - Where each profile's half-life comes from.
   - How the 30 mg sleep default was derived, from the 2023 meta-analysis's 8.8-hour coffee cutoff, and why it's an estimate ([002 D5](../002-caffeine-model/spec.md#decisions)).
   - The daily guideline source.
   - That the effect zones are an approximation ([002 D6](../002-caffeine-model/spec.md#decisions)).
   - A list of sources, with links and access dates.
9. Every number on the page comes from the 002 constants or the built-in sources, so the page can't drift from the code (Principle IV).

## Rules

- **G1. Migration 3** adds a `settings` table: `key TEXT PRIMARY KEY`, `value TEXT NOT NULL` (JavaScript Object Notation (JSON)), and `updated_at INTEGER NOT NULL`. A missing key means the default applies. It follows [003a S5](../003-drink-logging/a-drink-storage/spec.md#rules), with tests from empty and from versions 1 and 2.
- **G2. Validation.** The repository checks every value against the table above. A stored value that's invalid, for example after a manual edit or a bug, is ignored in favor of the default and logged to the developer console. It's never deleted.
- **G3. Resetting writes the default.** "Reset to default" stores the default value, with a new `updated_at`.
- **G4.** `useVolumeUnit()` (003b) now returns the stored `volumeUnit`, or the device default when it's `null`.

## Contracts

```ts
// src/domain/settings.ts
export interface Settings {
  bedtime: ClockTime | null;
  sleepMinutes: number;                          // 002 SLEEP_MINUTES limits
  profile: ProfileId;
  sleepThresholdMg: number;
  dailyLimitMg: number;
  volumeUnit: VolumeUnit | null;
}
export const DEFAULT_SETTINGS: Settings;          // built from the 002 constants
export const SETTING_LIMITS: {
  sleepMinutes: typeof SLEEP_MINUTES;             // from 002: 0–1,440, step 5
  sleepThresholdMg: { min: 5; max: 150; step: 5 };
  dailyLimitMg: { min: 50; max: 1000; step: 25 };
};
export function validateSettings(input: unknown): Settings; // fills defaults, drops invalid values (G2)

// src/data/settings.ts
export interface SettingsRepository {
  get(): Promise<Settings>;
  set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>; // throws on an invalid value
}
export function useSettings(): { settings: Settings; set: SettingsRepository['set'] };

// src/platform/TimeField: add a clock-time mode
export interface ClockTimeFieldProps { label: string; value: ClockTime | null; onChange(value: ClockTime | null): void; allowClear?: boolean }
```

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Full behavior. Time pickers use the browser's time input. |
| iPhone, Expo Go or native | Same screens with native pickers. Not tested until the iPhone phase. |
| Android | Same as iPhone. Not built yet. |

No setting depends on a platform feature, so none needs to be hidden.

## Acceptance criteria

1. **G1:** migration 3 is tested from an empty database and from versions 1 and 2, and existing drinks and presets survive.
2. **G2:** `validateSettings` fills missing keys with defaults, replaces out-of-range values with defaults, and accepts every valid combination. A sleep duration that isn't a whole multiple of 5, or is outside 0–1,440 minutes, is rejected on `set`.
3. **G3:** "Reset to default" stores the default value.
4. Changing the profile, threshold, or limit updates every screen that uses it without a reload (tested once 005 and 006 exist; for this feature, tested through the hook).
5. In the browser: set a bedtime, reload, and it's still set. Clear it, and the Today card appears.
6. Switching units to fl oz changes the amount input's volume unit. Switching back to "Match my device" restores the device default.
7. Every number on `/about` matches the 002 constants (a test renders the page and checks for them).
8. Accessibility: the profile choices work as a labeled radio group, steppers announce their value and unit, everything works with the keyboard alone on the web, and both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.

## Decisions

- **D1. Bedtime starts unset.** The sleep warning should rest on the user's real bedtime, not a guess. Until it's set, the app says the warning is off and prompts the user to set it (behavior 7).
- **D2. Key-value settings with natural keys.** Each setting is one row keyed by its name, with `updated_at` for future last-write-wins sync. Random identifiers and soft deletes, which the constitution asks for, fit records like drinks but not single settings. A setting is never deleted, only reset (G3), so there's nothing to soft-delete. This is a deliberate, recorded exception to Principle II's sync-ready rule.
- **D3. Bounded adjustments.** The sleep threshold goes from 5 to 150 mg, and the daily guideline from 50 to 1,000 mg. The ranges cover sensitive and tolerant users while preventing values that would make a warning meaningless, such as 0 or 10,000. The bounds are design choices, not cited health limits, and the About page says so.
- **D4. Instant save.** Changes apply immediately, with no Save button, matching platform settings screens on iOS and Android.
- **D5. Sleep duration instead of wake time, defaulting to 8 hours.** The user chose this during the 002 spec review (2026-11-27). See [002 D8](../002-caffeine-model/spec.md#decisions). The 8-hour default is the user's own example. It's a design choice, not a cited health recommendation, and the About page doesn't present it as one. The 0-to-24-hour range in 5-minute steps is also the user's choice.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Settings stay on the device. The profile wording avoids asking about health conditions. |
| II. Data survives | Migration 3 is tested. Invalid values fall back to defaults without deleting anything (G2). D2 records the one exception. |
| III. Evidence-based and honest | Defaults are cited. The About page explains the model, its simplifications, and its sources, and says these are estimates, not medical advice. D3 is labeled a design choice. |
| IV. One source of truth | Defaults and the About page's numbers come from the 002 constants. |
| V. Degrades gracefully | The platform table above. |
| VI. Rules, code, tests | Rules G1–G4, each with a test. |
| VII. Simple, standard, free | One key-value table and standard form controls. |
| VIII. Ready for the public | Labeled radio group, accessible steppers, keyboard access, and both themes. |
