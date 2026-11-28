# 002 Caffeine model: spec

**Status:** Approved by the user (2026-11-27) · **Branch:** `feature/002-caffeine-model` · **Research:** [research.md](research.md) · **Builds on:** [001 project setup](../001-project-setup/spec.md)

## Summary

The written rules and pure TypeScript functions that estimate how much caffeine is in the user's body at any moment. The same rules define a "day" and a "sleep window", and supply the cited default thresholds and effect zones. Every screen, chart, and warning in later features calls these functions. None of them calculates caffeine on its own (Principle IV).

This feature has no user interface (UI). It ships tested functions in `src/domain/`.

## Background

The user asked for the app to show "how much caffeine is in their system", and to warn when a drink would raise caffeine to a level that disrupts sleep. They asked for research on caffeine's half-life, how fast it's absorbed, and the levels at which most people feel positive and negative effects. During clarification (2026-11-27), the user chose:

- the population average half-life, with faster, average, and slower sensitivity profiles
- a cited default sleep threshold that users can adjust
- effect zones on the chart and a daily intake warning

During spec review (2026-11-27), the user chose a sleep duration instead of a wake time. The user enters how long they intend to sleep, in 5-minute steps from 0 minutes to 24 hours, and the app works out the wake time from it. They also kept the 30 mg sleep threshold default for now. In the same review, the user asked that:

- bedtimes be on 5-minute steps only
- the app show the resulting wake time, as it would be on a day without a daylight saving change, before the user confirms it

## Rules

Principle VI says rules change here first, then in code. Each rule has an identifier (ID) that its tests reference.

### Caffeine in the body

