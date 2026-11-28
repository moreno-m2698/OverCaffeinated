# 002 Caffeine model: plan

**Status:** Approved by the user (2026-11-27) · **Spec:** [spec.md](spec.md) (approved 2026-11-27, revised with decision D11) · **Research:** [research.md](research.md), see [Planning research](research.md#planning-research)

## Approach

This feature is pure TypeScript in `src/domain/`, with no screens. It splits cleanly in two:

- **T1, the caffeine model:** absorption, elimination, the profiles, the thresholds, and the effect zones (rules M1–M8 and Z1–Z4).
- **T2, the time rules:** days and sleep windows (rules T1–T8). T2 also sets up the time-zone test runs.

The two tasks share only the type definitions, which the orchestrator writes first as the contract, so they run in parallel.

```
contract: src/domain/types.ts (orchestrator) ──┬─► T1 caffeine model ─┐
                                               └─► T2 time rules ─────┴─► integrate ─► PR
```

There's no browser test, because this feature has no screens. Integration checks that the full test suite passes in every test time zone.

## Plan decisions

- **PD1. No libraries.** Only JavaScript's `Date` and `Math` are used, as the spec's contracts require. Date libraries and Temporal aren't used: Temporal isn't available in Node.js 24, Safari, or Hermes ([research](research.md#hermes-and-temporal)).
- **PD2. Rely on `Date`'s own handling of daylight saving.** `new Date(y, m, d, h, min)` already gives what rules T3 and T6 require:
  - the first moment of a date whose midnight is skipped
  - a skipped bedtime shifted forward by the gap
  - the first occurrence of a repeated time

  The code builds local times only with that constructor and reads them only with the local getters. It never adds 24 hours to move between days.
- **PD3. Default test time zone: `America/New_York`.** A Jest `globalSetup` file always sets `TZ`. It uses the project-specific `OC_TEST_TZ` variable if that's set, and otherwise `America/New_York`. A developer's own `TZ` is ignored, so a plain `pnpm test` gives the same results on any laptop and in continuous integration (CI). (Revised after the user's review of PR #2: the first version kept a `TZ` already set in the developer's shell, which made the sentinel fail for anyone with `TZ` set.)
  - A sentinel test checks that the zone in effect is the expected one, so a setup mistake fails loudly instead of quietly testing the wrong zone.
  - If workers don't inherit a `TZ` set in `globalSetup` (that's unverified), T2 sets `TZ` from the script that starts Jest instead, and reports it.
- **PD4. Run the time rules in six zones.** A Node.js script, `tooling/test-time-zones.js`, runs the time-rule tests once per zone in Jest's Node.js project. It passes the zone as `OC_TEST_TZ` through the child process's environment, which works on Windows too and needs no dependency. The zones are `America/New_York`, `Europe/London`, `Australia/Sydney`, `Australia/Lord_Howe`, `America/Santiago`, and `Asia/Tokyo`.
  - Each zone's specific test cases, such as Santiago's skipped midnight, run only when that zone is active. Zone-independent cases run in every zone.
  - The test files find the active zone with `Intl.DateTimeFormat().resolvedOptions().timeZone`, which is reliable in Node.js (V8).
  - `pnpm test` becomes `jest && node --test tooling/lint-rules.node-test.js && node tooling/test-time-zones.js`, so CI runs every zone.
- **PD5. Peak sampling.** `peakIn` samples at the window's start and then every 5 minutes, excluding the end (rule Z1). For an empty window it returns the amount at `from`. `curve` uses the same start-inclusive, end-exclusive sampling.
- **PD6. Sources in code.** Every cited constant (the half-lives, the absorption rate, the 30 mg and 400 mg defaults, and the zone boundaries) carries a comment with its source and the spec rule ID (Principle III).
- **PD7. Runtime checks.** Functions check their inputs and throw an `Error` that names the bad argument (rules M7 and T4). They never return `NaN`.

## Contract written by the orchestrator (step 7)

`src/domain/types.ts`, with the shared types from the spec's [Contracts](spec.md#contracts) section:

```ts
export type EpochMs = number;
export interface ClockTime { hour: number; minute: number }
export interface Dose { mg: number; takenAt: EpochMs }
export interface TimeRange { start: EpochMs; end: EpochMs }
export type ProfileId = 'faster' | 'average' | 'slower';
export interface ModelParams { halfLifeHours: number; absorptionRatePerHour: number }
export type ZoneId = 'low' | 'alert' | 'high' | 'very-high';
export interface EffectZone { id: ZoneId; minMg: number; maxMg: number | null; label: string }
```

The function signatures in the spec's Contracts section are also part of the contract. Each task implements them exactly.

## Tasks

### T1. Caffeine model, thresholds, and zones

- **Goal:** rules M1–M8 and Z1–Z4, as the spec's contracts.
- **Owns:**
  - `src/domain/caffeine/` (`profiles.ts`, `model.ts`, `thresholds.ts`, and their `*.test.ts` files)
- **Uses:** `src/domain/types.ts`, the spec's rules and Contracts section, and PD5–PD7.
- **Done when:**
  - Spec acceptance criteria 1–8 pass as named tests, each naming its rule ID:
    - the peak timing and its values
    - the 50% check one half-life later
    - additive doses
    - invalid inputs and doses in the future
    - `peakIn` and `curve` boundaries, including an empty window
    - the 107 mg dose taken 8.8 hours before bed giving 32.5 ± 0.5 mg
    - the zone boundaries
  - The hand-calculated expected values in the tests are worked out independently, for example in a comment showing the arithmetic, not copied from the code's output.
  - `pnpm run lint`, `pnpm run typecheck`, and `pnpm test` pass.
- **Depends on:** the contract.

### T2. Time rules and time-zone test runs

- **Goal:** rules T1–T8, as the spec's contracts (`dayContaining`, `SLEEP_MINUTES`, `sleepWindowFor`, `previousSleepWindow`, and `previewWakeTime`), plus the time-zone test setup from PD3 and PD4.
- **Owns:**
  - `src/domain/time/` (`day.ts`, `sleep.ts`, and their `*.test.ts` files)
  - `jest.config.js` and a new `jest.global-setup.js`
  - `tooling/test-time-zones.js`
  - the `test` script in `package.json` (that line only)
- **Uses:** `src/domain/types.ts`, the spec's rules and Contracts section, the [test zone table](research.md#test-time-zones-and-their-2026-changes), PD2–PD4, and PD7.
- **Done when:**
  - Spec acceptance criteria 9–13 pass as named tests:
    - 23- and 25-hour days, including Santiago's day starting at 01:00
    - sleep windows for 8 hours, 0 minutes, and 24 hours
    - rejected durations and off-step bedtimes
    - skipped and repeated bedtimes (New York 02:30 → 03:30, Lord Howe 02:10 → 02:40, the first 01:30)
    - elapsed-time wake times (08:00 and 06:00 on the clock-change nights)
    - the previous window across both clock changes
    - the wake-time previews
  - Each zone-specific case runs in its own zone through `tooling/test-time-zones.js`.
  - The sentinel test passes under `pnpm test`, and fails if `TZ` is forced to a different zone (shown once by hand and reported).
  - `pnpm run lint`, `pnpm run typecheck`, and `pnpm test` pass. The report includes the time-zone script's output for all six zones.
- **Depends on:** the contract.

## Integration and testing (orchestrator)

1. Review each task against its done criteria, its owned files, the spec, and the constitution, then commit each accepted task separately.
2. Check that the `src/domain/` boundary lint rules pass (acceptance criterion 14).
3. Run `pnpm install --frozen-lockfile`, `pnpm run lint`, `pnpm run typecheck`, `pnpm test` (all zones), `pnpm run doctor`, and `pnpm run build:web`.
4. Spot-check three numbers by hand against the formula:
   - a 100 mg dose under the average profile at 1, 5, and 10 hours
   - the faster profile's peak time
   - the 32.5 mg check against the source
5. Push and open the pull request (PR). CI must pass on it. The PR links the spec and plan, lists every check and its result, notes decision D11, and discloses artificial intelligence (AI) use.

## Risks

| Risk | What happens |
|---|---|
| Jest workers don't inherit `TZ` from `globalSetup` | T2 falls back to setting `TZ` in the process that starts Jest (PD3), and the sentinel test proves which zone is active |
| Tests run only on V8 (Node.js). Safari's JavaScriptCore and Hermes aren't tested here. | Recorded in the PR. Behavior on those engines is checked by hand in a later feature's browser test in Safari, and in the iPhone phase. |
| Hermes caches time-zone offsets, so a clock change while the app is open could leave a stale offset | Doesn't affect this feature, which has no app runtime. Recorded for the iPhone phase. |
| The tz database changes a zone's 2026 rules | Test zones avoid Cuba and Lebanon, whose 2026 rules were in flux. |

## Constitution check

| Principle | How this plan complies |
|---|---|
| I. Local-first and private | Pure calculation with no data. |
| II. Data survives | Not applicable. |
| III. Evidence-based and honest | Every cited constant carries its source in code (PD6). Test values are hand-calculated, not copied from the code. |
| IV. One source of truth | All the logic lives in `src/domain/`, and the boundary lint rules enforce that. |
| V. Degrades gracefully | Behavior is the same on every platform. The risk that untested engines differ is recorded. |
| VI. Rules, code, tests | Every rule has a named test. The spec changed first (D11) before any code. |
| VII. Simple, standard, free | No libraries. The standard `Date` behavior is used. |
| VIII. Ready for the public | Not applicable (no user interface). |
