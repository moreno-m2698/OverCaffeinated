import { DEFAULT_PROFILE, PROFILES } from '@/domain/caffeine/profiles';
import { DEFAULT_DAILY_LIMIT_MG, DEFAULT_SLEEP_THRESHOLD_MG } from '@/domain/caffeine/thresholds';
import { isValidBedtime, isValidSleepMinutes, SLEEP_MINUTES } from '@/domain/time/sleep';
import type { ClockTime, Settings } from '@/domain/types';

// D5: the default sleep duration is 8 hours. It's a design choice, not a cited recommendation.
const DEFAULT_SLEEP_MINUTES = 8 * 60;

// D3: the ranges for the two limits. They're design choices, not cited health limits.
export const SETTING_LIMITS = {
  sleepMinutes: SLEEP_MINUTES,
  sleepThresholdMg: { min: 5, max: 150, step: 5 },
  dailyLimitMg: { min: 50, max: 1000, step: 25 },
} as const;

// G7: bedtimes are on the 5-minute step, and a clock time has 1,440 minutes in a day.
const STEP_MINUTES = 5;
const DAY_MINUTES = 24 * 60;

// G2, D1, D3, D5: the defaults come from the 002 constants, never from copied numbers (Principle IV).
// Bedtime starts unset (D1).
export const DEFAULT_SETTINGS: Settings = {
  bedtime: null,
  sleepMinutes: DEFAULT_SLEEP_MINUTES,
  sleepThresholdMg: DEFAULT_SLEEP_THRESHOLD_MG,
  dailyLimitMg: DEFAULT_DAILY_LIMIT_MG,
  volumeUnit: null,
  profile: DEFAULT_PROFILE,
};

// D3: a whole number from `min` to `max`, on the step counted from `min`.
function isValidStep(value: unknown, limit: { readonly min: number; readonly max: number; readonly step: number }): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= limit.min &&
    value <= limit.max &&
    (value - limit.min) % limit.step === 0
  );
}

/**
 * True when `value` is allowed for the setting `key` (rule G2). Unknown keys are never valid.
 * `bedtime` may be `null` (not set), and `volumeUnit` may be `null` (match the device).
 */
export function isValidSetting<K extends keyof Settings>(key: K, value: unknown): value is Settings[K] {
  switch (key) {
    case 'bedtime':
      return value === null || isValidBedtime(value);
    case 'sleepMinutes':
      return isValidSleepMinutes(value);
    case 'sleepThresholdMg':
      return isValidStep(value, SETTING_LIMITS.sleepThresholdMg);
    case 'dailyLimitMg':
      return isValidStep(value, SETTING_LIMITS.dailyLimitMg);
    case 'volumeUnit':
      return value === null || value === 'ml' || value === 'floz';
    case 'profile':
      // 007 M6: only the keys of PROFILES are profiles. `in` would also accept 'toString' and the like.
      return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PROFILES, value);
    default:
      return false;
  }
}

// G2: a missing key uses the default silently. A stored value that's present but invalid is logged
// to the developer console and replaced by the default. The stored value is never deleted.
function settingFromStored<K extends keyof Settings>(key: K, stored: unknown): Settings[K] {
  if (stored === undefined) {
    return DEFAULT_SETTINGS[key];
  }
  if (isValidSetting(key, stored)) {
    return stored;
  }
  console.warn(`Ignoring invalid stored setting "${key}"; using the default.`);
  return DEFAULT_SETTINGS[key];
}

/**
 * The settings from stored values (rule G2). Each key uses its stored value if it's valid, and the
 * default otherwise. Keys that aren't settings are ignored.
 */
export function settingsFromStored(stored: Partial<Record<keyof Settings, unknown>>): Settings {
  return {
    bedtime: settingFromStored('bedtime', stored.bedtime),
    sleepMinutes: settingFromStored('sleepMinutes', stored.sleepMinutes),
    sleepThresholdMg: settingFromStored('sleepThresholdMg', stored.sleepThresholdMg),
    dailyLimitMg: settingFromStored('dailyLimitMg', stored.dailyLimitMg),
    volumeUnit: settingFromStored('volumeUnit', stored.volumeUnit),
    profile: settingFromStored('profile', stored.profile),
  };
}

/**
 * The clock time rounded to the nearest 5 minutes (rule G7). A rounded minute of 60 carries into
 * the hour, and 23:58 wraps to 00:00. Throws if `time` isn't a valid clock time.
 */
export function roundToStep(time: ClockTime): ClockTime {
  const { hour, minute } = time;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error(`time.hour must be an integer from 0 to 23, got ${String(hour)}.`);
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new Error(`time.minute must be an integer from 0 to 59, got ${String(minute)}.`);
  }
  const total = (hour * 60 + Math.round(minute / STEP_MINUTES) * STEP_MINUTES) % DAY_MINUTES;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}
