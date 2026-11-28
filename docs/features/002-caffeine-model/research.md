# 002 Caffeine model: research

Research for [spec.md](spec.md), on how caffeine is absorbed and eliminated, the doses that cause effects, and the guidance on sleep and daily intake. Three `researcher` subagents gathered it on 2026-11-27, and a fourth verified the key numbers against primary sources. The orchestrator reviewed it.

**Verification key**

- **Verified:** the number was read in the source itself (an abstract, the full text, or an official page).
- **Unverified:** the number was seen only in a search-result excerpt, because the source blocked automated reading. Unverified numbers are not used for any default in the spec. They are listed here so they can be checked by hand later.

Quotes came through a fetch tool that may paraphrase slightly. Exact wording is checked against the source before any quote appears in the app or the README (Principle III).

## 1. Elimination half-life

Half-life is the time it takes the body to clear half of the caffeine it has absorbed.

| Finding | Value | Source | Status |
|---|---|---|---|
| Average half-life after a single dose | 2.5–5 h | Lin et al. 2022, *Frontiers in Nutrition*: "The average half-life of caffeine after an acute consumption is 2.5–5 h." | Verified |
| Typical range between people | 2–12 h, on average 4–6 h | Southward et al. 2018, *Nutrients*: "the half-life of caffeine is 2–12 h and on average 4–6 h" | Verified |
| Typical half-life | 4–5 h | Thorn et al. 2012, PharmGKB summary: "Caffeine has a half-life of 4 to 5 h" | Verified |
| Non-smokers vs. smokers | 6.0 h vs. 3.5 h | Parsons & Neims 1978, *Clinical Pharmacology & Therapeutics*: "Mean caffeine t1/2 in smokers (3.5 hr) was shorter than that in the nonsmokers (6.0 hr)." | Verified |
| Non-smokers vs. smokers | 4.3 h vs. 3.0 h | Seng et al. 2009, *Journal of Clinical Pharmacy and Therapeutics*: "about 4.3 h in non-smokers and 3.0 h in smokers" | Verified |
| Oral contraceptive users vs. controls | 7.88 h vs. 5.37 h | Abernethy & Todd 1985, *European Journal of Clinical Pharmacology*: "mean 7.88 h vs 5.37 h in the controls" | Verified |
| Pregnancy | About 5 h in the first trimester, rising to about 18 h by week 38 | James 2020, *BMJ Evidence-Based Medicine* (narrative review) | Verified (secondary source) |
| Average adult | About 5 h, range 1.5–9.5 h | StatPearls "Caffeine"; Institute of Medicine (IOM) 2001 | **Unverified** (blocked) |
| Average adult | About 4 h, range 2–8 h | European Food Safety Authority (EFSA) explainer, 2015 | **Unverified** (unreadable PDF) |

Other factors: the CYP1A2 liver enzyme handles more than 95% of caffeine's primary metabolism (Thorn 2012, verified). Liver disease prolongs the half-life (Thorn 2012, verified, no number given). Genetic "slow metabolizers" have a longer half-life, but no source read gives hours per genotype (Southward 2018, verified).

## 2. Absorption

| Finding | Value | Source | Status |
|---|---|---|---|
| Oral bioavailability (the share of the caffeine swallowed that reaches the blood) | "essentially complete", F = 108.3 ± 3.6% | Blanchard & Sawers 1983, *European Journal of Clinical Pharmacology* (PubMed identifier (PMID) 6832208) | Verified |
| Time to peak plasma level | 29.8 ± 8.1 min | Blanchard & Sawers 1983 | Verified |
| Time to peak plasma level | "within about 40–60 min" | James 2020 | Verified (secondary source) |
| Absorption rate constant | 4.94 per hour | A physiologically based pharmacokinetic (PBPK) model table | **Unverified** |
| Chewing gum vs. coffee | No significant difference in absorption rate | A 2017 study | **Unverified** |

The bioavailability above 100% is a measurement artifact of the reference route. "Essentially complete" is the source's own reading.

## 3. Model form

- Seng et al. 2009, a population pharmacokinetic study in healthy adults: "The data were best described by a one-compartmental model with first-order absorption and first-order elimination." **Verified.**
- In a one-compartment model with first-order absorption and elimination, a single dose produces the standard Bateman curve. The equation in the spec is textbook pharmacokinetics, not a finding of any one paper.
- Known simplification (**unverified**): one older study reports that the elimination rate constant falls as the dose rises, while total clearance stays the same. The model ignores this.

