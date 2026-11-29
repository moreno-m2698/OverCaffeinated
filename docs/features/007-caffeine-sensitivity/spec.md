# 007 Caffeine sensitivity: spec

**Status:** Draft, with open questions for the user · **Branch:** `feature/007-caffeine-sensitivity` · **Builds on:** [002 caffeine model](../002-caffeine-model/spec.md), [004 settings](../004-settings/spec.md), [005 dashboard](../005-dashboard/spec.md), [006 intake warnings](../006-intake-warnings/spec.md)

## Summary

This feature lets the user choose how fast their body clears caffeine, from the three profiles in [002 M6](../002-caffeine-model/spec.md#caffeine-in-the-body). It was split out of 004 at the user's request ([004 D9](../004-settings/spec.md#decisions)), so the user has time to decide how a change should affect estimates. Until it ships, every estimate uses the `average` profile.

## Open questions for the user

- **Q1. What a profile change does to earlier estimates.** Drinks store only their amount and time, and every estimate is worked out fresh with the current profile. The options:
  - **Recalculate everything (the current design).** Past and projected values all use the new profile, as if it had always been set. This is simple, and it's the better estimate when the change corrects a wrong guess. It's less accurate if the user's clearance really changed partway through, for example on starting a medication.
  - **Apply it from the moment of the change.** The app stores each profile change with the time it took effect, and the curve switches rates at that point. Earlier values don't move. This needs a history table and a model change, because a dose taken before the switch would decay at two rates.
- **Q2. Keep three fixed profiles?** [002 D2](../002-caffeine-model/spec.md#decisions) chose three verified profiles over a free-form half-life. This feature assumes that still holds.
- **Q3. Build order.** 007 doesn't block 004, 005, or 006, which all work with the default. Building it after 006 lets the user try the chart and warnings first, and see how a profile change would show up in them.

The sections below assume the current design for Q1 and three profiles for Q2. They'll be revised once the user answers.

## Setting

| Key | Type | Default | Allowed values | Used by |
|---|---|---|---|---|
| `profile` | `ProfileId` | `average` (`DEFAULT_PROFILE`) | `faster`, `average`, `slower` | every estimate (005, 006) |

It's stored in 004's `settings` table ([004 G1](../004-settings/spec.md#rules)) as one more key, so it needs no migration. A missing or invalid value falls back to `average` ([004 G2](../004-settings/spec.md#rules)).

## Behavior

1. **A "How fast you clear caffeine" section in Settings.**
   - Three choices, with plain descriptions. The half-lives come from `PROFILES`:
     - Faster: about a 3.5-hour half-life
     - Average: about 5 hours
     - Slower: about 8 hours
   - One sentence explains that smoking tends to speed clearance, and that some medications (including oral contraceptives) and pregnancy slow it. It links to "About the estimates".
   - A note says that people who are pregnant, trying to conceive, or breastfeeding should talk to their health care provider about caffeine ([002 D9](../002-caffeine-model/spec.md#decisions)).
   - A line says what a change does, worded to match the answer to Q1. With the current design, it says: "Changing this updates all of today's estimates, including earlier ones."
   - A change is saved right away, like 004's other instant settings ([004 behavior 4](../004-settings/spec.md#settings-screen-settings)).
2. **Estimates use the setting.** The chart, "now", "at bedtime", and the warnings in 005 and 006 read the profile from `useSettings()` instead of `DEFAULT_PROFILE`. They update without a reload.
3. **About the estimates.**
   - The sentence on the single assumed half-life ([004 behavior 8](../004-settings/spec.md#about-the-estimates-about)) is replaced by where each profile's half-life comes from.
   - The sources are Parsons & Neims 1978 for `faster` and Abernethy & Todd 1985 for `slower`, with the average from the 002 sources ([004 research](../004-settings/research.md#sources-for-the-about-page)).

## Contracts

```ts
// src/domain/types.ts: Settings gains one key
export interface Settings {
  // …the 004 keys
  profile: ProfileId;
}
// InstantSettingKey picks it up automatically, so useSettings().set('profile', …) works.
```

## Acceptance criteria

1. A stored `profile` survives a reload. A missing or invalid one falls back to `average`.
2. Changing the profile changes the curve, "now", "at bedtime", and whether a warning appears, without a reload.
3. The daily total doesn't change with the profile, because it's a sum of consumed caffeine.
4. Every half-life on the Settings screen and the About page matches `PROFILES`.
5. Accessibility: the choices work as a labeled radio group (004's `ChoiceGroup`).

## Decisions

- **D1. Split from 004.** See [004 D9](../004-settings/spec.md#decisions).

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | The profile stays on the device. The wording describes clearance speed without asking about health conditions. |
| II. Data survives | One more key in an existing table, with a safe default. |
| III. Evidence-based and honest | Each profile cites its source. The screen says what a change does to estimates (Q1). |
| IV. One source of truth | Half-lives come from `PROFILES`. |
| V. Degrades gracefully | No platform-specific behavior. |
| VI. Rules, code, tests | Each behavior has an acceptance criterion. |
| VII. Simple, standard, free | It reuses 004's settings store and `ChoiceGroup`. |
| VIII. Ready for the public | A labeled radio group. |
