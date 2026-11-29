import type { ClockTime, EpochMs, TimeRange } from '@/domain/types';

/**
 * Sleep durations, in whole minutes: 0 to 24 hours in 5-minute steps (rule T4, decision D8).
 * Bedtimes also fall on 5-minute steps.
 */
export const SLEEP_MINUTES = { min: 0, max: 1440, step: 5 } as const;

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;

// A window can be relevant when its bedtime is one or two calendar dates away from the date of
// the moment being checked. A 24-hour window can start two dates earlier on a 23-hour day, and the
// next window after a moment always starts on that date or the one after it. Checking the dates
// from two days before to two days after covers every case.
const CANDIDATE_DAY_OFFSETS = [-2, -1, 0, 1, 2];

function assertMoment(value: EpochMs, name: string): void {
  if (!Number.isFinite(value) || Number.isNaN(new Date(value).getTime())) {
    throw new Error(`${name} must be a finite time in milliseconds`);
  }
}

// PD5: the bedtime and duration rules live here once. The assertions and the public validity
// helpers below both use them. Each returns the problem's message, or null when the value is valid.
function bedtimeProblem(bedtime: ClockTime): string | null {
  const { hour, minute } = bedtime;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    return 'bedtime.hour must be an integer from 0 to 23';
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59 || minute % SLEEP_MINUTES.step !== 0) {
    return 'bedtime.minute must be a multiple of 5 from 0 to 55';
  }
  return null;
}

function sleepMinutesProblem(sleepMinutes: number): string | null {
  if (
    !Number.isInteger(sleepMinutes) ||
    sleepMinutes < SLEEP_MINUTES.min ||
    sleepMinutes > SLEEP_MINUTES.max ||
    sleepMinutes % SLEEP_MINUTES.step !== 0
  ) {
    return 'sleepMinutes must be a multiple of 5 from 0 to 1440';
  }
  return null;
}

function assertBedtime(bedtime: ClockTime): void {
  const problem = bedtimeProblem(bedtime);
  if (problem !== null) {
    throw new Error(problem);
  }
}

function assertSleepMinutes(sleepMinutes: number): void {
  const problem = sleepMinutesProblem(sleepMinutes);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/**
 * True for a bedtime object with exactly `hour` and `minute`, each a whole number, on the 5-minute
 * step (rule T4, PD5). Anything else is false.
 */
export function isValidBedtime(time: unknown): time is ClockTime {
  if (typeof time !== 'object' || time === null || Object.keys(time).sort().join() !== 'hour,minute') {
    return false;
  }
  return bedtimeProblem(time as ClockTime) === null;
}

/** True for a whole number of minutes from 0 to 1,440 on the 5-minute step (rule T4, PD5). */
export function isValidSleepMinutes(minutes: unknown): minutes is number {
  return typeof minutes === 'number' && sleepMinutesProblem(minutes) === null;
}

/** The window that starts at `bedtime` on the given local calendar date (rule T6). */
function windowOn(year: number, month: number, date: number, bedtime: ClockTime, sleepMinutes: number): TimeRange {
  // `Date` shifts a skipped bedtime forward by the gap and takes the first occurrence of a repeated one (PD2, rule T6).
  const start = new Date(year, month, date, bedtime.hour, bedtime.minute).getTime();
  // The duration is elapsed time, so the end is found by adding minutes, not by clock arithmetic (rule T4).
  return { start, end: start + sleepMinutes * MINUTE_MS };
}

/**
 * The relevant sleep window for the moment `at` (rule T5): the window that contains `at`, otherwise
 * the next window that starts after `at`. A 0-minute window contains nothing. If several 24-hour
 * windows overlap at `at` (possible on a 23-hour day), the one that started last is returned.
 */
export function sleepWindowFor(at: EpochMs, bedtime: ClockTime, sleepMinutes: number): TimeRange {
  assertMoment(at, 'at');
  assertBedtime(bedtime);
  assertSleepMinutes(sleepMinutes);

  const local = new Date(at);
  const year = local.getFullYear();
  const month = local.getMonth();
  const date = local.getDate();

  let containing: TimeRange | undefined;
  let next: TimeRange | undefined;
  for (const offset of CANDIDATE_DAY_OFFSETS) {
    const window = windowOn(year, month, date + offset, bedtime, sleepMinutes);
    if (window.start <= at && at < window.end) {
      if (containing === undefined || window.start > containing.start) {
        containing = window;
      }
    } else if (window.start > at && (next === undefined || window.start < next.start)) {
      next = window;
    }
  }

  if (containing !== undefined) {
    return containing;
  }
  if (next === undefined) {
    throw new Error('no sleep window found near at');
  }
  return next;
}

/**
 * The window whose bedtime falls on the calendar date before the date of `window.start`'s bedtime
 * (rule T7). A bedtime moved by a daylight saving gap keeps its own calendar date.
 */
export function previousSleepWindow(window: TimeRange, bedtime: ClockTime, sleepMinutes: number): TimeRange {
  assertMoment(window.start, 'window.start');
  assertBedtime(bedtime);
  assertSleepMinutes(sleepMinutes);

  const start = new Date(window.start);
  return windowOn(start.getFullYear(), start.getMonth(), start.getDate() - 1, bedtime, sleepMinutes);
}

/**
 * The wake time to preview before the user confirms it (rule T8). This is plain clock arithmetic
 * that ignores daylight saving. `nextDay` is true when the wake time falls on the day after the
 * bedtime.
 */
export function previewWakeTime(bedtime: ClockTime, sleepMinutes: number): { time: ClockTime; nextDay: boolean } {
  assertBedtime(bedtime);
  assertSleepMinutes(sleepMinutes);

  const total = bedtime.hour * 60 + bedtime.minute + sleepMinutes;
  const wrapped = total % DAY_MINUTES;
  return {
    time: { hour: Math.floor(wrapped / 60), minute: wrapped % 60 },
    nextDay: total >= DAY_MINUTES,
  };
}
