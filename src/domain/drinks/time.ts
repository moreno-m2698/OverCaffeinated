// Time rules for logging a drink (feature 003 behavior 11 and decision D12, revised; 003c rule C2) and the helpers
// the web time field uses to split and join a day and a time (003c PD3). Pure TypeScript: the
// screens and the platform field call these, and nothing here touches the UI.

import { dayContaining } from '@/domain/time/day';
import type { EpochMs } from '@/domain/types';

/** How far ahead of now a drink's time can be: 1 minute (feature 003 behavior 11). */
export const FUTURE_TOLERANCE_MS = 60 * 1000;

/** Why a logged time is outside the allowed range. */
export type LoggedTimeError = 'too-early' | 'in-future';

/**
 * The earliest time a drink can be logged at: the first moment of yesterday (feature 003 behavior
 * 11, decision D12, revised; 003c rule C2). It's the start of the calendar day before
 * `dayContaining(now)`, found by the calendar, never by subtracting 24 hours, so it's correct on
 * days with daylight saving changes and skipped midnights.
 */
export function earliestLoggedTime(now: EpochMs): EpochMs {
  return dayContaining(dayContaining(now).start - 1).start;
}

/**
 * Checks a drink's time against the allowed range (rule C2): from the first moment of yesterday
 * (`earliestLoggedTime`) to 1 minute after `now`. Both ends are allowed.
 */
export function loggedTimeError(at: EpochMs, now: EpochMs): LoggedTimeError | null {
  if (at < earliestLoggedTime(now)) {
    return 'too-early';
  }
  if (at > now + FUTURE_TOLERANCE_MS) {
    return 'in-future';
  }
  return null;
}

/** Which day the web time field's Day choice means. */
export type DayChoice = 'today' | 'yesterday';

const CLOCK_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** Reads "HH:MM" or "HH:MM:SS" (24-hour, from `<input type="time">`). Null when it isn't a valid time. */
function parseClock(hhmm: string): { hour: number; minute: number; second: number } | null {
  const match = CLOCK_PATTERN.exec(hhmm);
  if (!match) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] === undefined ? 0 : Number(match[3]);
  if (hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  return { hour, minute, second };
}

/**
 * The time `hhmm` on the local calendar date `dayOffset` days away from `base`'s date. Uses
 * `Date`'s local-time constructor with the day number changed, so it never subtracts 24 hours
 * (rule T3). A time inside a daylight-saving gap resolves the way `new Date` resolves it.
 */
function combineOn(base: EpochMs, dayOffset: number, hhmm: string): EpochMs | null {
  const clock = parseClock(hhmm);
  if (!clock) {
    return null;
  }
  const local = new Date(base);
  return new Date(
    local.getFullYear(),
    local.getMonth(),
    local.getDate() + dayOffset,
    clock.hour,
    clock.minute,
    clock.second,
  ).getTime();
}

/**
 * Joins a day choice and a 24-hour time into epoch ms (PD3). "today" and "yesterday" are the local
 * calendar dates before and after `base`'s date. Returns null for an invalid time.
 */
export function combineDayAndTime(base: EpochMs, day: DayChoice, hhmm: string): EpochMs | null {
  return combineOn(base, day === 'yesterday' ? -1 : 0, hhmm);
}

/** Joins the local calendar date of `base` and a 24-hour time into epoch ms. Null for an invalid time. */
export function combineWithDateOf(base: EpochMs, hhmm: string): EpochMs | null {
  return combineOn(base, 0, hhmm);
}

/** Splits an instant into a Day choice and a "HH:MM" time (PD3). `day` is null if `at` is on neither date. */
export function splitDayAndTime(
  at: EpochMs,
  now: EpochMs,
): { day: DayChoice | null; hhmm: string } {
  const local = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hhmm = `${pad(local.getHours())}:${pad(local.getMinutes())}`;

  const yesterdayStart = combineDayAndTime(now, 'yesterday', '00:00');
  let day: DayChoice | null = null;
  if (isSameLocalDay(at, now)) {
    day = 'today';
  } else if (yesterdayStart !== null && isSameLocalDay(at, yesterdayStart)) {
    day = 'yesterday';
  }
  return { day, hhmm };
}

/** True when both instants fall on the same local calendar date. */
export function isSameLocalDay(a: EpochMs, b: EpochMs): boolean {
  return dayContaining(a).start === dayContaining(b).start;
}
