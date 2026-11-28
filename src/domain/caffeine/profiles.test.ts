import { ABSORPTION_RATE_PER_HOUR, DEFAULT_PROFILE, PROFILES, paramsFor } from '@/domain/caffeine/profiles';
import type { ProfileId } from '@/domain/types';

describe('M6: sensitivity profiles', () => {
  it('M6: the default profile is average', () => {
    expect(DEFAULT_PROFILE).toBe('average');
  });

  it('M6: the half-lives are 3.5 h (faster), 5 h (average), and 8 h (slower)', () => {
    expect(PROFILES.faster.halfLifeHours).toBe(3.5);
    expect(PROFILES.average.halfLifeHours).toBe(5);
    expect(PROFILES.slower.halfLifeHours).toBe(8);
  });

  it('M6: paramsFor returns the right half-life and absorption rate for each profile', () => {
    expect(paramsFor('faster')).toEqual({ halfLifeHours: 3.5, absorptionRatePerHour: 5.0 });
    expect(paramsFor('average')).toEqual({ halfLifeHours: 5, absorptionRatePerHour: 5.0 });
    expect(paramsFor('slower')).toEqual({ halfLifeHours: 8, absorptionRatePerHour: 5.0 });
  });

  it('M6: paramsFor throws on an unknown profile', () => {
    expect(() => paramsFor('smoker' as ProfileId)).toThrow(/profile/);
    expect(() => paramsFor('toString' as ProfileId)).toThrow(/profile/);
  });
});

describe('M4: absorption rate', () => {
  it('M4: the absorption rate is 5.0 per hour for every profile', () => {
    expect(ABSORPTION_RATE_PER_HOUR).toBe(5.0);
    for (const profile of ['faster', 'average', 'slower'] as const) {
      expect(paramsFor(profile).absorptionRatePerHour).toBe(5.0);
    }
  });
});
