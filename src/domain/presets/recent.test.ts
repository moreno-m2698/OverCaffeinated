import { RECENT_DAYS, RECENT_LIMIT, recentPresets } from '@/domain/presets/recent';
import { recentSince } from '@/domain/presets/recent';
import { BUILTIN_PRESETS } from '@/domain/presets/builtin';
import type { Preset, UserPreset } from '@/domain/presets/types';

function userPreset(id: string, overrides: Partial<UserPreset> = {}): UserPreset {
  return {
    kind: 'user',
    id,
    name: `User ${id}`,
    caffeineMg: 100,
    servingLabel: null,
    volumeMl: null,
    mgPer100ml: null,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    ...overrides,
  };
}

const [A, B, C, D, E, F] = BUILTIN_PRESETS;

describe('recentPresets (003 P4, 003b B4)', () => {
  it('uses a 30-day window and a limit of 5', () => {
    expect(RECENT_DAYS).toBe(30);
    expect(RECENT_LIMIT).toBe(5);
  });

  it('keeps the order of the IDs (the spec example: A today, B yesterday, A two days ago, C 31 days ago)', () => {
    // The data layer already did the date filtering: C is 31 days old, so its ID isn't passed in.
    // A appears once, at its latest logging.
    const result = recentPresets([A.id, B.id], [A, B, C], []);
    expect(result).toEqual([A, B]);
  });

  it('returns the presets in the order of the IDs, not the order of `all`', () => {
    const result = recentPresets([B.id, A.id], [A, B], []);
    expect(result.map((preset) => preset.id)).toEqual([B.id, A.id]);
  });

  it('skips hidden built-in presets', () => {
    const result = recentPresets([A.id, B.id, C.id], [A, B, C], [B.id]);
    expect(result.map((preset) => preset.id)).toEqual([A.id, C.id]);
  });

  it('skips IDs that are not in `all` (deleted or retired presets)', () => {
    const result = recentPresets(['retired-id', A.id, 'deleted-user'], [A], []);
    expect(result).toEqual([A]);
  });

  it('skips deleted user presets even if they are passed in `all`', () => {
    const deleted = userPreset('u-deleted', { deletedAt: 1_000 });
    const live = userPreset('u-live');
    const result = recentPresets(['u-deleted', 'u-live'], [deleted, live], []);
    expect(result).toEqual([live]);
  });

  it('returns at most 5 presets, keeping the first 5 IDs', () => {
    const all: Preset[] = [A, B, C, D, E, F];
    const ids = [A.id, B.id, C.id, D.id, E.id, F.id];
    const result = recentPresets(ids, all, []);
    expect(result).toHaveLength(5);
    expect(result.map((preset) => preset.id)).toEqual([A.id, B.id, C.id, D.id, E.id]);
  });

  it('counts only presets that are shown, so skipped IDs don\'t use up the limit', () => {
    const all: Preset[] = [A, B, C, D, E, F];
    const ids = ['gone-1', A.id, 'gone-2', B.id, C.id, D.id, E.id, F.id];
    const result = recentPresets(ids, all, [C.id]);
    expect(result.map((preset) => preset.id)).toEqual([A.id, B.id, D.id, E.id, F.id]);
  });

  it('lists each preset once even if an ID repeats', () => {
    expect(recentPresets([A.id, A.id], [A], [])).toEqual([A]);
  });

  it('works with user presets and built-in presets together', () => {
    const mine = userPreset('user-coffee', { name: 'Morning brew', caffeineMg: 150 });
    const result = recentPresets(['user-coffee', A.id], [A, mine], []);
    expect(result).toEqual([mine, A]);
    expect(result[0]?.kind).toBe('user');
    expect(result[1]?.kind).toBe('builtin');
  });

  it('returns an empty list when there are no IDs', () => {
    expect(recentPresets([], [A, B], [])).toEqual([]);
  });
});

describe('recentSince', () => {
  it('starts the Recent window RECENT_DAYS before now (P4)', () => {
    const now = Date.UTC(2026, 10, 28, 12);
    expect(recentSince(now)).toBe(now - 30 * 24 * 60 * 60 * 1000);
  });
});
