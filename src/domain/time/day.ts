import type { EpochMs, TimeRange } from '@/domain/types';

/**
 * The local calendar day that contains `at` (rule T3).
 *
 * The day starts at the first moment of its calendar date and ends at the first moment of the
 * next date. Both ends come from `Date`'s own local-time handling (PD2), so a day is 23 or 25
 * hours on the days daylight saving starts or ends, and a skipped midnight starts the day at the
 * first valid moment. Days are never found by adding 24 hours.
 */
export function dayContaining(at: EpochMs): TimeRange {
  if (!Number.isFinite(at) || Number.isNaN(new Date(at).getTime())) {
    throw new Error('at must be a finite time in milliseconds');
  }
  const local = new Date(at);
  const year = local.getFullYear();
  const month = local.getMonth();
  const date = local.getDate();
  return {
    start: new Date(year, month, date).getTime(),
    end: new Date(year, month, date + 1).getTime(),
  };
}