- **M1. Model.** One compartment with first-order absorption and first-order elimination (Seng et al. 2009, [research §3](research.md#3-model-form)). The model estimates the **amount of caffeine in the body in mg**, not a blood concentration, so it doesn't need body weight.
- **M2. One dose.** For a dose of `D` mg taken at time `t₀`, the amount in the body at time `t` is:

  ```
  Δ = t − t₀ (in hours)
  A(t) = 0                                              if Δ < 0
  A(t) = F · D · kₐ / (kₐ − kₑ) · (e^(−kₑ·Δ) − e^(−kₐ·Δ))   if Δ ≥ 0
  ```

  - `kₑ = ln 2 / half-life`, the elimination rate constant
  - `kₐ`, the absorption rate constant (rule M4)
  - `F`, bioavailability (rule M3)
- **M3. Bioavailability.** `F = 1`. Oral caffeine is "essentially complete[ly]" absorbed (Blanchard & Sawers 1983).
- **M4. Absorption rate.** `kₐ = 5.0` per hour for every drink. With the profiles in rule M6, this puts peak caffeine 40–50 minutes after a drink (40 min faster, 44 min average, 50 min slower). That falls inside the cited "within about 40–60 min" window (James 2020) and is later than the 30-minute peak measured in fasting volunteers (Blanchard & Sawers 1983). See decision D3.
- **M5. Many doses.** The total amount is the sum of `A(t)` over every dose. The model is linear, so doses don't interact.
- **M6. Sensitivity profiles.** The user's profile sets the half-life. The default is `average`.

  | Profile | Half-life | Basis |
  |---|---|---|
  | `faster` | 3.5 h | Smokers' mean half-life in Parsons & Neims 1978 (3.5 h). Seng et al. 2009 found 3.0 h. |
  | `average` | 5 h | Inside the verified range of average half-lives: 2.5–5 h (Lin 2022), 4–6 h (Southward 2018), 4–5 h (Thorn 2012), 5.37 h in controls (Abernethy & Todd 1985). |
  | `slower` | 8 h | Oral contraceptive users' mean half-life in Abernethy & Todd 1985 (7.88 h). |

  The app describes the profiles by what they mean ("caffeine clears faster than average"), not by medical conditions. It never asks about smoking, medication, or pregnancy. Settings may mention, as examples, that smoking tends to speed caffeine clearance and that some medications and pregnancy slow it, citing the research.
- **M7. Inputs are checked, not trusted.** A dose with `mg ≤ 0`, a non-finite `mg`, or a non-finite time throws an error. The functions never return `NaN`. Doses in the future (`t₀ > t`) contribute 0 to the amount at time `t`.
- **M8. Precision.** Functions return unrounded numbers. Display code rounds to whole mg. Threshold comparisons use the unrounded value, and "above" means strictly greater than.

### Time

- **T1. Stored time.** Every moment is stored as milliseconds since the Unix epoch (Coordinated Universal Time (UTC)). Clock times such as bedtime are stored as local wall-clock `{ hour, minute }`.
- **T2. Local time zone.** Days and sleep windows are worked out in the device's current time zone at the moment of calculation. If the user travels, the windows follow the device.
- **T3. A day** is a local calendar day, from the first moment of that calendar date to the first moment of the next. That's usually 00:00, but some time zones skip midnight when daylight saving time (DST) starts. On those dates the day starts at the first valid time, for example 01:00 in Chile on 2026-09-06. A day can be 23 or 25 hours long when DST starts or ends. Day boundaries are found with calendar arithmetic, never by adding 24 hours.
- **T4. A sleep window** starts at a bedtime and lasts the user's sleep duration: `[bedtime, bedtime + duration)`.
  - The bedtime's minute must be a multiple of 5 (:00, :05, … :55). Any other bedtime throws an error.
  - The duration is a whole number of minutes, a multiple of 5, from 0 to 1,440 (24 hours). Any other value throws an error.
  - The duration is elapsed time, so the inferred wake time is the bedtime plus that many real minutes, whatever the clocks do overnight (T6).
  - A 0-minute window is empty and contains no moments. A 1,440-minute window lasts 24 hours of elapsed time, which on most nights ends at the next bedtime.
- **T5. The relevant sleep window** for a moment `t` is the window that contains `t`, if there is one. Otherwise it's the next window that starts after `t`.
  - A user who is still awake past their bedtime, but before their inferred wake time, is treated as being in tonight's window, not tomorrow's.
  - With a 0-minute duration, no window contains `t`, so the relevant window is always the next one.
  - With a 24-hour duration, almost every moment is inside a window. The exceptions are the two nights a year when the clocks change, because each window lasts 24 hours of elapsed time:
    - On the night clocks fall back, the next bedtime comes 25 hours later, so one hour belongs to no window, and the usual next-window rule applies.
    - On the night clocks spring forward, it comes 23 hours later, so two windows overlap for an hour, and the one that started most recently is the relevant one.
- **T6. Daylight saving gaps and overlaps.**
  - A bedtime that doesn't exist on a given date (skipped when clocks spring forward) moves forward by the length of the gap. For example, 02:30 on a night that jumps from 02:00 to 03:00 becomes 03:30. That's the same moment as 02:30 on the old clock. It's JavaScript's standard `Date` behavior and Temporal's default (`compatible`).
  - A bedtime that occurs twice (when clocks fall back) resolves to the first occurrence.
  - Because the duration is elapsed time (T4), the wake time's clock value moves by an hour on those nights. For example, 23:00 plus 8 hours ends at 08:00 on the night clocks spring forward, and at 06:00 on the night they fall back.
- **T7. The previous sleep window** of a window is the one whose bedtime falls on the calendar date before that window's bedtime. The chart (feature 005) uses it to find where the waking day starts.
- **T8. Previewed wake time.**
  - The wake time shown before the user confirms (feature 004) is plain clock arithmetic: the bedtime plus the duration, wrapped at 24 hours, with a flag for whether it lands on the next day. Daylight saving is ignored.
  - The real sleep window still uses elapsed time (T4 and T6). So on the two nights a year when the clocks change, the actual wake time is an hour off from the preview, and the settings screen says so.

### Thresholds and zones

- **Z1. Peak in a window.** The peak amount in a window `[from, to)` is the highest amount, evaluated at `from` and at least every 5 minutes after it. The functions sample instead of solving exactly, to keep the code simple. Five minutes is well under the 40–50 minute rise to a peak. For an empty window (`from` equals `to`), the peak is the amount at `from`. That way a 0-minute sleep still gets checked at bedtime.
- **Z2. Sleep threshold default: 30 mg.** This is the estimated amount still in the body at bedtime that the sleep check compares against. See decision D5.
- **Z3. Daily guideline default: 400 mg** of caffeine consumed in one day (T3). "For most adults, the FDA has cited 400 milligrams a day" (U.S. Food and Drug Administration (FDA)), and Health Canada gives the same figure.
- **Z4. Effect zones** for the amount in the body. The boundaries come from doses consumed, applied to the body amount as an approximation (decision D6).

  | Zone ID | Range (mg in body) | Label | Basis |
  |---|---|---|---|
  | `low` | 0 to < 40 | Low | Below the lowest dose (~40 mg) at which McLellan et al. 2016 report improved alertness |
  | `alert` | 40 to < 300 | Typical alertness range | McLellan et al. 2016: "low (∼40mg …) to moderate (∼300mg …)" doses improve alertness, vigilance, and attention |
  | `high` | 300 to < 400 | High | Above the moderate doses studied, below the FDA's daily guideline |
  | `very-high` | 400 and above | Very high: side effects more likely | Above the FDA's 400 mg daily guideline. The National Academies of Sciences, Engineering, and Medicine (NASEM) call more than 500–600 mg a day excessive. |

## Contracts

These files are written by the orchestrator before any coder starts (workflow step 7). They are pure TypeScript and follow the 001 [boundary rules](../001-project-setup/spec.md#boundary-rules).

```ts
// src/domain/types.ts
export type EpochMs = number;                 // ms since the Unix epoch (T1)
export interface ClockTime { hour: number; minute: number } // local wall clock, 0–23 and 0–59
export interface Dose { mg: number; takenAt: EpochMs }
export interface TimeRange { start: EpochMs; end: EpochMs } // start inclusive, end exclusive

// src/domain/caffeine/profiles.ts
export type ProfileId = 'faster' | 'average' | 'slower';
export interface ModelParams { halfLifeHours: number; absorptionRatePerHour: number }
export const DEFAULT_PROFILE: ProfileId;                  // 'average'
export const PROFILES: Readonly<Record<ProfileId, { halfLifeHours: number }>>;
export function paramsFor(profile: ProfileId): ModelParams;

// src/domain/caffeine/model.ts
export function amountAt(doses: readonly Dose[], at: EpochMs, params: ModelParams): number;
export function curve(doses: readonly Dose[], range: TimeRange, stepMinutes: number, params: ModelParams):
  { at: EpochMs; mg: number }[];               // includes range.start; excludes range.end
export function peakIn(doses: readonly Dose[], range: TimeRange, params: ModelParams):
  { at: EpochMs; mg: number };                 // Z1

// src/domain/caffeine/thresholds.ts
export const DEFAULT_SLEEP_THRESHOLD_MG: number;          // 30 (Z2)
export const DEFAULT_DAILY_LIMIT_MG: number;              // 400 (Z3)
export type ZoneId = 'low' | 'alert' | 'high' | 'very-high';
export interface EffectZone { id: ZoneId; minMg: number; maxMg: number | null; label: string }
export const EFFECT_ZONES: readonly EffectZone[];         // Z4, in ascending order
export function zoneFor(mg: number): EffectZone;

// src/domain/time/day.ts
export function dayContaining(at: EpochMs): TimeRange;    // T3

// src/domain/time/sleep.ts
export const SLEEP_MINUTES: { min: 0; max: 1440; step: 5 };                        // T4
export function sleepWindowFor(at: EpochMs, bedtime: ClockTime, sleepMinutes: number): TimeRange; // T4–T6
export function previousSleepWindow(window: TimeRange, bedtime: ClockTime, sleepMinutes: number): TimeRange; // T7
export function previewWakeTime(bedtime: ClockTime, sleepMinutes: number): { time: ClockTime; nextDay: boolean }; // T8
```

- Every cited constant carries a code comment naming its source and linking to this spec's rule ID.
- Tests that depend on time zones run with a fixed `TZ` environment variable (for example `America/New_York`), so DST cases are deterministic in continuous integration (CI).

## Acceptance criteria

Every criterion is an automated test that names the rule it covers.

1. **M2:** a single 100 mg dose under the `average` profile returns 0 before the dose, rises to a peak 40–50 minutes after it, and returns the hand-calculated value within 0.1 mg at 1, 5, and 10 hours.
2. **M2 and M6:** once absorption is over (6 or more hours after a dose), the amount one half-life later is 50% ± 0.5% of the earlier amount, for every profile.
3. **M4:** the time of the peak for one dose is 40 ± 2 minutes (faster), 44 ± 2 minutes (average), and 50 ± 2 minutes (slower).
4. **M5:** the amount for two doses equals the sum of the amounts for each dose alone.
5. **M7:** invalid doses throw, future doses contribute 0, and no output is ever `NaN`.
6. **Z1:** `peakIn` finds the peak of a dose taken just before a window starts and still rising, returns the amount at `from` for an empty window, and `curve` includes the start and excludes the end.
7. **Z2 check against the source:** a 107 mg dose taken 8.8 hours before bedtime (Gardiner 2023's coffee cutoff) leaves 32.5 ± 0.5 mg at bedtime under the `average` profile. That's just above the 30 mg default, so the default is slightly stricter than the cited cutoff (D5).
8. **Z4:** `zoneFor` returns the right zone at each boundary (39.9, 40, 299.9, 300, 399.9, 400 mg). The zones cover 0 to infinity with no gaps or overlaps.
9. **T3:** `dayContaining` returns a 23-hour day on the date DST starts and a 25-hour day on the date it ends (in `America/New_York`). In `America/Santiago` on 2026-09-06, the day starts at 01:00 and is 23 hours long.
10. **T4 and T5:**
    - With bedtime 23:00 and an 8-hour duration, the window is 23:00 to 07:00. The moment 22:00 maps to tonight's window, 01:00 maps to the window that started last night, and 08:00 maps to tonight's window.
    - Bedtime 01:00 with 8 hours (01:00 to 09:00) works the same way.
    - With a 0-minute duration, 23:00 exactly maps to the next night's empty window.
    - With a 24-hour duration, every moment maps to the window that contains it, except during the one-hour gap on the fall-back night (next window) and the one-hour overlap on the spring-forward night (the window that started most recently).
    - Durations of 3, −5, and 1,445 minutes, and non-integers, throw an error.
11. **T6:** a bedtime of 02:30 on the night DST starts resolves to 03:30 (in `Australia/Lord_Howe`, with its 30-minute shift, 02:10 resolves to 02:40). A bedtime of 01:30 on the night DST ends resolves to the first 01:30. Bedtime 23:00 plus 8 hours ends at 08:00 on the night DST starts, and at 06:00 on the night it ends.
12. **T7:** the previous window of tonight's 23:00 window starts at 23:00 the night before, including across both DST changes.
13. **T8:** previewing the wake time gives:
    - 23:00 + 480 min → 07:00, next day
    - 01:00 + 480 min → 09:00, same day
    - 22:30 + 90 min → 00:00, next day
    - 23:00 + 0 min → 23:00, same day
    - 23:00 + 1,440 min → 23:00, next day
    - 23:00 + 480 min on the night DST starts → still 07:00, while the real window ends at 08:00

    A bedtime of 23:02 throws (T4).
14. **Principle IV:** `src/domain/` passes the 001 boundary lint rules.

## Platform behavior (Principle V)

Pure TypeScript with no platform code, so the behavior is identical on web, iPhone (Expo Go and native builds), and Android. It relies only on the JavaScript `Date` and `Intl` application programming interfaces (APIs), which all three provide.

## Decisions

- **D1. One-compartment model of the body amount.** It's the model Seng et al. 2009 found fits caffeine best. Tracking the amount in mg instead of a blood concentration avoids asking for body weight, and mg is the unit users see on drink labels.
- **D2. Three fixed profiles instead of a free-form half-life.** The user chose this during clarification. Each profile maps to a verified study value. Fixed profiles keep the settings simple and keep the app from implying it can measure someone's personal half-life.
- **D3. One absorption rate for every drink.** The research found no verified difference in absorption between coffee, tea, energy drinks, and gum. `kₐ = 5.0` per hour is chosen to match the verified 40–60 minute peak window. It isn't measured directly. (The unverified 4.94 per hour from a modeling paper agrees with it.)
- **D4. Round toward more caffeine when evidence varies.** The `faster` profile uses 3.5 h, not 3.0 h, and the sleep default (D5) rounds down to 30 mg. Overestimating caffeine at bedtime gives an extra reminder. Underestimating it would leave out a warning the user wanted.
- **D5. Turn the cited sleep cutoff into a body-amount threshold.** No source gives an "mg remaining at bedtime" figure, so this rule derives one from the model and openly labels it an estimate. Gardiner et al. 2023 says coffee (107 mg) should be taken at least 8.8 hours before bedtime to avoid losing sleep. Under this model's `average` profile, that leaves 32.5 mg at bedtime. The default is rounded down to **30 mg**. A single typical brewed coffee then just clears the threshold if it's taken about 9 hours before bed, which matches the cited guidance. Users can change the threshold (feature 004). The app explains how the default was derived in plain language, and never presents it as a clinical limit. The user accepted this default for now on 2026-11-27.
- **D6. Effect zones are an approximation.** The cited effect levels are doses consumed. Applying them to the amount in the body is an approximation, because absorption and elimination spread a dose over time. The chart (feature 005) labels the zones as approximate and links to their sources. The `very-high` label says "side effects more likely", which is no stronger than the sources support.
- **D7. Days are calendar days.** A local midnight-to-midnight day matches what people mean by "today", and the FDA guideline is per day. The cost: a drink at 00:30 counts toward the new day. That's accepted to keep the rule simple. The sleep warning still covers late-night drinks (T5).
- **D8. Infer the wake time from a sleep duration.** A sleep window needs an end, so that drinks after bedtime are checked against tonight's sleep instead of tomorrow's (T5).
  - An earlier draft added a wake-time setting. During spec review (2026-11-27), the user chose a sleep duration instead: the user enters how long they intend to sleep, and the app infers the wake time.
  - The duration goes in 5-minute steps from 0 minutes to 24 hours.
  - Feature 004 adds the setting and chooses its default.
  - Measuring the duration in elapsed time keeps "8 hours of sleep" true on nights when the clocks change (T6).
  - The user then asked that bedtimes be on 5-minute steps only, and that the app show the resulting wake time, as on a day without a daylight saving change, before the user confirms it (T8, feature 004).
- **D10. The preview ignores daylight saving, and the window doesn't.** The user asked for the preview to show a normal day's wake time. Keeping elapsed time for the real window means the sleep check still covers the full night the user plans to sleep, even when the clocks change. The settings screen explains the one-hour difference in a short note (Principle III).
- **D11. Skipped bedtimes follow the JavaScript standard.** The approved spec first said a skipped bedtime resolves to the first valid minute after the gap (03:00). Planning research found that JavaScript's `Date`, and Temporal's default, shift it by the gap's length instead (03:30). During planning (2026-11-27), the user chose the standard behavior, which needs no custom code (Principle VII). It affects only bedtimes inside the skipped hour, one night a year. In the same review, T3 was reworded to cover time zones that skip midnight. That changes the wording only, not the behavior.
- **D9. No pregnancy-specific model or limits.** Pregnancy changes the half-life greatly (up to about 18 hours late in pregnancy) and has its own guidance, which varies by health body (European Food Safety Authority (EFSA) 200 mg, Health Canada 300 mg). The app doesn't model it. In settings and in the explanation of the daily guideline, the app says that people who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider, as the FDA recommends.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Pure calculation with no data collection. The profiles avoid asking for health details (M6). |
| II. Data survives | No storage in this feature. |
| III. Evidence-based and honest | Every number has a source in [research.md](research.md), with verification status and access dates. Unverified numbers set no defaults. D5 and D6 are disclosed as approximations. |
| IV. One source of truth | All caffeine, day, and sleep-window logic lives once, here, in `src/domain/`. |
| V. Degrades gracefully | Identical on every platform (see the platform section). |
| VI. Rules, code, tests | Rules M1–M8, T1–T8, and Z1–Z4 are written here, and each has an automated test. |
| VII. Simple, standard, free | A closed-form formula, sampling for peaks, and no libraries. |
| VIII. Ready for the public | Not applicable (no UI). |
