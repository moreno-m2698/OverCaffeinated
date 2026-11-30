// Contract: types for feature 006 intake warnings (docs/features/006-intake-warnings/spec.md
// "Contracts"). Written by the orchestrator. Read-only to subagents.
import type { EpochMs, ModelParams, Settings, TimeRange } from '@/domain/types';

/**
 * The fields of a logged drink the checks need. A `DrinkEntry` from `@/data` has all three, so
 * screens pass their drinks unchanged. Callers pass only non-deleted drinks.
 */
export interface WarningDrink {
  id: string;
  caffeineMg: number;
  takenAt: EpochMs;
}

/** What `warningsFor` checks: the logged drinks plus one candidate drink. */
export interface WarningInput {
  now: EpochMs;
  settings: Settings;
  /** At least the drinks in `warningQueryRange(now, settings, candidate.takenAt)`. */
  drinks: readonly WarningDrink[];
  /** The drink being added, edited, or logged again, with its valid amount and time. */
  candidate: { caffeineMg: number; takenAt: EpochMs };
  /** When editing: the saved drink the candidate replaces, left out of `drinks`. */
  replacingId?: string;
  /** `paramsFor(settings.profile)`: the user's sensitivity profile (rule W6, feature 007). */
  params: ModelParams;
}

/** One warning (rules W1 and W2). Amounts are unrounded; the wording rounds them (005 C5). */
export type IntakeWarning =
  | {
      kind: 'sleep';
      /** The sleep estimate with the candidate (rule W5). */
      mg: number;
      thresholdMg: number;
      /** The relevant sleep window for now (002 T5). */
      window: TimeRange;
      /** True after bedtime, before the inferred wake time: the "until you wake" wording. */
      inWindow: boolean;
    }
  | {
      kind: 'daily';
      /** The candidate's day total, with the candidate. */
      totalMg: number;
      limitMg: number;
      /** The candidate's day, relative to `now`'s day: "today's", "yesterday's", "that day's". */
      day: 'today' | 'yesterday' | 'other';
    };

/** The words of one warning on the add and edit screens (behaviors 2 and 3). */
export interface WarningText {
  /** "May affect your sleep." or "Above your daily guideline." */
  heading: string;
  body: string;
}
