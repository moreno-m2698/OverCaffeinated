import type { ClockTime, EpochMs } from '@/domain/types';

// PD6: a clock time has no date, so it's shown on a fixed reference date in UTC. Daylight saving
// can't shift the displayed time, because UTC has none.
const REFERENCE_YEAR = 2026;

/**
 * A clock time as text for the given locale, such as "7:00 AM" in en-US or "7:00" in en-GB. The
 * locale defaults to the runtime's own. Throws if `time` isn't a valid clock time.
 */
export function formatClockTime(time: ClockTime, locale?: string): string {
  const { hour, minute } = time;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new Error(`time.hour must be an integer from 0 to 23, got ${String(hour)}.`);
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new Error(`time.minute must be an integer from 0 to 59, got ${String(minute)}.`);
  }
  const at = new Date(Date.UTC(REFERENCE_YEAR, 0, 1, hour, minute));
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(at);
}

/**
 * A moment in the device's zone as text, such as "10:45 AM" or "22:45", in the same format
 * `DrinkRow` uses (feature 005 PD5, rule C6). The locale defaults to the runtime's own.
 */
export function formatMoment(at: EpochMs, locale?: string): string {
  return new Date(at).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}
