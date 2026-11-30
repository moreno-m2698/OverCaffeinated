# 006 Intake warnings: research

**Gathered:** 2026-11-30 by `researcher` subagents, reviewed by the orchestrator.

## Does caffeine mainly delay sleep, or does it also lower sleep quality?

The user asked for this research to choose what the sleep warning measures: the amount in the body at the moment of bedtime, or the highest amount during the sleep window. The two differ only for drinks in the last ~45 minutes before bed, which are still being absorbed. For example, a 47 mg tea at 10:45 PM gives about 33 mg at 11 PM and about 42 mg at its peak just after.

**Answer.** Caffeine does both. It delays falling asleep a little, but its larger effects are during the night: less total sleep, lower sleep efficiency, more time awake after falling asleep, and less deep sleep. One study links the loss of deep-sleep brain activity to the caffeine level in the blood *during* sleep. So caffeine present while asleep matters, not only the amount at bedtime. That supports measuring the peak during the sleep window (decision D2). No study compares a short absorption peak with a lower, steadier level, so the peak is the cautious choice, not a proven one.

### Sources

| Source | What it found | How it was read |
|---|---|---|
| Gardiner et al. 2023, *Sleep Medicine Reviews* 69:101764, [doi:10.1016/j.smrv.2023.101764](https://doi.org/10.1016/j.smrv.2023.101764) | Meta-analysis of 24 studies. Caffeine cut total sleep time (TST) by 45 min and sleep efficiency by 7%, and added 12 min of wake after sleep onset (WASO). Deep sleep (N3/N4) fell by 11.4 min. Time to fall asleep rose by only 9 min. A 107 mg coffee should be taken at least 8.8 hours before bed to avoid losing sleep time. | Summary only (full text paywalled) |
| Drake et al. 2013, *Journal of Clinical Sleep Medicine*, [PMC3805807](https://pmc.ncbi.nlm.nih.gov/articles/PMC3805807/) | 12 normal sleepers, 400 mg taken 0, 3, or 6 hours before bed. Total sleep fell by over an hour at every timing, including 6 hours before bed. The delay in falling asleep was significant only at 3 hours. Deep sleep fell at 0 and 6 hours. | Full text |
| Irish et al. 2015, *Sleep Medicine Reviews*, [PMC4400203](https://pmc.ncbi.nlm.nih.gov/articles/PMC4400203/) | Review. Bedtime doses reduce total sleep and efficiency. Effects depend on dose and timing. | Full text |
| Baur, Dornbierer & Landolt 2024, *Journal of Sleep Research* 33:e14140 | 160 mg at bedtime, with blood levels measured during sleep. Deep-sleep (delta) activity fell once blood caffeine rose above a threshold. | Abstract and preprint only |
| Landolt et al. 1995, *Neuropsychopharmacology* 12(3):229–238 | Caffeine lowered slow-wave (deep-sleep) brain activity during the night. | Abstract only |
| Clark & Landolt 2017, *Sleep Medicine Reviews* 31:70–78 | Review. Longer time to fall asleep, shorter sleep, lower efficiency, worse self-rated sleep. Older adults may be more sensitive. | Abstract only |
| Weibel et al. 2021, *Journal of Biological Rhythms*, [PMC8276335](https://pmc.ncbi.nlm.nih.gov/articles/PMC8276335/) | Heavy daily users (about 478 mg/day) showed little change in deep sleep. Tolerance may soften the effect. | Full text |

### Limits

- Most studies use high doses and young men.
- Several sources were read at abstract level only. Each one's row above says how it was read.
- These sources inform the warning's design only. The app's estimates and thresholds still come from the 002 model and the user's settings, and the warning says it's an estimate.

## Existing code the plan builds on

- **Drink form** (`src/components/DrinkForm.tsx`): shared by add and edit. It already works out the amount (`totalOf`) and checks the time (`loggedTimeError`). The large-amount check replaces the button at 1,000 mg. It has no drink ID, so editing needs one passed in. The add screen reads no drinks or settings today.
- **Log again** (`src/app/index.tsx`): logs a copy at `Date.now()` and shows "Logged <name> again" through `useUndo().show`. Today already loads a week of drinks with `dashboardQueryRange`, which covers the copy's checks.
- **Undo bar** (`src/components/UndoBar.tsx`): one message at a time, visible 6 seconds, in an always-mounted polite live region. `announce()` is a no-op on the web (the live region speaks) and uses `AccessibilityInfo` on native.
- **Sleep estimate** (`src/domain/dashboard.ts`): `sleepSummary` is private. Before the window it uses `amountAt` at bedtime, and inside it `peakIn` for the rest of the window. 006 changes the first case (W5) and exports it.
- **Tests:** the add and edit screen tests mock the storage hooks without `useSettings`, so they gain it. `tooling/test-time-zones.js` runs `src/domain/time` and the dashboard tests in six zones.
- **No debounce helper** exists in `src/`.
