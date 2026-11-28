// Contract: preset types (feature 003 spec, "Contracts"). Written by the orchestrator during
// 003a, because the user-preset repository returns `UserPreset`. 003b uses it unchanged.
// Read-only to subagents.

import type { EpochMs } from '@/domain/types';

/** Where a built-in preset's caffeine value comes from (feature rule P1). */
export interface PresetSource {
  publisher: string;
  title: string;
  url: string;
  /** ISO 8601 date, for example '2026-11-27'. */
  accessed: string;
  kind: 'official' | 'manufacturer';
  /** How the value was worked out from the source, if it was. */
  derivation?: string;
}

export interface BuiltinPreset {
  kind: 'builtin';
  id: string;
  name: string;
  caffeineMg: number;
  servingLabel: string;
  volumeMl: number | null;
  sources: readonly PresetSource[];
}

export interface UserPreset {
  kind: 'user';
  id: string;
  name: string;
  caffeineMg: number;
  servingLabel: string | null;
  volumeMl: number | null;
  mgPer100ml: number | null;
  createdAt: EpochMs;
  updatedAt: EpochMs;
  deletedAt: EpochMs | null;
}

export type Preset = BuiltinPreset | UserPreset;
