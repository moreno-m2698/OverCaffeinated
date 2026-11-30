# 006 Intake warnings: plan

**Status:** Approved by the user (2026-11-30) · **Spec:** [spec.md](spec.md) (approved 2026-11-30) · **Research:** [research.md](research.md)

## Approach

**One pull request, no split.** The work is three tasks:

- the domain: the revised sleep estimate, the checks, and the wording
- the add and edit screens
- Today: the bedtime line and Log again

After the orchestrator writes the contract file, T1 runs first. T2 and T3 then run in parallel, because they own different files.

```
contracts ─► T1 domain ─┬─► T2 add and edit screens ─┬─► integrate ─► PR
                        └─► T3 Today and Log again ───┘
```

## Contracts (written by the orchestrator before any coder starts)

- **`src/domain/warnings.types.ts`:** `WarningDrink`, `WarningInput`, `IntakeWarning`, and `WarningText`, as in the spec.
- The function signatures in the spec's contract block (`warningsFor`, `warningQueryRange`, `warningText`, `warningSummary`, `sleepEstimate`, and `UndoMessage.detail`) are binding on the tasks that own those files.

## Plan decisions

- **PD1. One PR.** About the size of 005, with no new dependencies.
- **PD2. The add and edit screens load drinks the way Today does.** A hook, `useIntakeWarnings(candidate, replacingId?)`, uses `useNow`, `useSettings`, `useDrinks`, and `useDataVersion`. It runs one `listInRange` over `warningQueryRange(now, settings, candidate.takenAt)`, keyed on the range and the data version, not on each keystroke, and calls `warningsFor` on each render. `warningQueryRange` is 005's `dashboardQueryRange` widened to include the candidate's day, so editing a drink older than the 7-day lookback still finds that day's total.
- **PD3. `DrinkForm` renders the warnings.** It gains an optional `replacingId` prop and renders `<IntakeWarnings>` above the button or the large-amount check, with the candidate it already works out (amount and time, only when both are valid). The edit screen passes the drink's ID.
- **PD4. Announcements.** The visible warnings update at once. A polite live region holds the same text, updated about 1 second after the last change (a small debounce in the component, since the codebase has none). On native, `announce()` is called with that text, following `UndoBar`'s pattern. The live region is hidden visually, but not with `display: none` or zero opacity, which screen readers skip.
- **PD5. Log again checks before logging.** Today already holds a week of drinks (005's query). `logAgain` works out `warningsFor` with the copy at `Date.now()` from those rows, logs the copy, and passes `warningSummary(…)` as the Undo message's `detail`. If the rows aren't loaded yet, there's no warning line.
- **PD6. `UndoBar` keeps one message at a time.** `detail` is shown on a second line, announced with the text as one message, and keeps the message up for 10 seconds (`UNDO_WARNING_VISIBLE_MS`). The Undo button's label stays `Undo: <text>`, without the detail.
- **PD7. Times.** The sleep window and wake time use `formatMoment`, as 005 does, so "11:00 PM" matches the Today screen.

## Tasks

### T1. Domain

- **Goal:** rules W1–W6, the wording of behaviors 2, 3, 7, and 8, and the screen-reader text change.
- **Owns:**
  - `src/domain/dashboard.ts` and `src/domain/dashboard.test.ts`: export `sleepEstimate`, use the peak over the whole window before the window (W5), and change `describeForScreenReader` to "While you sleep, 11:00 PM to 7:00 AM, up to …".
  - `src/domain/warnings.ts` and `src/domain/warnings.test.ts`
  - `tooling/test-time-zones.js` (add `src/domain/warnings.test.ts`)
- **Contracts:** `src/domain/warnings.types.ts`, `src/domain/dashboard.types.ts`.
- **Done when:**
  - Acceptance criteria 1–7 and the domain part of 11 pass in domain tests, including in the six-time-zone run.
  - `warningText` and `warningSummary` produce the spec's wording, including "just above", "yesterday's", "that day's", and "until you wake".
  - Lint, type-check, and `pnpm test` pass.
- **Depends on:** the contracts.

### T2. Add and edit screens

- **Goal:** behaviors 1–6, 9, and 10, plus PD2–PD4.
- **Owns:**
  - `src/components/IntakeWarnings.tsx` (the component and `useIntakeWarnings`) and its native test
  - `src/components/DrinkForm.tsx` and its native test
  - `src/app/add.tsx`, `src/app/drink/[id].tsx`
  - `src/__tests__/add-drink.test.native.tsx`, `src/__tests__/edit-drink.test.native.tsx` (their storage mocks gain `useSettings`, `useDataVersion`, and `listInRange` as needed)
- **Contracts:** `src/domain/warnings.types.ts`, the T1 functions, `WarningIcon`, `useNow`, and the storage hooks.
- **Done when:**
  - Acceptance criteria 8 and 10 pass in component tests (fake timers for the debounce).
  - Warnings show the icon, the heading, the warning color, and the About link. No warning shows while the amount or time is invalid.
  - Editing passes the drink's ID, so criterion 7 holds on the screen.
  - Lint, type-check, its own tests, and `pnpm run build:web` pass.
- **Depends on:** T1.

### T3. Today and Log again

- **Goal:** behaviors 7 and 8, plus PD5 and PD6.
- **Owns:**
  - `src/components/DashboardSummary.tsx` and its native test (the "While you sleep" line)
  - `src/app/index.tsx` and `src/__tests__/index-screen.test.native.tsx`
  - `src/components/UndoBar.tsx` and its native test
- **Contracts:** the T1 functions, `UndoMessage.detail`.
- **Done when:**
  - Acceptance criteria 9 and the screen part of 11 pass in component tests.
  - A Log again with no warning behaves exactly as in 003c (the existing tests still pass unchanged).
  - Lint, type-check, its own tests, and `pnpm run build:web` pass.
- **Depends on:** T1.

## Integration and testing (orchestrator)

1. Review and commit each task. Then run lint, type-check, `pnpm test`, `pnpm run doctor`, and `pnpm run build:web`.
2. Mark 005's spec behavior 2 as revised by 006 (W5), with a link.
3. In Chrome:
   - Add a drink that crosses the threshold, then one that crosses the guideline, and check both warnings, their wording, and that "Log drink" works with one tap.
   - Edit a drink down, and check that the warning clears.
   - Log again past the guideline, and check the Undo line, the 10 seconds, and that Undo removes only the copy.
   - Check that Today's "While you sleep" line matches the warning's number.
   - Change the bedtime, threshold, and guideline in Settings, and check the warnings update without a reload (criterion 12).
   - Check the live region in the accessibility tree, and both themes.
4. A Safari and Firefox pass by the user.
5. Open the pull request against `main`.

## Risks

| Risk | What happens |
|---|---|
| T2 and T3 run in parallel, and a full test run fails on the other task's unfinished files (as in 005) | Each coder runs its own tests. The orchestrator runs the full suite once both are done. |
| The hidden live region is read twice, or not at all, by a screen reader | A component test checks it, and the browser's accessibility tree is checked. VoiceOver on iPhone waits for the iPhone phase. |
| Changing the Today line surprises the user after 005's verification | The spec states the change (behavior 8, D2), and the PR calls it out. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I–II | Read-only, through the existing repository. Nothing new is stored. |
| III | The wording and the measure follow the spec and its research. |
| IV | All the math and wording are in `src/domain`. The screens only render. One sleep estimate serves both Today and the warnings. |
| V | The same components on every platform, with the existing `announce` module for native. |
| VI | Every acceptance criterion is assigned to a task or the browser tests. |
| VII | No new dependencies. |
| VIII | Polite, debounced announcements, words plus an icon, and contrast already covered by the token tests. |
