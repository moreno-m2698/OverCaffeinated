// Contract: types for feature 005 dashboard (docs/features/005-dashboard/spec.md "Contracts",
// plan PD3). Written by the orchestrator. Read-only to subagents.
import type { EffectZone, EpochMs, TimeRange } from '@/domain/types';

/**
 * The fields of a drink the dashboard needs (plan PD3). The domain can't import `DrinkEntry`
 * from `@/data`, but a `DrinkEntry` has both fields, so the screen passes its drinks unchanged.
 * Callers pass only non-deleted drinks (`listInRange` already excludes deleted ones).
 */
export interface DashboardDrink {
  caffeineMg: number;
  takenAt: EpochMs;
}

/** Everything the Today screen shows, computed by `summarize` in src/domain/dashboard.ts. */
export interface DashboardSummary {
  /** Behavior 1. `mg` is unrounded; the screen rounds it (C5). */
  now: { at: EpochMs; mg: number; zone: EffectZone };
  /** Behavior 2. null when no bedtime is set (behavior 7). */
  sleep: null | {
    /** The relevant sleep window for now (002 T5). */
    window: TimeRange;
    /** True after bedtime, before the inferred wake time. */
    inWindow: boolean;
    /**
     * Unrounded: the peak from max(window.start, now) to the window's end (006 W5, which revised
     * 005's amount at bedtime). With a 0-minute sleep, the amount at bedtime.
     */
    mg: number;
    /** Bedtime (window.start), or the window's end (the wake time) when inWindow. */
    at: EpochMs;
    thresholdMg: number;
    /** Unrounded comparison: mg > thresholdMg (C5). */
    above: boolean;
  };
  /** Behavior 3: the current day's drinks (002 T3). `above` is totalMg > limitMg. */
  today: { totalMg: number; limitMg: number; above: boolean };
  /** Behavior 4 and rules C1, C3, C4. Points are every 5 minutes from range.start. */
  chart: { range: TimeRange; points: { at: EpochMs; mg: number }[]; yMaxMg: number; drinkTimes: EpochMs[] };
}
