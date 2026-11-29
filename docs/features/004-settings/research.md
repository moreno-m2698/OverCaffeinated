# 004 Settings: research

**Status:** Planning research, gathered 2026-11-29 by `researcher` subagents and reviewed by the orchestrator · **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

## Existing code

| Area | Finding | Used by |
|---|---|---|
| Storage provider (`src/data/StorageProvider.tsx`) | Startup runs in one async block: `openWithRetry`, then `migrate`, then `createRepositories`, then `ready`. A settings read fits after `migrate` and before `ready`. A failed read lands in the existing catch, which shows the error screen (G5). | T2 |
| Data version | `commitWrite` in `repositoryHelpers.ts` always calls `onWrite`, which bumps `dataVersion` ([003a A4](../003-drink-logging/a-drink-storage/spec.md#rules-specific-to-this-subfeature)). Settings must bypass it to meet G5. | PD2 |
| Transactions | `SqlDatabase.transaction(fn)` exists, so `confirmSleep` can write two rows atomically. A transaction must not be opened inside another, because the test adapter deadlocks. | T2 |
| Upsert | Nothing in the codebase uses `ON CONFLICT … DO UPDATE` yet. | PD3 |
| Migration tests (`migrations.test.node.ts`) | The from-version loop already covers versions 0–2 once migration 3 exists. Three things will break or fall short: the failing-migration test injects version 3, two assertions hardcode `2`, and only drinks are seeded. | T2 |
| `useVolumeUnit` | `volumeUnitFor(locale)` is pure and stays. Callers: `DrinkForm`, `PresetForm`. Several screen tests mock it or mock `@/data/StorageProvider` with a factory. | T2 (G4) |
| Today (`src/app/index.tsx`) | The buttons use a local `ActionButton` inside `styles.actions`, and the screen is a `ScrollView`. There's no header bar. | T4 |
| Radio pattern | `CaffeineAmountInput` uses `radiogroup`, `radio`, `accessibilityState`, and an explicit `aria-checked` for react-native-web. | PD9 |
| Steppers | None exist yet. | PD8 |
| Announcements | `announce()` is a no-op on the web, so live regions carry messages there. | PD10 |
| `TimeField` | The web file renders React DOM inputs with `useId` and `<label htmlFor>`, keeping a draft separate from the value. The native file is the only importer of `@expo/ui`. | T3 |
| 002 domain | `PROFILES`, `ABSORPTION_RATE_PER_HOUR`, `DEFAULT_*` constants, `SLEEP_MINUTES`, and `previewWakeTime` all exist. The checks in `sleep.ts` are private. There's no time-to-peak function and no clock-time formatter. | T1 (PD4–PD6) |
| Lint boundaries | `src/domain` can't import React, Expo, or other layers. `src/data` can't import `app` or `components`. `src/platform` only has the async-storage rules. | all |
| Test projects | `*.test.ts` runs everywhere, `*.test.native.tsx` on iOS and Android, `*.test.node.ts` on Node only (the only place `node:sqlite` loads). | all |

## Library behavior

- **`@expo/ui` `DateTimePicker`** (installed 58.0.30, `build/community/datetime-picker/types.d.ts`):
  - It supports `mode: 'date' | 'time' | 'datetime'`, so a time-only picker is available.
  - It has no minute-interval prop. The props `minuteInterval`, `minutesInterval`, and `minuteStep` don't appear anywhere in the build. Native 5-minute steps therefore rely on G7 rounding (PD7).
  - The web build is a stub that returns `null`.
- **`<input type="time" step="300">`:**
  - According to [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time), `step` is given in seconds. The value is always `HH:mm` in 24-hour form. When a value doesn't fit the step, the browser "may round to the nearest valid value".
  - The [HTML standard](https://html.spec.whatwg.org/multipage/input.html) also makes rounding optional and doesn't require the picker to honor `step`.
  - **Per-browser behavior is unverified.** [WebKit bug 215090](https://bugs.webkit.org/show_bug.cgi?id=215090) asks Mobile Safari to honor `step`, and one forum report says Firefox ignores it. G7 rounding covers every case. The user's Safari and Firefox pass checks it.

## Sources for the About page

The record details below come from the National Center for Biotechnology Information (NCBI) E-utilities records for each PubMed ID (PMID). Those are the same records PubMed displays. PubMed's pages blocked the automated fetch, so the orchestrator opens each link once in a browser during integration.

| Use | Source | Stable link | DOI | Status |
|---|---|---|---|---|
| Smoking speeds clearance; 3.5 h vs 6.0 h half-life (`faster`) | Parsons & Neims 1978, "Effect of smoking on caffeine clearance." *Clin Pharmacol Ther* 24(1):40–45 | https://pubmed.ncbi.nlm.nih.gov/657717/ | 10.1002/cpt197824140 | Verified (record and abstract) |
| Oral contraceptives slow clearance (`slower`) | Abernethy & Todd 1985, "Impairment of caffeine clearance by chronic use of low-dose oestrogen-containing oral contraceptives." *Eur J Clin Pharmacol* 28(4):425–428 | https://pubmed.ncbi.nlm.nih.gov/4029248/ | 10.1007/BF00544361 | Verified |
| Another medication slows clearance (behavior 2) | Culm-Merdek et al. 2005, "Fluvoxamine impairs single-dose caffeine clearance without altering caffeine pharmacodynamics." *Br J Clin Pharmacol* | https://pubmed.ncbi.nlm.nih.gov/16236038/ | 10.1111/j.1365-2125.2005.02467.x | Verified. A small study (7 subjects), so the wording stays general. |
| Another medication (backup) | Staib et al. 1987, "Interaction between quinolones and caffeine." *Drugs* | https://pubmed.ncbi.nlm.nih.gov/3481318/ | 10.2165/00003495-198700341-00035 | Verified |
| Absorption is essentially complete | Blanchard & Sawers 1983, "The absolute bioavailability of caffeine in man." *Eur J Clin Pharmacol* 24(1):93–98 | https://pubmed.ncbi.nlm.nih.gov/6832208/ | 10.1007/BF00613933 | Verified |
| Model fit (one compartment) | Seng et al. 2009, "Population pharmacokinetics of caffeine in healthy male adults using mixed-effects models." *J Clin Pharm Ther* 34(1):103–114 | https://pubmed.ncbi.nlm.nih.gov/19125908/ | 10.1111/j.1365-2710.2008.00976.x | Verified |
| 8.8 h cutoff for 107 mg (sleep default) | Gardiner et al. 2023, "The effect of caffeine on subsequent sleep: A systematic review and meta-analysis." *Sleep Med Rev* 69:101764 | https://pubmed.ncbi.nlm.nih.gov/36870101/ | 10.1016/j.smrv.2023.101764 | Verified |
| Effect-zone doses | McLellan, Caldwell & Lieberman 2016, "A review of caffeine's effects on cognitive, physical and occupational performance." *Neurosci Biobehav Rev* 71:294–312 | https://pubmed.ncbi.nlm.nih.gov/27612937/ | 10.1016/j.neubiorev.2016.09.001 | Verified |
| Half-life ranges | Lin et al. 2022 · Southward et al. 2018 · Thorn et al. 2012 | [PMC8849224](https://pmc.ncbi.nlm.nih.gov/articles/PMC8849224) · [PMC6213712](https://pmc.ncbi.nlm.nih.gov/articles/PMC6213712) · [PMC3381939](https://pmc.ncbi.nlm.nih.gov/articles/PMC3381939) | | Verified in [002 research](../002-caffeine-model/research.md) |
| Peak within about 40–60 minutes; pregnancy half-life | James 2020, *BMJ Evidence-Based Medicine* | [PMC8165152](https://pmc.ncbi.nlm.nih.gov/articles/PMC8165152) | 10.1136/bmjebm-2020-111432 | Verified in 002 research |
| 400 mg a day; talk to a provider if pregnant or breastfeeding | FDA, "Spilling the Beans" | already in `builtin.ts` as `FDA_SPILLING_THE_BEANS` | | Verified |
| 400 mg (adults), 300 mg (pregnancy) | Health Canada 2017 | [recalls-rappels.canada.ca](https://recalls-rappels.canada.ca/en/alert-recall/health-canada-advising-canadians-about-safe-levels-caffeine-consumption) | | Verified in 002 research |
| 400 mg (adults), 200 mg (pregnancy) | European Food Safety Authority (EFSA) caffeine topic page | [efsa.europa.eu](https://www.efsa.europa.eu/en/topics/topic/caffeine) | | Verified in 002 research |
| More than 500–600 mg a day is "excessive" | National Academies of Sciences, Engineering, and Medicine (NASEM) 2014 workshop summary | [nationalacademies.org](https://www.nationalacademies.org/read/18607/chapter/2) | | Verified in 002 research |

**Notes:**

- **Unverified sources stay out.** StatPearls, the Institute of Medicine (IOM) 2001 report, the EFSA 2015 opinion, and the EFSA explainer PDF were never verified in 002, so the page doesn't cite them for numbers.
- **The medication sentence.** Thorn 2012 doesn't name a drug that slows clearance, so it isn't cited alone for that claim. "Some medications (including oral contraceptives)" is supported by Abernethy & Todd plus Culm-Merdek.
- **Pregnancy limits differ by health body.** They're shown attributed (Health Canada 300 mg, EFSA 200 mg), next to the FDA's advice to talk to a provider ([002 D9](../002-caffeine-model/spec.md#decisions)).
- **Time to peak.** Computed from the model, it's 40.3 minutes (`faster`), 44.3 (`average`), and 49.5 (`slower`). That's inside the cited 40–60 minute window (PD4).