## 4. Sleep

| Finding | Source | Status |
|---|---|---|
| "Caffeine consumption reduced total sleep time by 45 min and sleep efficiency by 7%" | Gardiner et al. 2023, *Sleep Medicine Reviews* (meta-analysis, PMID 36870101) | Verified |
| "To avoid reductions in total sleep time, coffee (107 mg per 250 mL) should be consumed at least 8.8 h prior to bedtime" and "a standard serve of pre-workout supplement (217.5 mg) should be consumed at least 13.2 h prior to bedtime" | Gardiner et al. 2023 | Verified |
| 400 mg taken 0, 3, or 6 hours before bedtime each disrupted sleep significantly compared with a placebo. At 6 hours, objective total sleep time fell by more than 1 hour. 12 participants. | Drake et al. 2013, *Journal of Clinical Sleep Medicine* | Verified |
| "Single doses of 100mg (about 1.4mg/kg bw) of caffeine may affect sleep duration and patterns in some adults, particularly when consumed close to bedtime" | EFSA caffeine topic page | Verified on the topic page; the 2015 opinion itself is unverified |

**No source gives a threshold in mg of caffeine remaining in the body at bedtime.** Every source measures the dose consumed and how long before bedtime it was taken. The spec turns the Gardiner coffee cutoff into a body-amount figure by running it through this model, and says so openly. See the spec's decision D5.

## 5. Effects while awake

| Finding | Source | Status |
|---|---|---|
| "Following low (∼40mg or ∼0.5mgkg-1) to moderate (∼300mg or 4mgkg-1) caffeine doses, alertness, vigilance, attention, …" improve | McLellan, Caldwell & Lieberman 2016, *Neuroscience & Biobehavioral Reviews* | Verified (the quote is truncated before the list ends) |
| "Excessive intake of caffeine is considered to be greater than 500–600 mg/day (8.3–10 mg/kg)" | National Academies of Sciences, Engineering, and Medicine (NASEM) 2014 workshop summary | Verified |
| 400–500 mg raises anxiety mainly in people who don't usually consume caffeine | EFSA slides, 2015 | **Unverified** |
| A dose of 75 mg per serving is required to make an "alertness" health claim | EFSA 2014 claim opinion | **Unverified** (and a labeling threshold, not an efficacy dose) |

All of these are **doses consumed**, not amounts remaining in the body. The spec's effect zones apply them to the body-amount scale as an approximation, and the app must disclose that.

## 6. Daily intake guidance

| Group | Guidance | Source | Status |
|---|---|---|---|
| Most healthy adults | "For most adults, the FDA has cited 400 milligrams a day" | U.S. Food and Drug Administration (FDA), "Spilling the Beans" | Verified |
| Healthy adults | "No more than 400 mg of caffeine per day" | Health Canada, 2017 | Verified |
| Healthy adults | "Intakes up to 400mg per day (about 5.7mg/kg bw per day)" | EFSA topic page | Verified on the topic page |
| Pregnant or breastfeeding people | "No more than 300 mg of caffeine per day" | Health Canada, 2017 | Verified |
| Pregnant people | Up to 200 mg per day does not raise safety concerns for the fetus | EFSA topic page | Verified on the topic page |
| Pregnant, trying to conceive, or breastfeeding | "we recommend talking to your health care provider" | FDA, "Spilling the Beans" | Verified |
| Moderate intake | "up to 400 mg/day" | NASEM 2014 | Verified |

## Planning research

Gathered on 2026-11-27 by a `researcher` subagent for [plan.md](plan.md). The orchestrator checked the key `Date` behaviors directly in Node.js 24 (V8).

### JavaScript `Date` across daylight saving changes

