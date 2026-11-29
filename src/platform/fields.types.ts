// Contract: props for the feature 004 settings fields (docs/features/004-settings/spec.md
// "Contracts", plan PD7). Written by the orchestrator. Read-only to subagents. Both platform files
// of each field (ClockTimeField.tsx and .web.tsx, DurationField.tsx and .web.tsx) use these.
import type { ClockTime } from '@/domain/types';

/** A time of day with no date, on 5-minute steps (004 G7, D8). */
export interface ClockTimeFieldProps {
  label: string;
  /** null shows "Not set". */
  value: ClockTime | null;
  /** Always called with a value on a 5-minute step, rounded with `roundToStep` if needed (G7). */
  onChange(value: ClockTime): void;
}

/** A sleep duration in minutes: hours 0–24 and minutes 0–55 by 5, only 0 at 24 hours (behavior 1). */
export interface DurationFieldProps {
  label: string;
  /** Minutes, within SLEEP_MINUTES (002). */
  value: number;
  /** Always called with minutes within SLEEP_MINUTES and on its step. */
  onChange(minutes: number): void;
}
