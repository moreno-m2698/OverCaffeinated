# 005 Dashboard: plan

**Status:** Approved by the user (2026-11-29) · **Spec:** [spec.md](spec.md) (approved 2026-11-29) · **Research:** [research.md](research.md)

## Approach

**One pull request, no split.** The work is three tasks:

- the domain math
- the chart component
- wiring it into Today

After the orchestrator writes the contracts, T1 and T2 run in parallel. T3 waits for both.

```
contracts ─┬─► T1 domain: chartRange, summarize, screen-reader text ─┐
           └─► T2 react-native-svg, CaffeineChart, WarningIcon ──────┴─► T3 Today screen ─► integrate ─► PR
```

## Contracts (written by the orchestrator before any coder starts)

- **`src/domain/dashboard.types.ts`:**
  - `DashboardSummary`, as in the spec.
  - `DashboardDrink = { caffeineMg: number; takenAt: EpochMs }` (PD3).
  - `DOSE_LOOKBACK_HOURS = 168`, which the spec places in `src/domain/caffeine/lookback.ts` (T1 creates that file and re-exports it).
- **`src/components/CaffeineChart.types.ts`:** the chart's props. They are `chart` (`DashboardSummary['chart']`), `now`, `sleepWindow`, `thresholdMg`, `zones` (`EFFECT_ZONES`), `formatTime` (for axis labels, C6), and `label`, the screen-reader text.

## Plan decisions

- **PD1. One PR.** See Approach.
- **PD2. Bands meet contrast through their edges, not their fills.**
  - Each effect zone's boundary is a dashed line in the `border` color (at least 3.1:1 in both themes), labeled with the zone's name and "approximate".
  - The fills are faint tints that only decorate.
  - The sleep window has `border`-colored edges and the label "Sleep".
  - The threshold line uses `warning`, the curve uses `accent`, and the "now" marker uses `text`.
  - No new theme tokens.
- **PD3. `summarize` takes `DashboardDrink[]`, not `DrinkEntry[]`.** The domain can't import from the data layer. `DrinkEntry` already has both fields, so Today passes its drinks unchanged. This is the only change from the spec's contract, and it doesn't change behavior.
- **PD4. The warning icon is a small SVG triangle with "!"** (`src/components/WarningIcon.tsx`, drawn with `react-native-svg`). It's hidden from screen readers, because the words beside it already say "above". No icon library is added.
- **PD5. Times (C6).** `formatMoment(at, locale?)`, added next to `formatClockTime` in `src/domain/time/clock.ts`, uses `toLocaleTimeString`'s options. `DrinkRow` switches to it, so drink rows and the chart show times the same way.
- **PD6. One query, a minute tick.**
  - Today loads `listInRange({ start: chartStart − 168 h, end: chartEnd })` when the range, `dataVersion`, or the settings change.
  - The day's list is filtered from the same results.
  - A 60-second interval, plus re-checking when the app becomes visible, recomputes `summarize` from those cached drinks, with no new query.
  - `summarize` takes `now` as an argument, so tests control the clock.
- **PD7. Chart size.** The chart is 100% of the content width and 200 points tall. It draws from the summary's points with a `viewBox`, so it scales to the screen width.

## Tasks

### T1. Domain

- **Goal:** C1–C5, behavior 2's values, and behavior 6's text.
- **Owns:**
  - `src/domain/dashboard.ts` and its test
  - `src/domain/caffeine/lookback.ts`
  - `src/domain/time/clock.ts` (only `formatMoment`) and its test
- **Contracts:** `src/domain/dashboard.types.ts`.
- **Done when:**
  - Acceptance criteria 1–6 pass in domain tests, in the repo's six-time-zone run.
  - `describeForScreenReader` matches behavior 6.
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** the contracts.

### T2. Chart component

- **Goal:** behavior 4, PD2, PD4, and PD7.
- **Owns:**
  - `package.json` and `pnpm-lock.yaml` (`react-native-svg` only)
  - `src/components/CaffeineChart.tsx` and `src/components/WarningIcon.tsx`, and their native tests
- **Contracts:** `src/components/CaffeineChart.types.ts`.
- **Done when:**
  - First, a check confirms that `react-native-svg` renders in a native test (otherwise stop and report).
  - The chart draws the curve (solid before `now`, dashed after it), the now marker, the drink markers, the labeled zone edges, the sleep window, and the threshold line.
  - Its drawing is hidden from screen readers, and its container has an image role and label.
  - A test checks the colors with `contrast.ts` (3:1 for lines in both themes).
  - The package's MIT license is confirmed from the installed `LICENSE` file.
  - Lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web` pass.
- **Depends on:** the contracts.

### T3. Today screen

- **Goal:** behaviors 1–3, 5, and 7, plus PD5 and PD6.
- **Owns:**
  - `src/app/index.tsx` and `src/__tests__/index-screen.test.native.tsx`
  - `src/components/DashboardSummary.tsx` (the "now", bedtime, and total lines, plus the bedtime card) and its native test
  - `src/components/DrinkRow.tsx` (only switching to `formatMoment`)
  - `src/components/useNow.ts` and its native test: the 60-second tick and the re-check when the app becomes visible (PD6). Added when T3 started, approved by the user (2026-11-29).
- **Contracts:** both contract files, plus `useSettings` and `useDataVersion`.
- **Done when:**
  - Acceptance criteria 7 (data and settings updates, in tests) and 8 (a fake clock moving 1 minute) pass.
  - Behaviors 2, 3, and 7 render with warning words plus the icon.
  - Lint, type-check, `pnpm test`, and `pnpm run build:web` pass.
- **Depends on:** T1 and T2.

## Integration and testing (orchestrator)

1. Review and commit each task. Then run lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web`.
2. In Chrome:
   - Log drinks, and check that the number, the curve, and the bedtime line update at once.
   - Change the bedtime, threshold, and guideline in Settings, and check that Today updates without a reload.
   - Check the "Set your bedtime" card when no bedtime is set.
   - Check an above-threshold state, which shows the icon and words.
   - Check the text alternative, with the accessibility tree.
   - Check both themes, and narrow widths where the browser allows.
3. A Safari and Firefox pass by the user.
4. Open the pull request against `main`.

## Risks

| Risk | What happens |
|---|---|
| `react-native-svg` doesn't render in Jest | T2 checks this first. The fallback is to mock it in Jest and cover the drawing in the browser. |
| Dashed lines or labels render differently on the web | Checked in Chrome, Safari, and Firefox. |
| Recomputing every minute is slow with a week of drinks | About 290 points times a week's drinks is a few thousand calculations a minute, which is small. Checked in the browser. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I–II | Read-only, through the existing repository. |
| III | The projection and zones are labeled. The edges and labels don't rely on color (PD2). |
| IV | All the math is in `src/domain/dashboard.ts`. The chart only draws. |
| V | One SVG component on every platform. |
| VI | Every acceptance criterion is assigned to a task or the browser tests. |
| VII | One Expo-pinned package, MIT. No icon or chart library. |
| VIII | A text alternative, a hidden drawing, words plus an icon for warnings, and contrast checked in tests. |