- Under ECMA-262's `UTC(t)` operation, a local time that occurs twice uses the offset from before the transition, which is the earlier instant. A skipped local time also uses the offset from before the gap, so the result lands after the gap, shifted by the gap's length. Temporal's default `compatible` disambiguation gives the same results.
- Checked in Node.js 24.14 (V8):
  - In `America/New_York`, `new Date(2026, 2, 8, 2, 30)` gives 03:30 EDT, and `new Date(2026, 10, 1, 1, 30)` gives the first (EDT) 01:30. 2026-03-08 is 23 hours long.
  - In `America/Santiago`, `new Date(2026, 8, 6)` gives 01:00, because midnight is skipped. 2026-09-06 is 23 hours long, and 2026-04-04 is 25 hours long.
  - In `Australia/Lord_Howe`, `new Date(2026, 9, 4, 2, 10)` gives 02:40, after the 30-minute gap.
- Older bug reports (Firefox bug 1317364 and WebKit bug 130967, from 2014–2016) show that engines once disagreed about skipped times. Current Firefox, Safari (JavaScriptCore), and Hermes behavior is **unverified**.

### Test time zones and their 2026 changes

| Zone | Change | Source |
|---|---|---|
| `America/New_York` | Starts 2026-03-08 02:00 → 03:00. Ends 2026-11-01 02:00 → 01:00. | tz database `Rule US` |
| `Europe/London` | Starts 2026-03-29 01:00 → 02:00. Ends 2026-10-25 02:00 → 01:00. | timeanddate.com |
| `Australia/Sydney` | Ends 2026-04-05 03:00 → 02:00. Starts 2026-10-04 02:00 → 03:00. | timeanddate.com |
| `Australia/Lord_Howe` | Ends 2026-04-05 02:00 → 01:30. Starts 2026-10-04 02:00 → 02:30 (30-minute shift). | tz database `Rule LH`, timeanddate.com |
| `America/Santiago` | Starts 2026-09-06 00:00 → 01:00 (midnight skipped). Ends 2026-04-05 00:00 → 2026-04-04 23:00. | tz database `Rule Chile`, timeanddate.com |
| `Asia/Tokyo` | No daylight saving (control). | Well known. **Unverified** in this research. |

Cuba (`America/Havana`) reportedly cancelled its 2026-11-01 change at short notice, and Beirut's 2026 dates were preliminary. Neither zone is used in tests.

### Setting the time zone in tests

- Node.js applies `process.env.TZ = ...` at runtime from v13 (POSIX) and v16.2 (Windows).
- Jest sandboxes `process.env` inside test files, so a test can't change the zone (Jest issue 9856). The zone has to be set before the workers start, either in `globalSetup` or in the environment of the process that runs Jest. Whether workers inherit a value set in `globalSetup` is **unverified**. A sentinel test catches a wrong zone.
- `TZ=... jest` in an npm script doesn't work on Windows. Spawning Jest from a small Node.js script, with `TZ` in the child's environment, works everywhere without a dependency.

### Hermes and Temporal

- Hermes caches local time-zone offsets. PR 1693 (merged 2025-06-11) re-checks the cache only on a cache miss, so a clock change while the app is open could leave a stale offset. This matters for the iPhone phase, not the web.
- Hermes supports `Intl.DateTimeFormat`, but its `resolvedOptions()` fields have open issues. The domain code relies only on `Date`'s local getters (rule T2).
- Temporal is Stage 4 and ships in Firefox 139, Chrome 144, and Node.js 26. It isn't in Node.js 24 (checked: `typeof Temporal` is `undefined`), Safari, or Hermes, so the code doesn't use it.

### Numerical note

With `kₐ = 5` per hour and `kₑ` at most `ln 2 / 3.5` per hour, `kₐ − kₑ` is at least 4.80 per hour. The formula has no cancellation problem. The peak times (40.3, 44.3, and 49.5 minutes) and the 107 mg check (32.49 mg) were recomputed by hand and match the spec.

## Sources

All accessed 2026-11-27.

