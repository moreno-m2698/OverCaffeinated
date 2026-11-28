# 003c Logging screens: spec

**Status:** Approved by the orchestrator (2026-11-28) · **Branch:** `feature/003c-logging-screens` · **Part of:** [003 drink logging](../spec.md) ([plan](../plan.md#c-logging-screens)) · **Builds on:** [003a](../a-drink-storage/spec.md), [003b](../b-presets/spec.md)

## Summary

The screens used every day:

- **Today**, with today's drinks and total, "Log again", delete with Undo, and the storage notice
- **Add drink**, with Recent, My drinks, built-in presets, search, and custom drinks
- **Edit drink**

It also covers the platform time field. It replaces 003a's temporary test button. This document covers only its part of the [feature spec](../spec.md). Where the two differ, the feature spec wins.

## Scope

From the [feature plan](../plan.md#c-logging-screens):

- **Behaviors:** 1–15 and 29. The large-amount check from behavior 13 is reused from 003b.
- **Rules:** L1 and L2.
- **Acceptance criteria:** 17–25 and 31, plus 26–29 for these screens.

## Behavior

1. **Today** (`/`).
   - A heading "Today" (header role). Under it, the total, "Today: 205 mg", and the line "Caffeine estimates only. Not medical advice."
   - Buttons: "Add drink" (primary) and "My drinks".
   - Then the storage notice, when it applies (feature behavior 29), then today's drinks, newest first.
   - With no drinks today, it says "Nothing logged today. Tap Add drink to log one."
2. **A drink row.**
   - Shows the time (in the device's 12- or 24-hour format), the name, the serving label if any, and the mg, rounded to whole mg.
   - The row's text is one screen-reader sentence, for example "Brewed coffee, 8 fl oz (237 mL), 95 milligrams, 9:15 AM".
   - Visible buttons, each labeled with the drink's name: "Log again", "Edit", and "Delete" (feature plan PD6).
3. **Log again** (feature behavior 4). Logs a copy now, then shows the Undo message "Logged Brewed coffee again". Undo soft-deletes the copy.
4. **Delete.** The drink is soft-deleted right away, and the Undo message "Deleted Brewed coffee" appears. Undo restores it. There's no confirmation dialog.
5. **Midnight.** At local midnight, or the next first moment of the day ([002 T3](../../002-caffeine-model/spec.md#time)), the list and total switch to the new day without a reload. They also re-check when the app becomes visible again.
6. **Add drink** (`/add`, feature behaviors 7–12).
   - A search field ("Search drinks"), then the sections: **Recent** (from 003b's `recentPresets`), **Your drinks**, and **Built-in** (without hidden ones).
   - The search filters every section by name, ignoring case. A "Custom drink" button is at the top.
   - Choosing a preset opens the drink form, pre-filled with the preset's name, serving label, and amount. The `presetId` is kept, even if the user changes the amount.
7. **Drink form** (shared by add and edit).
   - Fields: Name (1–60 characters), the amount input from 003b, and the time field (behavior 9). A preset drink also shows its serving label as text.
   - A custom drink also gets a "Save to My drinks" switch, off by default (feature behavior 10).
   - "Log drink" (on edit, "Save") is enabled when the fields are valid.
   - At 1,000 mg or more, 003b's large-amount check replaces the button, with "Yes, log it" (on edit, "Yes, save it").
   - After saving, the screen returns to Today.
8. **Edit drink** (`/drink/[id]`, feature behaviors 14–15).
   - The drink form, pre-filled. A volume-mode drink opens in volume mode. Saving calls `update`.
   - A "Delete" button soft-deletes the drink, shows Undo, and returns to Today.
   - An unknown or deleted identifier (ID) shows "This drink no longer exists." with a link to Today.
9. **Time field** (feature rule L2).
   - The default is now.
   - **Range:** from the first moment of yesterday to 1 minute from now (feature D12, revised). Outside that range, an inline message: "Pick a time today or yesterday" or "That time is in the future".
   - **Web:** a "Day" choice (Today or Yesterday) plus an HTML `<input type="time">`. Both have visible labels.
   - **Native:** Expo's documented `@expo/ui` date-time picker.
   - Both report epoch ms.
10. **Storage notice** (feature behavior 29, web only).
    - Shown on Today when `usePersistentStorage().status === 'denied'`, at least one drink is logged (ever, not just today), and it hasn't been dismissed.
    - Text: "Your browser hasn't agreed to keep OverCaffeinated's data permanently, so it could clear your data if your device runs low on space." Buttons: "Ask again" and "Dismiss".
    - It never blocks anything.
11. **Test button removed.** 003a's development-only test button is removed from the home screen.

## Rules (specific to this subfeature)

- **C1. Day and totals come from the domain** (feature L1). "Today" is `dayContaining(now)`, and the total is `totalMgOf` of `listInRange(today)`. Screens do no date arithmetic.
- **C2. Time limits are one function.** `loggedTimeError(at, now): 'too-early' | 'in-future' | null` in `src/domain/drinks/time.ts` decides the limits for the form and the field. Too early means `at` is before the start of yesterday (`earliestLoggedTime(now)`, the first moment of the calendar day before `dayContaining(now)`). In the future means `at > now + 1 min`. (Revised 2026-11-28, feature D12.)
- **C2a. Editing older drinks.** On the edit screen, the time limits in C2 apply only when the user changes the time. A drink logged more than 24 hours ago keeps its original time when only its name or amount is edited. On the web, the Day choice then shows that drink's own date as a third option, so the original date is visible and kept. (Added during T1 review, approved by the orchestrator, 2026-11-28.)
- **C3. Re-querying.** Screens re-query when `useDataVersion()` changes, when the day changes, and when the app becomes visible.
- **C4. "Ever logged" check.** The storage notice needs to know whether any drink is logged. It reads the provider's record of whether the log was non-empty, so it doesn't load every drink a second time. 003a's provider tracks this for the first-drink request. This subfeature exposes it as read-only `hasDrinks` on `usePersistentStorage`, which is the only change to 003a's file. The user approved this contract addition on 2026-11-28.

## Contracts

The feature spec's contracts for this part: `TimeFieldProps` and its native and web adapters, `totalMgOf`, and `toDoses` (in `src/domain/drinks/today.ts`, next to 003b's large-amount check). Routes `/`, `/add`, and `/drink/[id]`. The ones added here:

```ts
// src/domain/drinks/time.ts
export function earliestLoggedTime(now: EpochMs): EpochMs; // first moment of yesterday (replaces BACKDATE_LIMIT_MS)
export const FUTURE_TOLERANCE_MS = 60 * 1000;
export function loggedTimeError(at: EpochMs, now: EpochMs): 'too-early' | 'in-future' | null; // C2

// src/components/useToday.ts
export function useToday(): TimeRange; // dayContaining(now); updates at the next day start and when the app becomes visible (C3)

// usePersistentStorage() in 003a gains: hasDrinks: boolean (C4)
```

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Full behavior. The time field is a Day choice plus `<input type="time">`. The storage notice can appear. |
| iPhone, Expo Go or native | The same screens, with `@expo/ui`'s date-time picker. The storage notice never appears, because the status is `unsupported`. Not tested until the iPhone phase. |
| Android | Same as iPhone. Not built yet. |

## Acceptance criteria

Each test names its feature criterion.

1. (Feature 17) In the browser, log a built-in preset, a user preset, a custom drink in total mode, and a custom drink in volume mode. All four appear on Today with the right mg, and the total is right.
2. (Feature 18) A custom drink with "Save to My drinks" turned on also appears in My drinks.
3. (Feature 19) Changing a preset-based drink's amount before logging leaves the preset unchanged.
4. (Feature 20, C2) 2 hours ago is accepted. 5 minutes ahead is rejected with its message. Yesterday at the same time of day, and yesterday at 00:00, are accepted. The day before yesterday at 23:59 is rejected with "Pick a time today or yesterday". `loggedTimeError` and `earliestLoggedTime` are tested at each boundary, including a time zone with a skipped midnight.
5. (Feature 21, C1) A drink at 23:50 yesterday isn't in today's total. With a fake clock, Today moves to the new day at midnight.
6. (Feature 22) Editing a drink's time or amount updates Today and the total. Deleting removes it, and Undo restores it.
7. (Feature 23) Reloading keeps everything.
8. (Feature 24) "Log again" on a volume-mode drink from yesterday logs a copy now with the same values. Undo removes only the copy.
9. (Feature 25) A 1,200 mg custom drink shows the check. "Go back" saves nothing, and "Yes, log it" saves. 999 mg logs directly. Editing a drink to 1,000 mg shows the check. No browser dialog ever opens.
10. (Feature 31) The notice shows when the status is `denied` and a drink is logged. It's hidden when the status is `granted`, `unsupported`, or `null`, when nothing is logged, or after "Dismiss", which survives a reload. "Ask again" calls `request()`. Logging works while the notice shows.
11. (Feature 26–29)
    - Row sentences as in behavior 2.
    - Every control is labeled.
    - Everything works with the keyboard alone on the web, including the time field.
    - Both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.
    - It works at 390 px wide.
12. 003a's test button is gone.

## Decisions

- **D1. A Day choice plus a time input on the web.** The spec's original approach: `<input type="time">` can't cross midnight on its own. `datetime-local` would be one control, but it would show a full date picker for a choice that's only ever today or yesterday.
- **D2. Expo's `@expo/ui` picker on native.** It's the picker Expo documents (feature plan PD4). It has no web version, so the web adapter doesn't use it.
- **D3. Recent shows only presets.** Custom drinks that weren't saved as presets aren't in Recent (feature P4). "Log again" on Today covers repeating them.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I–II | On the device only. Deletes are soft, with Undo. Logged drinks keep their values when presets change. |
| III | The disclaimer line is on Today. Amounts are shown in whole mg. |
| IV | Day bounds, totals, and time limits are domain functions (C1, C2). The platform difference is isolated in the time field. |
| V | The platform table above. The notice is web only, because native storage is already permanent. |
| VI | Each behavior and criterion is tested. |
| VII | Expo's documented picker, the browser's own time input, and no new libraries beyond `@expo/ui`. |
| VIII | Row sentences, labels, keyboard use, contrast, and phone width. |
