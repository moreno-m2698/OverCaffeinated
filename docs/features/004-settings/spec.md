# 004 Settings: spec

**Status:** Approved by the user (2026-11-29). Sensitivity profile moved to 007 at the user's request (D9, 2026-11-29) · **Branch:** `feature/004-settings` · **Research:** [research.md](research.md) · **Builds on:** [002 caffeine model](../002-caffeine-model/spec.md), [003 drink logging](../003-drink-logging/spec.md)

## Summary

This feature adds the settings that the caffeine model and later features use:

- bedtime
- sleep duration
- sleep threshold
- daily guideline
- volume unit

Settings are stored on the device and take effect right away.

The sensitivity profile isn't part of this feature. It moves to its own feature, [007 caffeine sensitivity](../007-caffeine-sensitivity/spec.md) (D9). Until then, every estimate uses the `average` profile (`DEFAULT_PROFILE`, [002 M6](../002-caffeine-model/spec.md#caffeine-in-the-body)).

It also adds an "About the estimates" screen. That screen explains in plain language how the numbers are worked out and where they come from, as Principle III requires.

## Settings

| Key | Type | Default | Allowed values | Used by |
|---|---|---|---|---|
| `bedtime` | `ClockTime \| null` | `null` (not set) | any time of day on a 5-minute step (:00, :05, … :55) ([002 T4](../002-caffeine-model/spec.md#time)) | 005, 006 |
| `sleepMinutes` | number | 480 (8 hours) | 0–1,440 minutes (0 to 24 hours), in steps of 5 (`SLEEP_MINUTES`, [002 T4](../002-caffeine-model/spec.md#time)) | the sleep window and the inferred wake time ([002 T4, T8](../002-caffeine-model/spec.md#time), [D8](../002-caffeine-model/spec.md#decisions)) |
| `sleepThresholdMg` | number | 30 (`DEFAULT_SLEEP_THRESHOLD_MG`, [002 Z2](../002-caffeine-model/spec.md#thresholds-and-zones)) | 5–150, in steps of 5 | 005, 006 |
| `dailyLimitMg` | number | 400 (`DEFAULT_DAILY_LIMIT_MG`, [002 Z3](../002-caffeine-model/spec.md#thresholds-and-zones)) | 50–1,000, in steps of 25 | 005, 006 |
| `volumeUnit` | `VolumeUnit \| null` | `null` (match the device) | `ml`, `floz`, or `null` | the caffeine-amount input ([003 behavior 19](../003-drink-logging/spec.md#caffeine-amount-input-shared-by-custom-drinks-editing-and-my-drinks)) |

Defaults come from the domain constants in 002, never from numbers copied into this feature (Principle IV).

## Behavior

### Settings screen (`/settings`)

1. **Sleep.**
   - **Bedtime picker.** A clock-time field (contract `ClockTimeField`) that accepts only 5-minute steps (G7).
   - **Sleep-duration picker.** An hours choice (0–24) and a minutes choice (0, 5, … 55). When hours is 24, the only minutes choice is 0.
   - **Preview.** As the user changes either picker, the screen shows the wake time from [002 T8](../002-caffeine-model/spec.md#time), as it would be on a day with no daylight saving change. For example:
     - "You'd wake up at 7:00 AM the next day."
     - "You'd wake up at 11:30 PM the same day."
     - With a 0-minute or 24-hour duration, the wake time equals the bedtime, on the same day or the next.
   - **Daylight saving note.** A short note under the preview says that on the nights the clocks change, the wake time on the clock is an hour earlier or later ([002 D10](../002-caffeine-model/spec.md#decisions)).
   - **Confirm.** A "Confirm sleep schedule" button saves the bedtime and the duration together. Until the user confirms:
     - the previously confirmed values stay in effect
     - the screen marks the pickers as having unconfirmed changes
     - a "Cancel" action puts the pickers back to the confirmed values
     - leaving the screen discards the unconfirmed changes
   - **Not set.** Bedtime starts as "Not set". The duration picker and preview are still shown, using the stored duration.
   - **Clear bedtime.** A "Clear bedtime" action sets the bedtime back to "Not set" right away. It needs no preview, because there's no wake time to show. The stored duration is kept.
   - The Sleep section describes only what the app does at that point (D6). Later features add their own wording when they ship.
2. **Limits.**
   - The sleep threshold and the daily guideline each get:
     - a stepper with its unit
     - a "Reset to default" action
     - one sentence on where the default comes from, linked to "About the estimates"
   - The sleep threshold is described as "estimated caffeine still in your body at bedtime".
   - The daily guideline is described as "total caffeine consumed in a day".
   - Under the daily guideline, a note says that people who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider about caffeine ([002 D9](../002-caffeine-model/spec.md#decisions)).
3. **Units.** "Match my device", "Milliliters (mL)", or "Fluid ounces (fl oz)".
4. **Saving.**
   - Every change outside the Sleep section is saved right away. The Sleep section saves only when the user confirms (behavior 1).
   - Once a change is saved, every screen that uses the setting uses the new value without a reload (G5).
   - A save that fails is handled by G6.
5. **Links.** A link to "About the estimates" at the bottom of the screen.

### Today screen

6. A "Settings" button joins the existing "Add drink" and "My drinks" buttons. Today has no header bar.
7. A link to "About the estimates" appears at the bottom of the Today screen.

The "Set your bedtime" card on Today moves to feature 005. That's the first feature that shows something based on the bedtime (D6).

### About the estimates (`/about`)

8. A plain-language page, linked from Settings and from Today. It covers:
   - These are estimates, not medical advice.
   - How the model works: absorption, with the time to peak worked out from the 002 constants (about 45 minutes), then clearing by half every half-life.
   - What the model leaves out: food, medications, health conditions, differences between drinks, and very large doses.
   - That every estimate assumes an average half-life of about 5 hours (`PROFILES.average`), and where that figure comes from.
   - That real half-lives vary from person to person: smoking tends to speed clearance, and some medications (including oral contraceptives) and pregnancy slow it.
   - How the 30 mg sleep default was derived from the 2023 meta-analysis's 8.8-hour coffee cutoff, and why it's an estimate ([002 D5](../002-caffeine-model/spec.md#decisions)).
   - The daily guideline's source.
   - That the effect zones are an approximation ([002 D6](../002-caffeine-model/spec.md#decisions)).
   - That the setting ranges in D3 and the 8-hour sleep default in D5 are design choices, not health recommendations.
   - A list of sources, with links and access dates.
9. Every number on the page comes from the 002 constants or from the built-in sources, so the page can't drift from the code (Principle IV).

## Rules

- **G1. Migration 3** adds a `settings` table with these columns:
  - `key TEXT PRIMARY KEY NOT NULL`
  - `value TEXT NOT NULL`, holding JavaScript Object Notation (JSON)
  - `updated_at INTEGER NOT NULL`

  A missing key means the default applies. The migration follows [003 S5](../003-drink-logging/spec.md#storage). Tests run from an empty database and from versions 1 and 2.
- **G2. Validation.**
  - The repository checks every value against the table above.
  - A stored value that's invalid, for example after a manual edit or a bug, is ignored in favor of the default. It's logged to the developer console and never deleted.
  - A stored bedtime that's off the 5-minute step counts as invalid, so it falls back to "Not set".
  - Writing an invalid value throws, and nothing is stored.
- **G3. Resetting writes the default.** "Reset to default" stores the default value, with a new `updated_at`.
- **G4. Units.** `useVolumeUnit()` (003b B3) returns the stored `volumeUnit`. When it's `null`, it returns `volumeUnitFor(deviceLocale())`, as it does now.
- **G5. Loading and updating.**
  - The storage provider reads the settings while it opens the database, before it reports ready ([003a](../003-drink-logging/a-drink-storage/spec.md#behavior)). Screens never see the defaults flash in before the stored values.
  - A failed read shows the storage error screen, like a failed open ([003a A2](../003-drink-logging/a-drink-storage/spec.md#rules-specific-to-this-subfeature)).
  - The provider holds the current `Settings` and updates them only after a write succeeds.
  - Settings writes don't change `dataVersion`, because no drink or preset changed. This overrides [003a A4](../003-drink-logging/a-drink-storage/spec.md#rules-specific-to-this-subfeature) for writes to the five settings above (bedtime, sleep duration, sleep threshold, daily guideline, and volume unit). Writes to drinks, presets, and hidden presets still bump the data version. (Approved by the user with the plan, 2026-11-29.)
- **G6. Failed saves.**
  - If an instant-save change fails, the control returns to the stored value. A message, "Couldn't save this setting. Try again.", appears next to it and is announced to screen readers.
  - If confirming the sleep schedule fails, the pickers keep the unconfirmed values and the screen shows the same kind of message.
- **G7. 5-minute steps for bedtime.**
  - The bedtime field offers only 5-minute steps where the platform's control supports that.
  - Where it doesn't, for example a browser time input that ignores `step` or typed minutes, the value is rounded to the nearest 5-minute step before it reaches the screen. 23:58 becomes 00:00.
  - The field always shows the rounded value, so what's displayed is what's saved (D7).

## Contracts

```ts
// src/domain/settings.ts
export interface Settings {
  bedtime: ClockTime | null;
  sleepMinutes: number;                          // SLEEP_MINUTES limits (002)
  sleepThresholdMg: number;
  dailyLimitMg: number;
  volumeUnit: VolumeUnit | null;
}
export type InstantSettingKey = Exclude<keyof Settings, 'bedtime' | 'sleepMinutes'>;
export const DEFAULT_SETTINGS: Settings;          // built from the 002 constants
export const SETTING_LIMITS: {
  sleepMinutes: typeof SLEEP_MINUTES;             // from 002: 0–1,440, step 5
  sleepThresholdMg: { min: 5; max: 150; step: 5 };
  dailyLimitMg: { min: 50; max: 1000; step: 25 };
};
export function isValidSetting<K extends keyof Settings>(key: K, value: unknown): value is Settings[K];
export function settingsFromStored(stored: Partial<Record<keyof Settings, unknown>>): Settings; // G2: fills defaults, drops invalid values
export function roundToStep(time: ClockTime): ClockTime;  // G7, nearest 5 minutes, wrapping 23:58 to 00:00

// src/data/settings.ts
export interface SettingsRepository {
  get(): Promise<Settings>;                                                    // G2
  set<K extends InstantSettingKey>(key: K, value: Settings[K]): Promise<void>; // throws on an invalid value
  confirmSleep(bedtime: ClockTime, sleepMinutes: number): Promise<void>;       // both in one transaction; throws on invalid values
  clearBedtime(): Promise<void>;
}

// src/data/StorageProvider.tsx: added to the existing contract (G5)
export function useSettings(): {
  settings: Settings;                       // the stored values, loaded before ready
  set: SettingsRepository['set'];
  confirmSleep: SettingsRepository['confirmSleep'];
  clearBedtime: SettingsRepository['clearBedtime'];
};

// src/platform/ClockTimeField.tsx and ClockTimeField.web.tsx: a new field, separate from TimeField (D8)
export interface ClockTimeFieldProps {
  label: string;
  value: ClockTime | null;                  // null shows "Not set"
  onChange(value: ClockTime): void;         // always on a 5-minute step (G7)
}
```

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Full behavior. The bedtime field uses the browser's time input, with G7 rounding. The duration uses two selects. |
| iPhone, Expo Go or native | The same screens with native pickers. Not tested until the iPhone phase. |
| Android | The same as iPhone. Not built yet. |

No setting depends on a platform feature, so none needs to be hidden.

On the web, react-native-web ignores `accessibilityState`, so the radio groups, the steppers, and the pickers set their `aria-*` attributes explicitly, as 003 does.

## Acceptance criteria

1. **G1:** migration 3 is tested from an empty database and from versions 1 and 2, and existing drinks, presets, and hidden presets survive.
2. **G2:**
   - `settingsFromStored` fills missing keys with defaults, replaces invalid values with defaults, and accepts every valid value of every key.
   - A stored bedtime off the 5-minute step falls back to "Not set".
   - `set` and `confirmSleep` reject out-of-range or off-step values and store nothing. That includes a bedtime minute that isn't a multiple of 5, and a duration that isn't a multiple of 5 or is outside 0–1,440.
3. **G3:** "Reset to default" stores the default value.
4. **G4:** with `volumeUnit` set to fl oz, the amount input on Add drink and My drinks uses fl oz. With "Match my device", it uses the device default again.
5. **G5:**
   - The first render after the provider is ready has the stored settings, not the defaults.
   - A failed read shows the storage error screen.
   - A saved change reaches `useSettings()` without a reload.
   - Until the user confirms, `useSettings()` keeps the previously confirmed bedtime and duration.
6. **G6:** a failed write puts the control back to the stored value and shows the message. A failed confirm keeps the pickers' values.
7. **G7:** `roundToStep` rounds to the nearest 5 minutes and wraps at midnight. The web field shows the rounded value after a typed off-step time.
8. **Preview:**
   - 23:00 with 8 hours reads "7:00 AM the next day".
   - 15:00 with 8 hours 30 minutes reads "11:30 PM the same day".
   - 0 minutes and 24 hours both show the bedtime itself, on the same day and the next day.
   - With hours at 24, the only minutes choice is 0.
9. **Browser check of the Sleep section:**
   - Before confirming, a reload shows that nothing was saved.
   - After confirming, a reload keeps both values.
   - Changing the duration and pressing Cancel brings back the confirmed values.
   - "Clear bedtime" sets bedtime to "Not set" and keeps the duration.
10. **Browser check of instant saves:** each stepper and the unit choice survive a reload.
11. Every number on `/about` matches the 002 constants, including the time to peak worked out from them. A test renders the page and checks for them.
12. **Accessibility:**
    - The unit choice works as a labeled radio group.
    - Steppers announce their value and unit.
    - Everything works with the keyboard alone on the web.
    - Both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.

## Decisions

- **D1. Bedtime starts unset.** Anything the app later says about sleep should rest on the user's real bedtime, not a guess. Until the user sets it, features that need it ask for it (005 shows the "Set your bedtime" card).
- **D2. Key-value settings with natural keys.**
  - Each setting is one row keyed by its name, with `updated_at` for future last-write-wins sync.
  - Random identifiers and soft deletes, which Principle II asks for, fit records like drinks and hidden presets ([003 D17](../003-drink-logging/spec.md#decisions)). They don't fit single settings.
  - A setting is never deleted, only reset (G3), so there's nothing to soft-delete.
  - This is a deliberate exception to Principle II's sync-ready rule, recorded here as the constitution's compliance section requires.
- **D3. Bounded adjustments.**
  - The sleep threshold goes from 5 to 150 mg, and the daily guideline from 50 to 1,000 mg.
  - The ranges cover sensitive and tolerant users, and prevent values that would make a limit meaningless, such as 0 or 10,000.
  - The bounds are design choices, not cited health limits, and the About page says so.
- **D4. Instant save, except for sleep.**
  - Most changes apply immediately with no Save button, as on iOS and Android settings screens.
  - The Sleep section is the exception. The user asked to see the resulting wake time and confirm it before it takes effect.
  - Saving bedtime and duration together also means a half-edited schedule never reaches anything that uses the sleep window.
- **D5. Sleep duration instead of wake time, defaulting to 8 hours.**
  - The user chose this during the 002 spec review (2026-11-27). See [002 D8](../002-caffeine-model/spec.md#decisions).
  - The 8-hour default is the user's own example. It's a design choice, not a cited health recommendation, and the About page doesn't present it as one.
  - The 0-to-24-hour range in 5-minute steps is also the user's choice.
- **D6. Wording describes only what exists.**
  - Features 004, 005, and 006 merge to `main` one at a time, so Settings could otherwise describe features that don't exist yet (Principle III).
  - The Sleep section's action is "Clear bedtime".
  - The "Set your bedtime" card moves to 005, the first feature that uses the bedtime.
  - Later features add their own wording when they ship.
- **D7. Round to the step instead of rejecting.**
  - The user's rule is that only 5-minute bedtimes are valid.
  - Browser time inputs don't all restrict their choices to `step`. Safari lets the user type any minute.
  - Rounding at the field means an invalid bedtime can never be entered, and the field shows exactly what will be saved.
  - The repository still rejects off-step values as a second check (G2).
- **D8. A separate clock-time field.**
  - 003c's `TimeField` picks a moment (date and time, with a minimum and a maximum).
  - A bedtime is a time of day with no date.
  - A separate `ClockTimeField` keeps both contracts simple, instead of one component with two modes.
- **D9. The sensitivity profile moves to its own feature.**
  - During planning (2026-11-29), the user asked for time to think about how a profile change should affect estimates. Changing it recalculates every estimate, including past ones, because drinks store only their amount and time.
  - The setting, its wording, and that question move to [007 caffeine sensitivity](../007-caffeine-sensitivity/spec.md).
  - Until then, every estimate uses `DEFAULT_PROFILE` (`average`, 5 hours), and the About page says so (Principle III).
  - Settings are key-value rows (D2), so 007 adds the `profile` key without a migration.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Settings stay on the device. |
| II. Data survives | Migration 3 is tested. Invalid values fall back to defaults without deleting anything (G2). D2 records the one exception. |
| III. Evidence-based and honest | Defaults are cited. The About page explains the model, its simplifications (including the one assumed half-life), and its sources, and says these are estimates, not medical advice. D3 and D5 are labeled design choices. D6 keeps the wording from getting ahead of the app. |
| IV. One source of truth | Defaults, limits, and the About page's numbers come from the 002 constants. |
| V. Degrades gracefully | See the platform table above. |
| VI. Rules, code, tests | Rules G1–G7, each with an acceptance criterion. |
| VII. Simple, standard, free | One key-value table, standard form controls, and no new packages. |
| VIII. Ready for the public | Labeled radio groups, accessible steppers, keyboard access, explicit web `aria-*` attributes, and both themes. |
