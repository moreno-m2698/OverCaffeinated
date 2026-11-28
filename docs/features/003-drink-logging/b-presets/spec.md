# 003b Presets: spec

**Status:** Approved by the orchestrator (2026-11-28) · **Branch:** `feature/003b-presets` · **Part of:** [003 drink logging](../spec.md) ([plan](../plan.md#b-presets)) · **Research:** [003 research](../research.md), see [confirmed preset values](../research.md#preset-values-confirmed-from-usdas-dataset-files-2026-11-28)

## Summary

The built-in preset catalog, with its cited sources. It also covers:

- unit conversion and decimal input
- the logic behind the Recent section
- three shared pieces that 003c also uses:
  - the caffeine-amount input
  - the inline "Are you sure?" check for large amounts
  - the Undo message
- the My drinks screens, for adding, editing, and deleting the user's own presets and for hiding and showing built-in ones

This document covers only its part of the [feature spec](../spec.md). Where the two differ, the feature spec wins.

## Scope

From the [feature plan](../plan.md#b-presets):

- **Behaviors:** 16–23 and 25–27, plus the logic of behavior 7's Recent section. The Add drink screen itself is 003c.
- **Rules:** P1–P4 and L3.
- **Acceptance criteria:** 10–16, the preset part of 25, and 26–29 for the My drinks screens.

**Not in scope:** the Today, Add drink, and edit-drink screens (003c), and the storage notice (003c).

## Behavior

1. **Catalog.** `BUILTIN_PRESETS` holds the 10 presets in the feature spec's table, in that order. Values match [research](../research.md#preset-values-confirmed-from-usdas-dataset-files-2026-11-28), including cola 33 mg and diet cola 43 mg. Each has at least one `PresetSource`:
   - **United States Department of Agriculture (USDA) values:** kind `official`, with a `derivation` such as "40 mg per 100 g × 237 g (cup, 8 fl oz) = 94.8 mg".
   - **U.S. Food and Drug Administration (FDA) values (decaf and green tea):** kind `official`.
   - **Red Bull:** kind `manufacturer`.
2. **My drinks screen** (`/my-drinks`), with three sections:
   - **Your drinks:** the user's presets, in alphabetical order, each with "Edit" and "Delete" buttons. (Named "Your drinks" during browser testing, so the screen title "My drinks" isn't repeated.)
   - **Built-in:** the built-in presets in catalog order, each with "Source" and "Hide" buttons.
   - **Hidden:** shown only if something is hidden. Each has a "Show" button.

   An "Add a drink to My drinks" button sits at the top.
3. **Source view.** "Source" expands the preset's details in place: its serving, mg, and each source's publisher, title, access date, and derivation, plus an "Open source" link. The link opens the URL in a new browser tab on the web, or in the system browser on native.
4. **Add and edit a preset** (`/my-drinks/new` and `/my-drinks/[id]`):
   - Fields: a name (1–60 characters), an optional serving label (up to 40), and the caffeine-amount input.
   - "Save" stores the preset and returns to My drinks. It's enabled only when the fields are valid.
   - At 1,000 mg or more, "Save" first shows the large-amount check (behavior 8). Saving an edited preset never changes logged drinks (L3).
5. **Delete a preset.** The preset disappears from the list right away, and the Undo message appears. Undo restores it. There's no confirmation dialog.
6. **Hide and show** (feature behavior 27). "Hide" moves a built-in preset to Hidden right away. "Show" moves it back. Both survive a reload.
7. **Caffeine-amount input** (feature behaviors 18–21):
   - **Two modes, "Total" and "Volume × concentration",** switched with a two-button control that reports which mode is selected.
   - **Volume mode** shows a volume field and a concentration field, labeled per 100 mL or per fl oz to match the unit. The computed total shows live, for example "= 160 mg".
   - **Parent's value:** the component reports `null` to its parent while the input is invalid.
   - **Errors:** shown next to the field, in words.
8. **Large-amount check (shared).** An inline panel that replaces the action button. It reads "That's 1,200 mg in one drink. Are you sure?", with "Yes, save it" (or "Yes, log it", passed in by the caller) and "Go back". When it appears, keyboard focus moves to "Go back". It's never a browser dialog.
9. **Undo message (shared).** A bar at the bottom of the screen, with a message (for example "Deleted Morning brew") and an "Undo" button.
   - It stays at least 5 seconds. It's announced politely to screen readers once: through an `aria-live` region on the web, and through `AccessibilityInfo.announceForAccessibility` on native.
   - A new message replaces the old one. The old one's action can no longer be undone from the bar, but its data is only soft-deleted.

## Rules (specific to this subfeature)

- **B1. Units and rounding.**
  - Conversions use `ML_PER_US_FLOZ = 29.5735` (feature P3).
  - Stored values aren't rounded. Displayed totals are rounded to whole mg, and displayed volumes and concentrations to at most one decimal place.
  - When the unit is fl oz, a concentration entered per fl oz is stored per 100 mL as `perFlOz × 100 / 29.5735`.
- **B2. Decimal input** (feature behavior 21, feature plan PD3).
  - `parseDecimal(text, separator)` accepts digits with at most one decimal separator, which must be the locale's.
  - It rejects the other separator, thousands separators, signs, exponents, and empty text, and returns `null` for invalid input.
  - The locale's separator comes from `expo-localization`'s `decimalSeparator`, falling back to `Intl.NumberFormat().formatToParts(1.1)`.
- **B3. Volume unit from the device** (feature behavior 19, plan PD2).
  - `useVolumeUnit()` returns `floz` when `expo-localization` reports `measurementSystem === 'us'`. When `measurementSystem` is `null`, as it always is on the web, it uses the locale's `regionCode`: `US`, `LR`, or `MM` gives `floz`.
  - Anything else gives `ml`.
  - Feature 004 later replaces the function body to read the setting.
- **B4. Recent logic** (feature P4). `recentPresets(ids, all, hidden)`:
  - maps the IDs from `DrinkRepository.recentPresetIds(now − 30 days, 5)` to `Preset`s, keeping their order
  - skips IDs that are hidden, deleted (not in `all`), or unknown
  - returns at most `RECENT_LIMIT`
- **B5. Large amounts.** `LARGE_AMOUNT_MG = 1000`. `needsLargeAmountCheck(mg)` is `mg >= 1000`.

## Contracts

The feature spec's contracts for this part, unchanged:

- `src/domain/presets/types.ts` (already written)
- `BUILTIN_PRESETS`
- `VolumeUnit`, `ML_PER_US_FLOZ`, `toMl`, `fromMl`, `totalMg`
- `RECENT_DAYS`, `RECENT_LIMIT`, `recentPresets`
- `LARGE_AMOUNT_MG`, `needsLargeAmountCheck` (in `src/domain/drinks/today.ts`, which 003c later extends with `totalMgOf` and `toDoses`)
- `useVolumeUnit`
- `CaffeineAmount`, `CaffeineAmountInputProps`, and `CaffeineAmountInput`

Additions shared with 003c. These implement the feature plan's `LargeAmountCheck` and its decision PD5, the Undo message:

```ts
// src/domain/numbers.ts
export function parseDecimal(text: string, separator: '.' | ','): number | null; // B2
export function formatDecimal(value: number, separator: '.' | ',', maxFractionDigits: number): string;

// src/platform/locale.ts: one file, because expo-localization works on every platform
export function deviceLocale(): { measurementSystem: 'metric' | 'us' | 'uk' | null; regionCode: string | null; decimalSeparator: '.' | ',' };
export function useDecimalSeparator(): '.' | ',';

// src/platform/announce.ts (native: AccessibilityInfo) and src/platform/announce.web.ts (web: no-op;
// the Undo bar's aria-live region does the announcing)
export function announce(message: string): void;

// src/components/LargeAmountCheck.tsx
export interface LargeAmountCheckProps { caffeineMg: number; confirmLabel: string; onConfirm(): void; onCancel(): void }

// src/components/UndoBar.tsx
export interface UndoMessage { id: string; text: string; onUndo(): void }
export function UndoProvider(props: { children: ReactNode }): JSX.Element; // renders the bar
export function useUndo(): { show(message: Omit<UndoMessage, 'id'>): void };
```

Routes: `/my-drinks`, `/my-drinks/new`, `/my-drinks/[id]`.

## Platform behavior (Principle V)

| Platform | Behavior |
|---|---|
| Web | Full behavior. Source links open in a new tab. The unit comes from the locale's region (B3). The Undo bar announces itself through `aria-live`. |
| iPhone, Expo Go or native | The same screens. Source links open in the system browser. The unit comes from the device's measurement system. The Undo bar announces through `AccessibilityInfo`. Not tested until the iPhone phase. |
| Android | Same as iPhone. Not built yet. |

## Acceptance criteria

Each test names its feature criterion.

1. (Feature 10, P1) Every built-in preset has a unique identifier (ID), `caffeineMg` above 0, and at least one source with an `https` URL and an International Organization for Standardization (ISO) 8601 access date. Branded presets are `manufacturer`, and generic ones are `official`.
2. (Feature 11) A test checks the 10 values (95, 63, 127, 15, 47, 25, 33, 43, 80, 23) and recomputes each USDA value from its derivation's numbers.
3. (Feature 12) Adding, editing, deleting with Undo, and restoring a user preset work through the My drinks screens (native component tests) and in the browser.
4. (Feature 13, B1) 16 fl oz at 10 mg per fl oz shows "= 160 mg" and reports `{ mode: 'volume', volumeMl ≈ 473.18, mgPer100ml ≈ 33.81 }`. 250 mL at 32 mg per 100 mL shows "= 80 mg".
5. (Feature 14, L3) Editing, deleting, or hiding a preset leaves logged drinks unchanged. This is covered by 003a's repository tests, and rechecked in the browser.
6. (Feature 15, B4) The spec example: A today, B yesterday, A 2 days ago, and C 31 days ago gives Recent = A, B. Hidden, deleted, and unknown IDs are skipped. At most 5 appear.
7. (Feature 16) Hiding a built-in moves it to Hidden. Showing it puts it back. Both survive a reload (browser).
8. (Feature 25, preset part) Saving a 1,200 mg preset shows the check. "Go back" saves nothing, and "Yes, save it" saves. 999 mg saves directly. A 1,000 mg preset shows the check.
9. (B2) `parseDecimal`:
   - With `.`: "1.5" → 1.5, "1,5" → null, "1,000" → null, "" → null, "-1" → null, "1e3" → null.
   - With `,`: "1,5" → 1.5, "1.5" → null.
10. (B3) The device unit: `us` → floz; `metric` and `uk` → ml; `null` with region `US` → floz; `null` with `FR` or `null` → ml.
11. (Feature 26–29, for these screens)
    - Every input and button has a screen-reader label.
    - The mode control reports which mode is selected.
    - Errors are shown in words.
    - The Undo bar announces once.
    - Everything works with the keyboard alone on the web, including focus moving to "Go back".
    - Both themes pass Web Content Accessibility Guidelines (WCAG) AA contrast.

## Decisions

- **D1. Three shared components live here.** My drinks needs the amount input, the large-amount check, and Undo before 003c's screens exist, so 003b builds them, and 003c reuses them unchanged. This follows the feature plan's PD5 (an Undo message built in-house) and its `LargeAmountCheck` contract.
- **D2. Region fallback for units on the web (B3).** `US`, `LR` (Liberia), and `MM` (Myanmar) are the countries still using US customary units. Everyone else gets mL until feature 004 lets the user choose.
- **D3. Add and edit are their own routes.** Separate screens keep each one simple, work with the browser's back button, and match how 003c handles drinks (`/drink/[id]`).
- **D4. Opening source links.** Links open through React Native's `Linking.openURL`. On the web that opens a new tab, and on native the system browser. No extra package is needed.

## Constitution check

| Principle | How this spec complies |
|---|---|
| I. Local-first and private | Source links are plain links. Nothing is fetched, and presets are stored on the device. |
| II. Data survives | Soft deletes with Undo, and logged drinks are untouched by preset changes (L3). |
| III. Evidence-based and honest | Every value is confirmed from raw source data, cited in code and in the app, and the derivations are shown to the user. |
| IV. One source of truth | Units, decimals, Recent, and the large-amount threshold live once in `src/domain/`. Platform differences live in `src/platform/`. |
| V. Degrades gracefully | The platform table above. |
| VI. Rules, code, tests | B1–B5 and the feature rules, with tests for each criterion. |
| VII. Simple, standard, free | `expo-localization` and React Native's `Linking`. No component libraries. |
| VIII. Ready for the public | Labeled controls, errors in words, announcements, keyboard use, and contrast in both themes. |
