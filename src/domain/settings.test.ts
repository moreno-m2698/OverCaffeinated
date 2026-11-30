import { DEFAULT_DAILY_LIMIT_MG, DEFAULT_SLEEP_THRESHOLD_MG } from '@/domain/caffeine/thresholds';
import {
  DEFAULT_SETTINGS,
  isValidSetting,
  roundToStep,
  SETTING_LIMITS,
  settingsFromStored,
} from '@/domain/settings';
import { SLEEP_MINUTES } from '@/domain/time/sleep';
import type { ClockTime, Settings } from '@/domain/types';

/** Every 5-minute bedtime in a day: 24 hours by 12 steps. */
function everyBedtime(): ClockTime[] {
  const times: ClockTime[] = [];
  for (let hour = 0; hour <= 23; hour++) {
    for (let minute = 0; minute <= 55; minute += 5) {
      times.push({ hour, minute });
    }
  }
  return times;
}

/** Every value on a step from `min` to `max`. */
function everyStep(min: number, max: number, step: number): number[] {
  const values: number[] = [];
  for (let value = min; value <= max; value += step) {
    values.push(value);
  }
  return values;
}

let warn: jest.SpyInstance;

beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

describe('G2: defaults (D1, D3, D5)', () => {
  it('G2: the defaults come from the 002 constants and the 8-hour sleep default', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      bedtime: null,
      sleepMinutes: 480,
      sleepThresholdMg: DEFAULT_SLEEP_THRESHOLD_MG,
      dailyLimitMg: DEFAULT_DAILY_LIMIT_MG,
      volumeUnit: null,
      profile: 'average',
    });
  });

  it('G2: the limits match the spec (D3, SLEEP_MINUTES)', () => {
    expect(SETTING_LIMITS).toEqual({
      sleepMinutes: SLEEP_MINUTES,
      sleepThresholdMg: { min: 5, max: 150, step: 5 },
      dailyLimitMg: { min: 50, max: 1000, step: 25 },
    });
  });

  it('G2: every default is itself valid', () => {
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
      expect(isValidSetting(key, DEFAULT_SETTINGS[key])).toBe(true);
    }
  });
});

describe('G2: isValidSetting accepts every valid value of every key', () => {
  it('G2: every multiple of 5 from 0 to 1,440 is a valid sleepMinutes', () => {
    for (const minutes of everyStep(SLEEP_MINUTES.min, SLEEP_MINUTES.max, SLEEP_MINUTES.step)) {
      expect(isValidSetting('sleepMinutes', minutes)).toBe(true);
    }
  });

  it('G2: every 5-minute bedtime, and null (not set), is a valid bedtime', () => {
    expect(isValidSetting('bedtime', null)).toBe(true);
    for (const time of everyBedtime()) {
      expect(isValidSetting('bedtime', time)).toBe(true);
    }
  });

  it('G2: every sleepThresholdMg from 5 to 150 in steps of 5 is valid', () => {
    for (const mg of everyStep(5, 150, 5)) {
      expect(isValidSetting('sleepThresholdMg', mg)).toBe(true);
    }
  });

  it('G2: every dailyLimitMg from 50 to 1,000 in steps of 25 is valid', () => {
    for (const mg of everyStep(50, 1000, 25)) {
      expect(isValidSetting('dailyLimitMg', mg)).toBe(true);
    }
  });

  it('G2: volumeUnit accepts null, ml, and floz', () => {
    expect(isValidSetting('volumeUnit', null)).toBe(true);
    expect(isValidSetting('volumeUnit', 'ml')).toBe(true);
    expect(isValidSetting('volumeUnit', 'floz')).toBe(true);
  });
});

