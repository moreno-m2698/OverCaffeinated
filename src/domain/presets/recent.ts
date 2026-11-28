// The Recent section of Add drink (feature 003 behavior 7, rule P4, 003b rule B4).
// The data layer picks the IDs (drinks logged in the last RECENT_DAYS days, newest first). This
// function turns them into presets, dropping any that no longer appear, and keeps the limit.

import type { Preset } from '@/domain/presets/types';

/** Recent presets come from drinks logged in the last 30 days (feature rule P4). */
export const RECENT_DAYS = 30;

/** At most this many presets appear in Recent (feature rule P4). */
export const RECENT_LIMIT = 5;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * How many preset IDs to ask storage for. More than RECENT_LIMIT, so hidden or deleted presets
 * can be skipped and Recent still fills up to RECENT_LIMIT (feature rule P4).
 */
export const RECENT_FETCH_LIMIT = 25;

/** The start of the Recent window: RECENT_DAYS before `now` (feature rule P4, rule L1). */
export function recentSince(now: number): number {
  return now - RECENT_DAYS * MS_PER_DAY;
}

/**
 * Maps recently logged preset IDs, in their given order, to presets.
 *
 * - `ids`: preset IDs from the data layer's `recentPresetIds`, newest first. Built-in IDs and user
 *   preset IDs are both accepted.
 * - `all`: every preset the screen knows about (built-in and user).
 * - `hidden`: built-in IDs the user has hidden.
 *
 * Skipped: hidden IDs, IDs not in `all` (deleted or retired), and deleted user presets. Each ID
 * appears at most once. The result has at most RECENT_LIMIT presets.
 */
export function recentPresets(ids: readonly string[], all: readonly Preset[], hidden: readonly string[]): Preset[] {
  const byId = new Map<string, Preset>();
  for (const preset of all) {
    if (preset.kind === 'user' && preset.deletedAt !== null) {
      continue;
    }
    byId.set(preset.id, preset);
  }
  const hiddenIds = new Set(hidden);
  const seen = new Set<string>();
  const result: Preset[] = [];

  for (const id of ids) {
    if (result.length >= RECENT_LIMIT) {
      break;
    }
    if (seen.has(id) || hiddenIds.has(id)) {
      continue;
    }
    const preset = byId.get(id);
    if (preset === undefined) {
      continue;
    }
    seen.add(id);
    result.push(preset);
  }

  return result;
}