- Lin Y-S et al. 2022, *Frontiers in Nutrition*: https://pmc.ncbi.nlm.nih.gov/articles/PMC8849224
- Southward K et al. 2018, *Nutrients*, doi:10.3390/nu10101352: https://pmc.ncbi.nlm.nih.gov/articles/PMC6213712
- Thorn CF et al. 2012, PharmGKB summary, caffeine pathway: https://pmc.ncbi.nlm.nih.gov/articles/PMC3381939
- Parsons WD, Neims AH 1978, *Clin Pharmacol Ther*, PMID 657717 (abstract via Europe PubMed Central (Europe PMC)): https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TITLE:%22caffeine%20clearance%22%20AND%20(TITLE:%22oral%20contraceptives%22%20OR%20TITLE:%22smoking%22)&resultType=core&format=json&pageSize=15
- Abernethy DR, Todd EL 1985, *Eur J Clin Pharmacol*, PMID 4029248 (abstract via Europe PMC): same search URL as Parsons & Neims above
- Seng KY et al. 2009, *J Clin Pharm Ther* 34(1):103–114, PMID 19125908: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:19125908%20AND%20SRC:MED&resultType=core&format=json
- Blanchard J, Sawers SJ 1983, *Eur J Clin Pharmacol* 24:93–98, PMID 6832208: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=%22absolute%20bioavailability%20of%20caffeine%20in%20man%22&resultType=core&format=json
- James JE 2020, *BMJ Evidence-Based Medicine*, doi:10.1136/bmjebm-2020-111432: https://pmc.ncbi.nlm.nih.gov/articles/PMC8165152
- Gardiner C et al. 2023, *Sleep Medicine Reviews* 69:101764, PMID 36870101: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:36870101%20AND%20SRC:MED&resultType=core&format=json
- Drake C et al. 2013, *J Clin Sleep Med*: https://pmc.ncbi.nlm.nih.gov/articles/PMC3805807
- McLellan TM, Caldwell JA, Lieberman HR 2016, *Neurosci Biobehav Rev* 71:294–312, PMID 27612937: https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:27612937%20AND%20SRC:MED&resultType=core&format=json
- NASEM 2014, *Caffeine in Food and Dietary Supplements: Examining Safety: Workshop Summary*: https://www.nationalacademies.org/read/18607/chapter/2
- FDA, "Spilling the Beans: How Much Caffeine Is Too Much?" (content current as of 2024-08-28): https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much
- Health Canada, "Health Canada is advising Canadians about safe levels of caffeine consumption" (2017): https://recalls-rappels.canada.ca/en/alert-recall/health-canada-advising-canadians-about-safe-levels-caffeine-consumption
- EFSA, caffeine topic page: https://www.efsa.europa.eu/en/topics/topic/caffeine
- Unverified, blocked during research: StatPearls "Caffeine" (https://www.ncbi.nlm.nih.gov/books/NBK519490/), IOM 2001 (https://nap.nationalacademies.org/read/10219), EFSA 2015 opinion (https://www.efsa.europa.eu/en/efsajournal/pub/4102), EFSA explainer (https://www.efsa.europa.eu/sites/default/files/corporate_publications/files/efsaexplainscaffeine150527.pdf)
- ECMA-262, dates and the `UTC(t)` operation: https://tc39.es/ecma262/multipage/numbers-and-dates.html
- MDN, `Temporal.ZonedDateTime.from` (disambiguation): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime/from
- Temporal proposal: https://github.com/tc39/proposal-temporal
- Node.js 26 release (Temporal): https://nodejs.org/en/blog/release/v26.0.0
- Node.js `TZ` environment variable: https://nodejs.org/docs/latest-v24.x/api/cli.html#tz
- Jest issue 9856 (`process.env.TZ` in tests): https://github.com/jestjs/jest/issues/9856
- Jest `globalSetup`: https://jestjs.io/docs/configuration#globalsetup-string
- Hermes PR 1693 (time-zone cache): https://github.com/facebook/hermes/pull/1693
- Hermes `Intl` support: https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md
- Firefox bug 1317364: https://bugzilla.mozilla.org/show_bug.cgi?id=1317364
- WebKit bug 130967: https://bugs.webkit.org/show_bug.cgi?id=130967
- tz database, North America: https://raw.githubusercontent.com/eggert/tz/main/northamerica
- tz database, South America: https://raw.githubusercontent.com/eggert/tz/main/southamerica
- tz database, Australasia: https://raw.githubusercontent.com/eggert/tz/main/australasia
- timeanddate.com, Santiago 2026: https://www.timeanddate.com/time/change/chile/santiago?year=2026
- timeanddate.com, London 2026: https://www.timeanddate.com/time/change/uk/london?year=2026
- timeanddate.com, Sydney 2026: https://www.timeanddate.com/time/change/australia/sydney?year=2026
- timeanddate.com, Lord Howe 2026: https://www.timeanddate.com/time/change/australia/lord-howe?year=2026