describe('G2: isValidSetting rejects invalid values', () => {
  it('G2: rejects bedtimes off the 5-minute step, out of range, or with the wrong shape', () => {
    for (const minute of [1, 4, 7, 58, 59, 60]) {
      expect(isValidSetting('bedtime', { hour: 9, minute })).toBe(false);
    }
    expect(isValidSetting('bedtime', { hour: 24, minute: 0 })).toBe(false);
    expect(isValidSetting('bedtime', { hour: 9.5, minute: 0 })).toBe(false);
    expect(isValidSetting('bedtime', { hour: '9', minute: 0 })).toBe(false);
    expect(isValidSetting('bedtime', { hour: 9 })).toBe(false);
    expect(isValidSetting('bedtime', { hour: 9, minute: 0, extra: true })).toBe(false);
    expect(isValidSetting('bedtime', '09:00')).toBe(false);
    expect(isValidSetting('bedtime', undefined)).toBe(false);
  });

  it('G2: rejects sleepMinutes outside 0–1,440, off the step, or not a number', () => {
    for (const minutes of [-5, 1, 2, 478, 1441, 1445, 480.5, NaN, Infinity, '480', null, undefined]) {
      expect(isValidSetting('sleepMinutes', minutes)).toBe(false);
    }
  });

  it('G2: rejects thresholds outside 5–150, off the step, or not integers', () => {
    for (const mg of [0, 4, 3, 152, 155, 7.5, NaN, Infinity, '30', null, undefined]) {
      expect(isValidSetting('sleepThresholdMg', mg)).toBe(false);
    }
  });

  it('G2: rejects limits outside 50–1,000, off the 25 mg step, or not integers', () => {
    for (const mg of [0, 49, 26, 1025, 1001, 400.5, NaN, -Infinity, '400', null, undefined]) {
      expect(isValidSetting('dailyLimitMg', mg)).toBe(false);
    }
  });

  it('G2: rejects volume units other than null, ml, and floz', () => {
    for (const unit of ['oz', 'ML', '', 'floz ', 0, undefined, {}]) {
      expect(isValidSetting('volumeUnit', unit)).toBe(false);
    }
  });

  it('G2: unknown keys are never valid', () => {
    expect(isValidSetting('notASetting' as keyof Settings, 1)).toBe(false);
  });

  it('007 M6: profile accepts each of faster, average, and slower', () => {
    expect(isValidSetting('profile', 'faster')).toBe(true);
    expect(isValidSetting('profile', 'average')).toBe(true);
    expect(isValidSetting('profile', 'slower')).toBe(true);
  });

  it('007 M6: profile rejects other strings, other types, and inherited property names', () => {
    for (const profile of ['fast', 'Average', '', 'average ', 3, 0, null, undefined, {}, ['average'], 'toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      expect(isValidSetting('profile', profile)).toBe(false);
    }
  });
});

describe('G2: settingsFromStored', () => {
  it('G2: with nothing stored, every setting is the default and nothing is logged', () => {
    expect(settingsFromStored({})).toEqual(DEFAULT_SETTINGS);
    expect(warn).not.toHaveBeenCalled();
  });

  it('G2: fills missing keys with defaults without logging', () => {
    expect(settingsFromStored({ dailyLimitMg: 500 })).toEqual({ ...DEFAULT_SETTINGS, dailyLimitMg: 500 });
    expect(warn).not.toHaveBeenCalled();
  });

  it('G2: replaces each invalid stored value with its default and logs the key', () => {
    const settings = settingsFromStored({
      bedtime: { hour: 23, minute: 58 } as unknown,
      sleepMinutes: 1441,
      sleepThresholdMg: 3,
      dailyLimitMg: 'lots',
      volumeUnit: 'oz',
      profile: 'fast',
    });
    expect(settings).toEqual(DEFAULT_SETTINGS);
    const logged = warn.mock.calls.map((call) => String(call[0]));
    for (const key of ['sleepMinutes', 'sleepThresholdMg', 'dailyLimitMg', 'volumeUnit', 'profile']) {
      expect(logged.some((message) => message.includes(key))).toBe(true);
    }
  });

  it('007 M6: a missing profile is average, quietly', () => {
    expect(settingsFromStored({}).profile).toBe('average');
    expect(settingsFromStored({ bedtime: null }).profile).toBe('average');
    expect(warn).not.toHaveBeenCalled();
  });

  it('007 M6: a stored profile is kept', () => {
    expect(settingsFromStored({ profile: 'faster' }).profile).toBe('faster');
    expect(settingsFromStored({ profile: 'slower' }).profile).toBe('slower');
    expect(warn).not.toHaveBeenCalled();
  });

  it('007 M6 and G2: an invalid profile falls back to average, logs the key, and does not change other keys', () => {
    for (const profile of ['fast', 3, null, 'toString']) {
      warn.mockClear();
      const settings = settingsFromStored({ profile, dailyLimitMg: 500 });
      expect(settings.profile).toBe('average');
      expect(settings.dailyLimitMg).toBe(500);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0][0])).toContain('profile');
    }
  });

  it('G2: a stored bedtime off the 5-minute step falls back to not set and logs the key', () => {
    expect(settingsFromStored({ bedtime: { hour: 23, minute: 58 } }).bedtime).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('bedtime');
  });

  it('G2: keeps every valid stored value as it is', () => {
    const stored: Settings = {
      bedtime: { hour: 22, minute: 45 },
      sleepMinutes: 1440,
      sleepThresholdMg: 150,
      dailyLimitMg: 1000,
      volumeUnit: 'floz',
      profile: 'slower',
    };
    expect(settingsFromStored({ ...stored })).toEqual(stored);
    expect(warn).not.toHaveBeenCalled();
  });

  it('G2: a stored null bedtime and null unit are valid, not invalid', () => {
    expect(settingsFromStored({ bedtime: null, volumeUnit: null })).toEqual(DEFAULT_SETTINGS);
    expect(warn).not.toHaveBeenCalled();
  });

  it('G2: ignores keys that are not settings', () => {
    const stored: Record<string, unknown> = { notASetting: 'slower', extra: 1 };
    const settings = settingsFromStored(stored);
    expect(settings).toEqual(DEFAULT_SETTINGS);
    expect(Object.keys(settings).sort()).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
  });

  it('G2: every valid sleepMinutes, bedtime, threshold, and limit value survives a round trip', () => {
    for (const sleepMinutes of everyStep(0, 1440, 5)) {
      expect(settingsFromStored({ sleepMinutes }).sleepMinutes).toBe(sleepMinutes);
    }
    for (const bedtime of everyBedtime()) {
      expect(settingsFromStored({ bedtime }).bedtime).toEqual(bedtime);
    }
    for (const sleepThresholdMg of everyStep(5, 150, 5)) {
      expect(settingsFromStored({ sleepThresholdMg }).sleepThresholdMg).toBe(sleepThresholdMg);
    }
    for (const dailyLimitMg of everyStep(50, 1000, 25)) {
      expect(settingsFromStored({ dailyLimitMg }).dailyLimitMg).toBe(dailyLimitMg);
    }
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('G7: roundToStep', () => {
  it('G7: rounds to the nearest 5 minutes', () => {
    expect(roundToStep({ hour: 12, minute: 57 })).toEqual({ hour: 12, minute: 55 });
    expect(roundToStep({ hour: 12, minute: 58 })).toEqual({ hour: 13, minute: 0 });
    expect(roundToStep({ hour: 12, minute: 59 })).toEqual({ hour: 13, minute: 0 });
    expect(roundToStep({ hour: 12, minute: 2 })).toEqual({ hour: 12, minute: 0 });
    expect(roundToStep({ hour: 12, minute: 3 })).toEqual({ hour: 12, minute: 5 });
  });

  it('G7: a time already on the step is unchanged', () => {
    expect(roundToStep({ hour: 7, minute: 0 })).toEqual({ hour: 7, minute: 0 });
    expect(roundToStep({ hour: 7, minute: 55 })).toEqual({ hour: 7, minute: 55 });
  });

  it('G7: 23:58 wraps to 00:00', () => {
    expect(roundToStep({ hour: 23, minute: 58 })).toEqual({ hour: 0, minute: 0 });
  });

  it('G7: 23:57 stays on 23:55, and 23:58 to 23:59 wrap at midnight', () => {
    expect(roundToStep({ hour: 23, minute: 57 })).toEqual({ hour: 23, minute: 55 });
    expect(roundToStep({ hour: 23, minute: 59 })).toEqual({ hour: 0, minute: 0 });
  });

  it('G7: every minute of every hour rounds to a valid 5-minute bedtime at most 2 minutes away', () => {
    for (let hour = 0; hour <= 23; hour++) {
      for (let minute = 0; minute <= 59; minute++) {
        const rounded = roundToStep({ hour, minute });
        expect(isValidSetting('bedtime', rounded)).toBe(true);
        const original = hour * 60 + minute;
        const result = rounded.hour * 60 + rounded.minute;
        const distance = Math.min(Math.abs(result - original), 1440 - Math.abs(result - original));
        expect(distance).toBeLessThanOrEqual(2);
      }
    }
  });

  it('G7: throws for a time that is not a valid clock time', () => {
    expect(() => roundToStep({ hour: 24, minute: 0 })).toThrow(/hour/);
    expect(() => roundToStep({ hour: -1, minute: 0 })).toThrow(/hour/);
    expect(() => roundToStep({ hour: 9.5, minute: 0 })).toThrow(/hour/);
    expect(() => roundToStep({ hour: 9, minute: 60 })).toThrow(/minute/);
    expect(() => roundToStep({ hour: 9, minute: NaN })).toThrow(/minute/);
  });
});
