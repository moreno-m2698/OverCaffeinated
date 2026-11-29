// Contract: data-layer types (feature 003 spec "Contracts", 003a spec "Contracts", and 004 spec
// "Contracts").
// Written by the orchestrator. Read-only to subagents.

import type { SqlDatabase } from '@/data/db/sql';
import type { UserPreset } from '@/domain/presets/types';
import type { ClockTime, EpochMs, InstantSettingKey, Settings, TimeRange } from '@/domain/types';

/** One schema change (feature rule S5). Never edited after it ships. */
export interface Migration {
  version: number;
  name: string;
  up(tx: SqlDatabase): Promise<void>;
}

export interface DrinkEntry {
  id: string;
  name: string;
  caffeineMg: number;
  takenAt: EpochMs;
  presetId: string | null;
  servingLabel: string | null;
  volumeMl: number | null;
  mgPer100ml: number | null;
  createdAt: EpochMs;
  updatedAt: EpochMs;
  deletedAt: EpochMs | null;
}

/** A drink to add or update: total mg, or volume × concentration (rule S10 computes the total). */
export type NewDrink =
  | {
      name: string;
      takenAt: EpochMs;
      presetId?: string | null;
      servingLabel?: string | null;
      caffeineMg: number;
    }
  | {
      name: string;
      takenAt: EpochMs;
      presetId?: string | null;
      servingLabel?: string | null;
      volumeMl: number;
      mgPer100ml: number;
    };

export interface DrinkRepository {
  add(drink: NewDrink): Promise<DrinkEntry>;
  update(id: string, drink: NewDrink): Promise<DrinkEntry>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  /** Non-deleted drinks with takenAt in [start, end), ascending (003a A1). */
  listInRange(range: TimeRange): Promise<DrinkEntry[]>;
  /** Distinct preset IDs by latest use since `since`, newest first, at most `limit` (003a A1, feature P4). */
  recentPresetIds(since: EpochMs, limit: number): Promise<string[]>;
  /** A copy of a non-deleted drink at `at` (feature behavior 4, 003a A1). */
  logAgain(id: string, at: EpochMs): Promise<DrinkEntry>;
}

export type NewUserPreset =
  | { name: string; servingLabel?: string | null; caffeineMg: number }
  | { name: string; servingLabel?: string | null; volumeMl: number; mgPer100ml: number };

export interface UserPresetRepository {
  /** Non-deleted user presets, alphabetical by name. */
  list(): Promise<UserPreset[]>;
  add(preset: NewUserPreset): Promise<UserPreset>;
  update(id: string, preset: NewUserPreset): Promise<UserPreset>;
  softDelete(id: string): Promise<void>;
  restore(id: string): Promise<void>;
}

export interface HiddenPresetRepository {
  /** Hidden built-in preset IDs (003a A3). */
  list(): Promise<string[]>;
  hide(presetId: string): Promise<void>;
  /** Soft-deletes the live hidden row (003a A3). */
  show(presetId: string): Promise<void>;
}

/** How a storage open failure is shown (003a A2). */
export type StorageErrorKind = 'newer-database' | 'storage-unavailable' | 'unknown';

/** What the repositories are built from (003a A5). */
export interface RepositoryDeps {
  db: SqlDatabase;
  now(): EpochMs;
  uuid(): string;
  /** Called once after every successful write (003a A4). */
  onWrite(): void;
}

/**
 * The settings store (feature 004 rules G1–G3). Writes never call `RepositoryDeps.onWrite`, so
 * they don't bump the data version (004 G5, which overrides 003a A4 for settings).
 */
export interface SettingsRepository {
  /** Every setting, with defaults for missing keys and invalid stored values (G2). */
  get(): Promise<Settings>;
  /** Saves one instant setting. Throws on an invalid value and stores nothing (G2). */
  set<K extends InstantSettingKey>(key: K, value: Settings[K]): Promise<void>;
  /** Saves bedtime and sleep duration in one transaction. Throws on invalid values (G2). */
  confirmSleep(bedtime: ClockTime, sleepMinutes: number): Promise<void>;
  /** Sets bedtime back to not set. Keeps the sleep duration. */
  clearBedtime(): Promise<void>;
}

/** What `useSettings()` returns (004 G5). `settings` updates only after a write succeeds. */
export interface SettingsValue {
  settings: Settings;
  set: SettingsRepository['set'];
  confirmSleep: SettingsRepository['confirmSleep'];
  clearBedtime: SettingsRepository['clearBedtime'];
}
