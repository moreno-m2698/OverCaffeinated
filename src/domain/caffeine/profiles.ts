import type { ModelParams, ProfileId } from '@/domain/types';

export type { ModelParams, ProfileId } from '@/domain/types';

// M4: one absorption rate for every drink (decision D3). It puts peak caffeine 40–50 minutes after
// a drink, inside the "within about 40–60 min" window (James 2020, research.md §2) and later than the
// 30-minute peak in fasting volunteers (Blanchard & Sawers 1983, research.md §2). It isn't measured
// directly. The unverified 4.94 per hour from a modeling paper agrees (research.md §2).
export const ABSORPTION_RATE_PER_HOUR = 5.0;

// M6: the default sensitivity profile.
export const DEFAULT_PROFILE: ProfileId = 'average';

export const PROFILES: Readonly<Record<ProfileId, { halfLifeHours: number }>> = {
  // M6: smokers' mean half-life, 3.5 h (Parsons & Neims 1978, research.md §1). Seng et al. 2009
  // found 3.0 h, which we don't use (decision D4).
  faster: { halfLifeHours: 3.5 },
  // M6: inside the verified range of average half-lives. 2.5–5 h (Lin et al. 2022), 4–6 h
  // (Southward et al. 2018), 4–5 h (Thorn et al. 2012), and 5.37 h in controls (Abernethy & Todd
  // 1985). All from research.md §1.
  average: { halfLifeHours: 5 },
  // M6: oral contraceptive users' mean half-life, 7.88 h (Abernethy & Todd 1985, research.md §1),
  // rounded to 8 h.
  slower: { halfLifeHours: 8 },
};

/** Model parameters for a sensitivity profile (rules M4 and M6). Throws on an unknown profile. */
export function paramsFor(profile: ProfileId): ModelParams {
  if (!Object.prototype.hasOwnProperty.call(PROFILES, profile)) {
    throw new Error(
      `Unknown sensitivity profile "${String(profile)}": expected "faster", "average", or "slower".`,
    );
  }
  return {
    halfLifeHours: PROFILES[profile].halfLifeHours,
    absorptionRatePerHour: ABSORPTION_RATE_PER_HOUR,
  };
}
