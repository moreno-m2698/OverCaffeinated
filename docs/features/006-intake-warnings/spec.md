# 006 Intake warnings: spec

**Status:** Draft, awaiting user review · **Branch:** `feature/006-intake-warnings` · **Builds on:** [002](../002-caffeine-model/spec.md), [003c](../003-drink-logging/c-log-drink/spec.md), [004](../004-settings/spec.md), [005](../005-dashboard/spec.md)

## Summary

While the user is adding or editing a drink, the app warns them if that drink would push the estimated caffeine during their sleep above their sleep threshold, or push the day's total past their daily guideline. The warnings are reminders only. They never block, delay, or add a step to logging.

From the user's request (2026-11-27):

> This action should only be a warning and should not block the user from entering a drink if they decide to do so, and should act as a reminder that drinking more caffeine could affect the quality of their sleep.

The daily guideline warning was added during clarification.

## Behavior

1. On the add screen ([003c](../003-drink-logging/c-log-drink/spec.md#add-drink-add)) and the edit screen ([003c](../003-drink-logging/c-log-drink/spec.md#edit-and-delete)), warnings appear inline, above the "Log drink" or "Save" button, as soon as a valid amount and time are chosen. They update as the user changes the amount, the time, or the preset.
2. **Sleep warning.** When the drink would make the estimated caffeine during the user's sleep exceed their sleep threshold (rule W1), the screen shows:

   > **May affect your sleep.** With this drink, you'd have about 48 mg in your system at bedtime (11:00 PM), above your 30 mg sleep threshold. Caffeine near bedtime can reduce sleep time and quality. This is an estimate.

   During the sleep window, "at bedtime (11:00 PM)" becomes "before you wake (7:00 AM)", using the wake time inferred from the user's sleep duration. The text links to "About the estimates".
3. **Daily warning.** When the drink would bring that day's total past the daily guideline (rule W2), the screen shows:

   > **Above your daily guideline.** This drink would bring today's total to 455 mg, above your 400 mg daily guideline.

4. Both warnings can appear at once.
5. **Never blocking.** The log or save button stays enabled and works with one tap, exactly as it does without a warning. There's no confirmation dialog, no countdown, and no "Are you sure?". The warning doesn't stop the drink from being saved or alter its values.
6. After logging, the app returns to Today as usual, where the [005 dashboard](../005-dashboard/spec.md) already shows the bedtime estimate and daily total.
7. **Screen readers.** When a warning appears or its text changes, it's announced politely once, not on every keystroke (debounced by about 1 second). The warning is grouped with its text so it reads as one message.
8. **Visuals.** Each warning has an icon, a heading in words, and the theme's warning color. The meaning never depends on color alone, and both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.

## Rules

- **W1. Sleep check.**
  - Skipped when no bedtime is set.
  - Otherwise, let `now` be the current time and `W` be `sleepWindowFor(now, bedtime, sleepMinutes)` ([002 T5](../002-caffeine-model/spec.md#time)). The doses are the drinks from the [005 C2](../005-dashboard/spec.md#rules) lookback plus the candidate drink. When editing, the drink's saved version is replaced by its edited version.
  - The check window is `[max(W.start, now), W.end)`.
  - Warn when `peakIn(doses, checkWindow, params).mg > sleepThresholdMg`.
  - The warning shows that peak value, and labels it "at bedtime" when `now < W.start`. Otherwise it labels it "before you wake".
- **W2. Daily check.** Let `D` be `dayContaining(candidate.takenAt)` ([002 T3](../002-caffeine-model/spec.md#time)). Warn when the total `caffeineMg` of the non-deleted drinks in `D`, plus the candidate (with the edited drink replacing its saved version), is strictly greater than `dailyLimitMg`.
- **W3. Warn even when already over.** The warnings fire whenever the condition holds after the drink, even if it already held before. Every extra drink gets the reminder. The wording says what the total would be with the drink, so it stays accurate either way.
- **W4. Warnings are never stored.** They're calculated on the fly. The drink is saved exactly as entered.

## Contracts

```ts
// src/domain/warnings.ts
export type IntakeWarning =
  | { kind: 'sleep'; peakMg: number; at: EpochMs; label: 'bedtime' | 'before-wake'; labelTime: EpochMs; thresholdMg: number }
  | { kind: 'daily'; totalMg: number; limitMg: number; day: TimeRange };
export interface WarningInput {
  now: EpochMs;
  settings: Settings;
  drinks: readonly DrinkEntry[];              // C2 lookback, including the candidate's day
  candidate: { caffeineMg: number; takenAt: EpochMs };
  replacingId?: string;                       // when editing
}
export function warningsFor(input: WarningInput): IntakeWarning[]; // sleep first, then daily

// src/components/IntakeWarnings.tsx: renders IntakeWarning[] with the wording above,
// the screen-reader announcement, and the About link. No caffeine math inside.
```

`labelTime` is `W.start` for `bedtime` and `W.end` for `before-wake`.

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Inline warnings. The announcement uses an ARIA (Accessible Rich Internet Applications) live region. |
| iPhone, Expo Go or native | Inline warnings. The announcement uses React Native's accessibility announcement. Not tested until the iPhone phase. |
| Android | Same as iPhone. Not built yet. |

There are no notifications in this feature, so nothing depends on platform permissions.

## Acceptance criteria

1. **W1:** average profile, bedtime 23:00, 8 hours of sleep, no other drinks, and a 30 mg threshold. A 95 mg brewed coffee at 14:00 (9 hours before bedtime) gives about 28 mg at bedtime, and no warning. The same coffee at 15:00 gives about 32 mg and a sleep warning.
2. **W1:** a drink logged at 22:45 still rising at bedtime: the warning uses the peak after 23:00, not the value at 23:00.
3. **W1:** at 01:00 (inside the window), a 63 mg espresso (peak about 57 mg) warns with the "before you wake (7:00 AM)" wording.
4. **W1:** no sleep warning when bedtime is not set. With a 0-minute sleep duration, the check uses the amount at bedtime ([002 Z1](../002-caffeine-model/spec.md#thresholds-and-zones)).
5. **W2:** with 360 mg logged today and a 400 mg guideline, a 47 mg tea warns ("407 mg"), and a 25 mg green tea doesn't (385 mg). A drink backdated to yesterday is checked against yesterday's total.
6. **W3:** with today already at 450 mg, a 15 mg decaf still warns.
7. **Editing:** changing a logged 200 mg drink to 100 mg uses 100 mg, not 300 mg, in both checks.
8. **Behavior 5:** a component test shows that with both warnings visible, one press of "Log drink" saves the drink unchanged, with no dialog. The button is never disabled because of a warning.
9. **Behavior 7:** the announcement fires once after typing stops, not once per keystroke.
10. In the browser: changing the sleep threshold or profile in Settings changes whether the warning appears, without a reload.

## Decisions

- **D1. Inline warnings instead of a dialog.** The user asked that warnings never block logging. A confirmation dialog, even one with a "Log anyway" button, adds a step and interrupts. An inline warning shows the reminder at the moment of choosing, while logging stays one tap.
- **D2. Check the whole sleep window, not just the moment of bedtime.** A drink close to bedtime is still being absorbed at bedtime. Its peak comes later, during sleep. Checking the peak over the window catches that. For drinks taken earlier in the day, the result equals the bedtime value.
- **D3. Remind on every drink while over (W3).** The user described the warning as a reminder. Going silent once the user is over the threshold would undercut that. The wording is factual and doesn't scold.
- **D4. No push notifications.** The user asked for a warning when they want to log a drink. Proactive notifications, such as "your caffeine cutoff is in 1 hour", would be a separate feature with its own platform behavior.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Calculated on the device. Nothing is sent or stored (W4). |
| II. Data survives | Warnings never change or block saved data (W4, behavior 5). |
| III. Evidence-based and honest | The wording says "estimate" and "may", shows the numbers it compares, and links to the sources. Thresholds come from the cited 002 defaults or the user's own settings. |
| IV. One source of truth | `warningsFor` uses the 002 model, the 005 lookback, and the 004 settings. The component only renders. |
| V. Degrades gracefully | The platform table above. |
| VI. Rules, code, tests | Rules W1–W4, each with a test. |
| VII. Simple, standard, free | Pure functions and one component. |
| VIII. Ready for the public | Accessible announcements, icon and words as well as color, contrast checks. |
