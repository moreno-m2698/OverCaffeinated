# 005 Dashboard: spec

**Status:** Approved by the user (2026-11-29). C5 revised during planning, approved by the user (2026-11-29) · **Branch:** `feature/005-dashboard` · **Research:** [research.md](research.md) · **Builds on:** [002](../002-caffeine-model/spec.md), [003](../003-drink-logging/spec.md), [004](../004-settings/spec.md)

## Summary

The top of the Today screen shows how much caffeine is estimated to be in the user's body now, how much will be left at bedtime, and a chart of today's level that projects forward through the night. The chart is shaded with the approximate effect zones and marks the sleep threshold. The user chose this layout during clarification on 2026-11-27: the current number plus today's curve, with effect zones.

Every estimate uses the `average` profile (`DEFAULT_PROFILE`) until [007 caffeine sensitivity](../007-caffeine-sensitivity/spec.md) adds the setting ([004 D9](../004-settings/spec.md#decisions)).

## Behavior

1. **Now.** Large text: "About 120 mg in your system", with the effect zone label underneath, for example "Typical alertness range" ([002 Z4](../002-caffeine-model/spec.md#thresholds-and-zones)). Below 1 mg it says "Less than 1 mg in your system".
2. **At bedtime.** *(Revised by [006 behavior 8 and rule W5](../006-intake-warnings/spec.md#todays-bedtime-line-changes-005): before the sleep window, the line now gives the peak during the window, "While you sleep (11:00 PM–7:00 AM): up to 25 mg …". A 0-minute sleep keeps the wording below.)* When a bedtime is set: "At bedtime (11:00 PM): about 25 mg, below your 30 mg sleep threshold." Above the threshold, it says "above your 30 mg sleep threshold" and uses the warning color plus an icon, not color alone. During the sleep window (after bedtime, before the inferred wake time), the line reads "Until you wake (7:00 AM): up to 45 mg …", using the peak for the rest of the window. When no bedtime is set, a "Set your bedtime" card is shown instead (behavior 7).
3. **Today's total.** It replaces 003's "Today: 205 mg" line with "Today: 205 of 400 mg daily guideline", using the `dailyLimitMg` setting. It goes past 400 without capping, for example "Today: 450 of 400 mg", and then uses the warning color plus an icon.
4. **Chart.**
   - A line of the estimated amount over the chart range (rule C1). It's solid up to now and dashed after now, labeled "projected".
   - A "now" marker.
   - A small marker at each drink's time.
   - Horizontal bands for the effect zones, labeled and marked "approximate", with a link to "About the estimates" ([004](../004-settings/spec.md#about-the-estimates-about)).
   - The sleep window as a shaded vertical band, with a horizontal line at the sleep threshold across it.
   - Hour labels on the time axis and mg labels on the amount axis.
5. **Updates.** Everything refreshes every 60 seconds, and right after any drink changes (003a's data version) or setting changes (`useSettings()`, [004 G5](../004-settings/spec.md#rules)).
6. **Screen readers.** The chart has a text alternative that sums up the same information as behaviors 1–3, for example: "Caffeine chart. Now about 120 milligrams, typical alertness range. Peak today 160 milligrams at 10:45 AM. At bedtime, 11 PM, about 25 milligrams, below your 30 milligram sleep threshold." The chart's graphics are hidden from screen readers, so they aren't read twice.
7. **"Set your bedtime" card.** While no bedtime is set, a card in place of the bedtime line says "Set your bedtime to see how much caffeine will be left when you go to sleep." It links to Settings. It moved here from 004, because this is the first feature that uses the bedtime ([004 D6](../004-settings/spec.md#decisions)).

## Rules

- **C1. Chart range.**
  - **Bedtime set:** let `W` be the relevant sleep window for now ([002 T5](../002-caffeine-model/spec.md#time)). The chart starts at the end of the previous sleep window ([002 T7](../002-caffeine-model/spec.md#time)), which is that morning's inferred wake time. It ends at `W.end`. In the usual case that's one waking day plus the night after it.
  - **No bedtime:** with no sleep window to anchor it, the chart covers the current day ([002 T3](../002-caffeine-model/spec.md#time)), from midnight to midnight.
  - **Early drinks:** in both cases, the start moves earlier to include any drink logged in the 6 hours before it.
- **C2. Doses considered.** Every estimate, both here and in 006, uses every non-deleted drink from 7 days (168 hours) before the moment being estimated (or before the chart start) up to that moment. After 7 days even the `slower` profile (8-hour half-life) has cleared all but 2⁻²¹ of a dose (about 0.00005%), which rounds to 0 mg for any drink under about 1,000,000 mg. 003 has no upper limit on a drink, only a check at 1,000 mg ([003 behavior 13](../003-drink-logging/spec.md#behavior)), so the window is sized for every profile and any realistic amount (D4).
- **C3. Sampling.** The curve is sampled every 5 minutes, with `curve` from 002 using the model parameters passed to `summarize` (`paramsFor(DEFAULT_PROFILE)` until 007). "Now" and "at bedtime" use `amountAt` at those exact moments. The sleep-window peak uses `peakIn`.
- **C4. Amount axis.** The amount axis goes from 0 to the largest of these, rounded up to the next 50 mg:
  - 1.15 × the highest value on the curve
  - 2 × the sleep threshold
  - 100 mg

  Zone bands are drawn only where they fall inside the axis.
- **C5. Display rounding.** Amounts are shown in whole mg ([002 M8](../002-caffeine-model/spec.md#caffeine-in-the-body)), and comparisons with the threshold use the unrounded values. When the rounded amount equals the threshold, the wording says "just below" or "just above", following the unrounded comparison, for example "about 30 mg, just below your 30 mg sleep threshold". The screen never shows a number that contradicts the comparison. (Revised during planning, 2026-11-29: the earlier one-decimal rule still showed "30.0 mg, below" for 29.96 mg. The user chose this wording.)
- **C6. Times** are shown in the device's 12- or 24-hour format: moments like drink times the way `DrinkRow` shows them, and clock times like the bedtime with `formatClockTime` ([004](../004-settings/spec.md)).

## Contracts

```ts
// src/domain/caffeine/lookback.ts
export const DOSE_LOOKBACK_HOURS = 168; // C2: 7 days

// src/domain/dashboard.ts
// Settings is 004's type (src/domain/types.ts). ModelParams comes from 002's paramsFor.
export function chartRange(now: EpochMs, settings: Settings): TimeRange;    // C1
export interface DashboardSummary {
  now: { at: EpochMs; mg: number; zone: EffectZone };
  sleep: null | {                       // null when no bedtime is set
    window: TimeRange;
    inWindow: boolean;                  // true after bedtime, before the inferred wake time
    mg: number;                         // at bedtime, or the peak for the rest of the window when inWindow
    at: EpochMs;
    thresholdMg: number;
    above: boolean;
  };
  today: { totalMg: number; limitMg: number; above: boolean };
  chart: { range: TimeRange; points: { at: EpochMs; mg: number }[]; yMaxMg: number; drinkTimes: EpochMs[] };
}
export function summarize(
  drinks: readonly DrinkEntry[],
  now: EpochMs,
  settings: Settings,
  params: ModelParams,                  // paramsFor(DEFAULT_PROFILE) until 007 passes the user's profile
): DashboardSummary;
export function describeForScreenReader(summary: DashboardSummary, formatTime: (t: EpochMs) => string): string;

// src/components/CaffeineChart.tsx: draws a DashboardSummary['chart'] plus zones,
// the sleep window, and the threshold. No caffeine math inside.
```

The screen calls `summarize` and renders. All the math lives in `src/domain/` (Principle IV).

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | The chart is drawn with `react-native-svg`, which renders as Scalable Vector Graphics (SVG) in the browser. |
| iPhone, Expo Go or native | Same component. `react-native-svg` is included in Expo Go. Not tested until the iPhone phase. |
| Android | Same. Not built yet. |

## Acceptance criteria

1. **C1:**
   - With bedtime 23:00 and 8 hours of sleep, at 14:00 the range is 07:00 today to 07:00 tomorrow. At 01:00 it's 07:00 yesterday to 07:00 today.
   - A drink at 05:30 moves the start to 05:30.
   - The same cases pass with bedtime 01:00 and 8 hours (09:00 to 09:00).
   - With a 0-minute sleep, at 14:00 the range is 23:00 yesterday to 23:00 today.
   - With no bedtime, at 14:00 the range is 00:00 today to 00:00 tomorrow.
2. **C2:** a drink 167 hours ago is included. A drink 169 hours ago isn't. Soft-deleted drinks are never included.
3. **C3:** `summarize` reports the same "now" value as `amountAt` from 002 for the same drinks and parameters.
4. **Behavior 2:** before bedtime, the reported value is the amount at bedtime. During the window, it's the peak from now to the inferred wake time.
5. **C4:** the axis maximum follows the rule, including when no drinks are logged (100 mg axis, flat line at 0).
6. **C5:** with a 30 mg threshold, a bedtime value of 30.2 mg reads "about 30 mg, just above", 29.96 mg reads "about 30 mg, just below", 31 mg reads "about 31 mg, above", and 25 mg reads "about 25 mg, below".
7. In the browser:
   - Logging a drink updates the number, the curve, and the bedtime line at once.
   - Changing the bedtime, sleep duration, threshold, or daily guideline in Settings updates the Today screen without a reload.
   - With no bedtime, the "Set your bedtime" card shows and links to Settings.
   - (Profile changes are tested in 007.)
8. A fake clock moving forward by 1 minute updates "now" and moves the solid-to-dashed boundary.
9. Accessibility: the chart's text alternative matches behavior 6. Warning states use an icon and words as well as color. Both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast for text, and 3:1 for chart lines and bands against the background.

## Decisions

- **D1. Draw the chart with `react-native-svg`.** It's supported by Expo on web, iOS, and Android, and one line chart doesn't justify a charting library. The research found `victory-native` needs Skia, Reanimated, and Gesture Handler, and found web support in `react-native-gifted-charts` unclear. The plan confirms that `react-native-svg`'s license allows redistribution.
- **D2. The chart covers a waking day plus the night.** It ends at the inferred wake time instead of bedtime, so the user can see what's still in their body while they sleep. That's the point of the sleep warning.
- **D3. No touch or hover readout in this feature.** The summary lines give the key values. Inspecting points on the chart can be added later.
- **D4. 7-day lookback (C2).** A fixed window keeps queries small. The draft first used 72 hours, justified by a 1,000 mg cap on drinks. 003 replaced that cap with a check, and at 72 hours the `slower` profile (coming in 007) would leave out a visible amount from any drink over about 256 mg. At 7 days, what's left out rounds to 0 mg for any realistic drink under every profile. A week of drinks is still a small query.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Everything is calculated on the device. |
| II. Data survives | Read-only. No data changes. |
| III. Evidence-based and honest | The About page already says every estimate assumes the average half-life ([004](../004-settings/spec.md)), and the zones link there. "About" wording, a projection labeled as such, zones marked approximate with a link to their sources, and rounding that can't contradict the comparison (C5). |
| IV. One source of truth | `summarize` and the 002 functions do all the math. The chart component only draws. |
| V. Degrades gracefully | The same SVG component on every platform. |
| VI. Rules, code, tests | Rules C1–C6, each with a test. |
| VII. Simple, standard, free | One Expo-supported drawing library, no charting framework. |
| VIII. Ready for the public | A text alternative for the chart, warning states that don't rely on color alone, and contrast checks for chart elements. |
