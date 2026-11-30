// Contract: shared domain types for feature 002 (docs/features/002-caffeine-model/spec.md,
// "Contracts") and feature 004 (docs/features/004-settings/spec.md, "Contracts").
// Written by the orchestrator. Read-only to subagents.

import type { VolumeUnit } from '@/domain/units';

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

/**
 * The user's settings (features 004 and 007). Defaults and limits are in src/domain/settings.ts.
 */
export interface Settings {
  /** null means not set (004 D1). Minutes are on a 5-minute step (002 T4). */
  bedtime: ClockTime | null;
  /** 0–1,440 in steps of 5 (002 SLEEP_MINUTES). */
  sleepMinutes: number;
  /** 5–150 in steps of 5 (004 D3). */
  sleepThresholdMg: number;
  /** 50–1,000 in steps of 25 (004 D3). */
  dailyLimitMg: number;
  /** null means match the device (004 G4). */
  volumeUnit: VolumeUnit | null;
  /** How fast the user clears caffeine (007). Every estimate uses `paramsFor(profile)`. */
  profile: ProfileId;
}

/** Settings saved right away. Bedtime and sleep duration save only together, on confirm (004 D4). */
export type InstantSettingKey = Exclude<keyof Settings, 'bedtime' | 'sleepMinutes'>;
