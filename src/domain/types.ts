// Contract: shared domain types for feature 002 (docs/features/002-caffeine-model/spec.md,
// "Contracts"). Written by the orchestrator. Read-only to subagents.

/** Milliseconds since the Unix epoch (rule T1). */
export type EpochMs = number;

/** A local wall-clock time: hour 0–23, minute 0–59 (rule T1). */
export interface ClockTime {
  hour: number;
  minute: number;
}

/** One drink's caffeine: `mg` taken at `takenAt`. */
export interface Dose {
  mg: number;
  takenAt: EpochMs;
}

/** A span of time: `start` inclusive, `end` exclusive. */
export interface TimeRange {
  start: EpochMs;
  end: EpochMs;
}

/** Sensitivity profile (rule M6). */
export type ProfileId = 'faster' | 'average' | 'slower';

/** Parameters for the one-compartment model (rules M2–M4). */
export interface ModelParams {
  halfLifeHours: number;
  absorptionRatePerHour: number;
}

/** Effect zone identifiers (rule Z4). */
export type ZoneId = 'low' | 'alert' | 'high' | 'very-high';

/** An effect zone: `minMg` inclusive, `maxMg` exclusive, `null` meaning no upper bound (rule Z4). */
export interface EffectZone {
  id: ZoneId;
  minMg: number;
  maxMg: number | null;
  label: string;
}
