# 006 Intake warnings: spec

**Status:** Approved by the user (2026-11-30) · **Branch:** `feature/006-intake-warnings` · **Builds on:** [002](../002-caffeine-model/spec.md), [003c](../003-drink-logging/c-logging-screens/spec.md), [004](../004-settings/spec.md), [005](../005-dashboard/spec.md) · **Research:** [research.md](research.md)

## Summary

When the user adds, edits, or logs a drink again, the app warns them if that drink would push the estimated caffeine during their sleep above their sleep threshold, or push the day's total past their daily guideline. The warnings are reminders only. They never block, delay, or add a step to logging.

From the user's request (2026-11-27):

> This action should only be a warning and should not block the user from entering a drink if they decide to do so, and should act as a reminder that drinking more caffeine could affect the quality of their sleep.

The daily guideline warning was added during clarification. The revision on 2026-11-30 added warnings for "Log again" and, after research the user asked for, changed both this feature and the 005 Today line to check the peak during sleep (D2).

## Behavior

### Add and edit screens

1. On the add screen and the edit screen ([003c behaviors 6–8](../003-drink-logging/c-logging-screens/spec.md#behavior)), warnings appear inline, above the "Log drink" or "Save" button (or above the large-amount check when it shows), as soon as a valid amount and time are chosen. They update as the user changes the amount, the time, or the preset. While the amount or time is invalid, no warning shows.
2. **Sleep warning.** When the drink would make the estimated caffeine during the user's sleep exceed their sleep threshold (rule W1), the screen shows:

   > **May affect your sleep.** With this drink, you'd have up to 48 mg in your system while you sleep (11:00 PM–7:00 AM), above your 30 mg sleep threshold. Caffeine during sleep can shorten it and make it lighter. This is an estimate.

   During the sleep window, "while you sleep (11:00 PM–7:00 AM)" becomes "until you wake (7:00 AM)". With a 0-minute sleep duration (an empty window), it becomes "at bedtime (11:00 PM)". The text links to "About the estimates". Amounts follow [005 C5](../005-dashboard/spec.md#rules): whole mg, and "just above" when the rounded amount equals the threshold.
3. **Daily warning.** When the drink would bring that day's total past the daily guideline (rule W2), the screen shows:

   > **Above your daily guideline.** This drink would bring today's total to 455 mg, above your 400 mg daily guideline.

   For a drink on another day, "today's" becomes "yesterday's" or "that day's".
4. Both warnings can appear at once, sleep first.
5. **Never blocking.** The log or save button stays enabled and works with one tap, exactly as it does without a warning. There's no confirmation dialog, no countdown, and no "Are you sure?". The warning doesn't stop the drink from being saved or alter its values.
6. After logging, the app returns to Today as usual, where the 005 dashboard shows the same sleep and daily values the warning gave.

### Log again

7. "Log again" on Today ([003c behavior 3](../003-drink-logging/c-logging-screens/spec.md#behavior)) still logs the copy right away with one tap. When the copy crosses a limit (W1 or W2, checked with the copy at the current time), the Undo message adds a short warning under "Logged Brewed coffee again", for example:

   > May affect your sleep: up to 48 mg while you sleep, above your 30 mg threshold. Today's total is now 455 mg, above your 400 mg guideline.

   A message with a warning stays visible for 10 seconds instead of 6, so there's time to read it. Undo works as before and removes only the copy.

### Today's bedtime line (changes 005)

8. The 005 bedtime line now uses the peak during the sleep window, the same value the sleep warning uses (D2). Before the window it reads:

   > While you sleep (11:00 PM–7:00 AM): up to 25 mg, below your 30 mg sleep threshold.

   During the window it stays "Until you wake (7:00 AM): up to 45 mg …". The chart's text alternative changes to match. For drinks taken earlier in the day the peak equals the amount at bedtime, so the number only changes for drinks still being absorbed at bedtime.

### All warnings

9. **Screen readers.** On the add and edit screens, when a warning appears or its text changes, it's announced politely once, about 1 second after the last change, not on every keystroke. Each warning is grouped so it reads as one message. The Log again warning is announced with the Undo message, as one announcement.
10. **Visuals.** Each warning on the add and edit screens has an icon, a heading in words, and the theme's warning color. The meaning never depends on color alone, and both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast (the 004 token tests already cover the warning color).

## Rules

- **W1. Sleep check.**
  - Skipped when no bedtime is set.
  - Otherwise, the doses are the drinks from the [005 C2](../005-dashboard/spec.md#rules) lookback plus the candidate drink. When editing, the drink's saved version is replaced by its edited version.
  - The amount checked is the sleep estimate from 005, as revised here (rule W5), for the current moment `now`.
  - Warn when that amount is strictly greater than `sleepThresholdMg`.
- **W2. Daily check.** Let `D` be `dayContaining(candidate.takenAt)` ([002 T3](../002-caffeine-model/spec.md#time)). Warn when the total `caffeineMg` of the non-deleted drinks in `D`, plus the candidate (with the edited drink replacing its saved version), is strictly greater than `dailyLimitMg`.
- **W3. Warn even when already over.** The warnings fire whenever the condition holds after the drink, even if it already held before. Every extra drink gets the reminder. The wording says what the total would be with the drink, so it stays accurate either way.
- **W4. Warnings are never stored.** They're calculated on the fly. The drink is saved exactly as entered.
- **W5. Sleep estimate (revises 005).** Let `W` be `sleepWindowFor(now, bedtime, sleepMinutes)` ([002 T5](../002-caffeine-model/spec.md#time)). The estimate is `peakIn(doses, [max(W.start, now), W.end), params).mg`. Before the window this is the peak over the whole window. Inside it, the peak for the rest of the window (unchanged from 005). With a 0-minute sleep duration the window is empty, and the estimate is the amount at bedtime ([002 Z1](../002-caffeine-model/spec.md#thresholds-and-zones)).
- **W6. Model parameters.** Every estimate uses `paramsFor(DEFAULT_PROFILE)` until 007, as 005 does.

## Contracts

```ts
// src/domain/warnings.types.ts
export interface WarningDrink { id: string; caffeineMg: number; takenAt: EpochMs } // DrinkEntry fits
export interface WarningInput {
  now: EpochMs;
  settings: Settings;
  drinks: readonly WarningDrink[];          // at least warningQueryRange(now, settings, candidate.takenAt)
  candidate: { caffeineMg: number; takenAt: EpochMs };
  replacingId?: string;                     // when editing
  params: ModelParams;
}
export type IntakeWarning =
  | { kind: 'sleep'; mg: number; thresholdMg: number; window: TimeRange; inWindow: boolean }
  | { kind: 'daily'; totalMg: number; limitMg: number; day: 'today' | 'yesterday' | 'other' };
export interface WarningText { heading: string; body: string }

// src/domain/warnings.ts
export function warningsFor(input: WarningInput): IntakeWarning[];  // sleep first, then daily
export function warningQueryRange(now: EpochMs, settings: Settings, takenAt: EpochMs): TimeRange;
export function warningText(w: IntakeWarning, formatTime: (t: EpochMs) => string): WarningText;
export function warningSummary(ws: readonly IntakeWarning[], formatTime: (t: EpochMs) => string): string | null;

// src/domain/dashboard.ts: the sleep part of summarize (W5) is exported for warningsFor.
export function sleepEstimate(drinks, now, settings, params): DashboardSummary['sleep'];

// src/components/UndoBar.tsx: UndoMessage gains an optional second line.
// detail?: string  — shown under text, announced with it, keeps the message visible 10 s.
```

The wording lives in the domain (`warningText`, `warningSummary`), as 005's screen-reader text does, so it's tested once and the screens only render it.

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Inline warnings. The announcement uses an ARIA (Accessible Rich Internet Applications) polite live region. |
| iPhone, Expo Go or native | Inline warnings. The announcement uses React Native's accessibility announcement. Not tested until the iPhone phase. |
| Android | Same as iPhone. Not built yet. |

There are no notifications in this feature, so nothing depends on platform permissions.

## Acceptance criteria

1. **W1:** average profile, bedtime 23:00, 8 hours of sleep, no other drinks, 30 mg threshold. A 95 mg brewed coffee at 14:00 gives about 28 mg while asleep, and no warning. The same coffee at 15:00 gives about 32 mg and a sleep warning.
2. **W1 and W5:** a 47 mg black tea at 22:45 gives about 33 mg at 23:00 but peaks at about 42 mg after it. The warning and the Today line both say "up to 42 mg".
3. **W1:** at 01:00 (inside the window), a 63 mg espresso (peak about 57 mg) warns with the "until you wake (7:00 AM)" wording.
4. **W1:** no sleep warning when bedtime is not set. With a 0-minute sleep duration, the check uses the amount at bedtime.
5. **W2:** with 360 mg logged today and a 400 mg guideline, a 47 mg tea warns ("407 mg"), and a 25 mg green tea doesn't (385 mg). A drink backdated to yesterday is checked against yesterday's total, and the text says "yesterday's".
6. **W3:** with today already at 450 mg, a 15 mg decaf still warns.
7. **Editing:** changing a logged 200 mg drink to 100 mg uses 100 mg, not 300 mg, in both checks.
8. **Behavior 5:** a component test shows that with both warnings visible, one press of "Log drink" saves the drink unchanged, with no dialog. The button is never disabled because of a warning.
9. **Log again:** a copy that crosses the guideline shows the warning line in the Undo message for 10 seconds, and Undo removes only the copy. A copy that crosses nothing shows the 003c message unchanged for 6 seconds.
10. **Behavior 9:** the announcement fires once after typing stops, not once per keystroke.
11. **Today line:** the 005 tests are updated to the "While you sleep" wording, and the rounding cases of [005 C5](../005-dashboard/spec.md#rules) still hold.
12. In the browser: changing the bedtime, sleep threshold, or daily guideline in Settings changes whether the warning appears, without a reload.

## Decisions

- **D1. Inline warnings instead of a dialog.** The user asked that warnings never block logging. A confirmation dialog, even one with a "Log anyway" button, adds a step and interrupts. An inline warning shows the reminder at the moment of choosing, while logging stays one tap.
- **D2. Check the peak during sleep, on both screens.** The user asked for research on whether caffeine mainly delays sleep or also lowers its quality, and for the measure to follow it. The research found that caffeine's larger effects are during the night: less total sleep, less deep sleep, and more time awake, more than the delay in falling asleep. One study ties the loss of deep sleep to the caffeine level during sleep ([research](research.md)). So the check uses the highest amount during the sleep window, not just the amount at bedtime. The Today line changes to the same value, so the warning and the dashboard never disagree. The two differ only for drinks still being absorbed at bedtime. The research doesn't show a short peak is worse than a steady level, so this is the cautious choice.
- **D3. Remind on every drink while over (W3).** The user described the warning as a reminder. Going silent once the user is over the threshold would undercut that. The wording is factual and doesn't scold.
- **D4. No push notifications.** The user asked for a warning when they want to log a drink. Proactive notifications, such as "your caffeine cutoff is in 1 hour", would be a separate feature with its own platform behavior.
- **D5. Log again warns in the Undo message.** The user chose this (2026-11-30). Log again stays one tap ([003 D16](../003-drink-logging/spec.md#decisions)), and Undo sits next to the warning if the user changes their mind.
- **D6. The caffeine profile is 007's.** Choosing a profile, and how that changes the warnings, is in [007](../007-caffeine-sensitivity/spec.md). This feature uses the default profile (W6).

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Calculated on the device. Nothing is sent or stored (W4). |
| II. Data survives | Warnings never change or block saved data (W4, behavior 5). Undo still covers Log again. |
| III. Evidence-based and honest | The wording says "estimate" and "may", shows the numbers it compares, and links to the sources. The measure follows the research (D2). Thresholds come from the cited 002 defaults or the user's own settings. |
| IV. One source of truth | `warningsFor` reuses 005's sleep estimate and the 002 model. The wording is in the domain. The screens only render. |
| V. Degrades gracefully | The platform table above. |
| VI. Rules, code, tests | Rules W1–W6, each with a test. |
| VII. Simple, standard, free | Pure functions, one component, and a small hook. No new dependencies. |
| VIII. Ready for the public | Polite, debounced announcements, icon and words as well as color, contrast checks. |
