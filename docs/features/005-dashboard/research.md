# 005 Dashboard: research

**Status:** Planning research, gathered 2026-11-29 by a `researcher` subagent and reviewed by the orchestrator · **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

## Existing code

| Area | Finding | Used by |
|---|---|---|
| Model (`src/domain/caffeine/model.ts`) | `amountAt`, `curve` (includes the range's start, excludes its end), `peakIn` (sampled every 5 minutes; for an empty range, the amount at its start), and `timeToPeakHours` all exist. They throw on invalid doses, parameters, or ranges. | T1 |
| Sleep windows (`src/domain/time/sleep.ts`) | `sleepWindowFor(at, bedtime, sleepMinutes)` already implements rule T5: the window containing `at`, or else the next one. `previousSleepWindow` implements T7. | T1 (C1) |
| Zones (`thresholds.ts`) | `EFFECT_ZONES` (0/40/300/400 mg, minimums inclusive) and `zoneFor(mg)`. | T1, T2 |
| Drinks query | `DrinkRepository.listInRange(range)` already returns non-deleted drinks in `[start, end)`, oldest first. The 7-day lookback needs no new query. | T3 |
| Today (`src/app/index.tsx`) | The order is: heading, the "Today: N mg" line (replaced by behavior 3), the disclaimer, the action buttons, the storage notice, the list, and the About link. It loads the day's drinks on `[drinks, dataVersion, start, end]`. | T3 |
| `useToday` | Rolls over at midnight and when the app becomes visible again. It has no minute tick. | T3 |
| Settings | `useSettings()` updates without changing `dataVersion` ([004 G5](../004-settings/spec.md#rules)), so the dashboard also has to depend on the settings. | T3 |
| Time format | `DrinkRow` formats moments with `toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })` in a private function. `formatClockTime` (004) formats clock times. | PD5 |
| Domain lint rule | `src/domain` can't import from `@/data`, not even types, so `summarize` can't take `DrinkEntry`. | PD3 |
| Tests | `index-screen.test.native.tsx` mocks `StorageProvider` without `useSettings`, and checks "Today: N mg" in six places. Both change. | T3 |
| Icons | The app uses no icon library. | PD4 |

## Theme contrast

Hand-computed by the researcher. T2 checks them with `src/domain/color/contrast.ts`.

| Token | Light (background / surface) | Dark (background / surface) |
|---|---|---|
| text | 14.2 / 15.9 | 15.4 / 13.5 |
| textMuted | 7.3 / 8.1 | 9.1 / 7.9 |
| accent | 7.0 / 7.8 | 9.2 / 8.1 |
| warning | 6.1 / 6.8 | 10.7 / 9.4 |
| border | 3.69 / 4.12 | 3.57 / 3.12 |

Every token passes 3:1 for lines against the background. A pale fill that's still readable wouldn't, so filled bands can't carry meaning (PD2).

## `react-native-svg`

- **Version:** Expo SDK 58 pins 15.16.0 (`expo/bundledNativeModules.json`). Install it with `pnpm expo install react-native-svg`.
- **Platforms:** [Expo's docs](https://docs.expo.dev/versions/latest/sdk/svg/) say it's included in Expo Go and supports Android, iOS, and the web.
- **Web:** the [package README](https://github.com/software-mansion/react-native-svg) says it supports React Native Web.
- **License:** MIT, according to the repository. T2 reads the installed `LICENSE` file to confirm.
- **Tests:** unverified. jest-expo mocks the package's native managers, which suggests it renders in React Native Testing Library. T2 checks this first.

## Accessibility

- **Web attributes:** [React Native Web](https://necolas.github.io/react-native-web/docs/accessibility/) maps `role` and `aria-*` props to HTML attributes.
- **Repo precedents:** `StorageNotice` uses `role` plus `aria-label`. `ChoiceGroup` hides a decorative glyph with `aria-hidden` and `importantForAccessibility="no"`.
- **The chart:** its container gets an image role and a label, and its drawing is hidden from screen readers.
