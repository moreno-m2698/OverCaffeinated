import { isValidBedtime, isValidSleepMinutes, previewWakeTime, previousSleepWindow, SLEEP_MINUTES, sleepWindowFor } from '@/domain/time/sleep';
import type { ClockTime, TimeRange } from '@/domain/types';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

// Zone-specific cases run only in their own zone (feature 002, PD4). Expected instants are written
// as ISO strings with explicit offsets, so they don't depend on the code under test.
const activeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const inZone = (zone: string): typeof describe => (activeZone === zone ? describe : describe.skip);

const iso = (text: string): number => Date.parse(text);
/** A local time on an ordinary date. The month is 1-based here. */
const local = (year: number, month: number, date: number, hour = 0, minute = 0): number =>
  new Date(year, month - 1, date, hour, minute).getTime();

const BEDTIME_23: ClockTime = { hour: 23, minute: 0 };
const BEDTIME_0100: ClockTime = { hour: 1, minute: 0 };
const EIGHT_HOURS = 480;

describe('SLEEP_MINUTES (T4)', () => {
  it('T4: durations run from 0 to 1440 minutes in 5-minute steps', () => {
    expect(SLEEP_MINUTES).toEqual({ min: 0, max: 1440, step: 5 });
  });
});

describe('sleepWindowFor, every zone, ordinary dates (T4, T5)', () => {
  it('T5: at 22:00 the relevant window is tonight, 23:00 to 07:00', () => {
    expect(sleepWindowFor(local(2026, 6, 15, 22), BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 15, 23),
      end: local(2026, 6, 16, 7),
    });
  });

  it('T5: at 01:00 the relevant window is the one that started last night', () => {
    expect(sleepWindowFor(local(2026, 6, 16, 1), BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 15, 23),
      end: local(2026, 6, 16, 7),
    });
  });

  it('T5: at 08:00 the relevant window is tonight, the next one, since 07:00 has ended it', () => {
    expect(sleepWindowFor(local(2026, 6, 16, 8), BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 16, 23),
      end: local(2026, 6, 17, 7),
    });
  });

  it('T5: with bedtime 01:00 and 8 hours, 01:00 to 09:00 is contained, and 22:00 and 09:00 are not', () => {
    expect(sleepWindowFor(local(2026, 6, 16, 22), BEDTIME_0100, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 17, 1),
      end: local(2026, 6, 17, 9),
    });
    expect(sleepWindowFor(local(2026, 6, 16, 1), BEDTIME_0100, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 16, 1),
      end: local(2026, 6, 16, 9),
    });
    expect(sleepWindowFor(local(2026, 6, 16, 8), BEDTIME_0100, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 16, 1),
      end: local(2026, 6, 16, 9),
    });
    expect(sleepWindowFor(local(2026, 6, 16, 9), BEDTIME_0100, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 17, 1),
      end: local(2026, 6, 17, 9),
    });
  });

  it('T4: a 0-minute window is empty, and at exactly 23:00 maps to the next night\'s empty window', () => {
    expect(sleepWindowFor(local(2026, 6, 15, 23), BEDTIME_23, 0)).toEqual({
      start: local(2026, 6, 16, 23),
      end: local(2026, 6, 16, 23),
    });
  });

  it('T4: a 0-minute window at 22:00 maps to tonight\'s empty window', () => {
    expect(sleepWindowFor(local(2026, 6, 15, 22), BEDTIME_23, 0)).toEqual({
      start: local(2026, 6, 15, 23),
      end: local(2026, 6, 15, 23),
    });
  });

  it('T5: a 1,440-minute window contains every moment, and the latest window that contains it is chosen', () => {
    expect(sleepWindowFor(local(2026, 6, 15, 12), BEDTIME_23, 1440)).toEqual({
      start: local(2026, 6, 14, 23),
      end: local(2026, 6, 15, 23),
    });
    expect(sleepWindowFor(local(2026, 6, 15, 23), BEDTIME_23, 1440)).toEqual({
      start: local(2026, 6, 15, 23),
      end: local(2026, 6, 16, 23),
    });
  });

  it('T4: the window lasts exactly its duration in elapsed time, on every day of 2026', () => {
    for (let dayOfYear = 0; dayOfYear < 365; dayOfYear += 1) {
      const window = sleepWindowFor(local(2026, 1, 1 + dayOfYear, 12), BEDTIME_23, EIGHT_HOURS);
      expect(window.end - window.start).toBe(8 * HOUR_MS);
    }
  });

  it('T4: durations of 3, -5, 1,445, and 7.5 minutes throw an error naming sleepMinutes', () => {
    for (const minutes of [3, -5, 1445, 7.5]) {
      expect(() => sleepWindowFor(local(2026, 6, 15, 12), BEDTIME_23, minutes)).toThrow(/sleepMinutes/);
    }
  });

  it('T4: a bedtime at 23:02 throws an error naming bedtime.minute', () => {
    expect(() => sleepWindowFor(local(2026, 6, 15, 12), { hour: 23, minute: 2 }, EIGHT_HOURS)).toThrow(
      /bedtime\.minute/
    );
  });

  it('T4: a bedtime whose hour or minute is out of range throws an error', () => {
    expect(() => sleepWindowFor(local(2026, 6, 15, 12), { hour: 24, minute: 0 }, EIGHT_HOURS)).toThrow(
      /bedtime\.hour/
    );
    expect(() => sleepWindowFor(local(2026, 6, 15, 12), { hour: 23, minute: 60 }, EIGHT_HOURS)).toThrow(
      /bedtime\.minute/
    );
  });

  it('T5: a moment that isn\'t finite throws an error naming "at"', () => {
    expect(() => sleepWindowFor(Number.NaN, BEDTIME_23, EIGHT_HOURS)).toThrow(/\bat\b/);
  });
});

describe('previousSleepWindow, every zone, ordinary dates (T7)', () => {
  it('T7: the previous window of June 15\'s 23:00 window starts at 23:00 on June 14', () => {
    const tonight: TimeRange = { start: local(2026, 6, 15, 23), end: local(2026, 6, 16, 7) };
    expect(previousSleepWindow(tonight, BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: local(2026, 6, 14, 23),
      end: local(2026, 6, 15, 7),
    });
  });

  it('T4: previousSleepWindow rejects an invalid duration', () => {
    const tonight: TimeRange = { start: local(2026, 6, 15, 23), end: local(2026, 6, 16, 7) };
    expect(() => previousSleepWindow(tonight, BEDTIME_23, 3)).toThrow(/sleepMinutes/);
  });
});

describe('previewWakeTime, every zone (T8)', () => {
  it('T8: 23:00 + 480 min previews 07:00 on the next day', () => {
    expect(previewWakeTime({ hour: 23, minute: 0 }, 480)).toEqual({
      time: { hour: 7, minute: 0 },
      nextDay: true,
    });
  });

  it('T8: 01:00 + 480 min previews 09:00 on the same day', () => {
    expect(previewWakeTime({ hour: 1, minute: 0 }, 480)).toEqual({
      time: { hour: 9, minute: 0 },
      nextDay: false,
    });
  });

  it('T8: 22:30 + 90 min previews 00:00 on the next day', () => {
    expect(previewWakeTime({ hour: 22, minute: 30 }, 90)).toEqual({
      time: { hour: 0, minute: 0 },
      nextDay: true,
    });
  });

  it('T8: 23:00 + 0 min previews 23:00 on the same day', () => {
    expect(previewWakeTime({ hour: 23, minute: 0 }, 0)).toEqual({
      time: { hour: 23, minute: 0 },
      nextDay: false,
    });
  });

  it('T8: 23:00 + 1,440 min previews 23:00 on the next day', () => {
    expect(previewWakeTime({ hour: 23, minute: 0 }, 1440)).toEqual({
      time: { hour: 23, minute: 0 },
      nextDay: true,
    });
  });

  it('T8: a bedtime of 23:02 throws an error naming bedtime.minute', () => {
    expect(() => previewWakeTime({ hour: 23, minute: 2 }, 480)).toThrow(/bedtime\.minute/);
  });

  it('T4: a duration of 1,445 minutes throws an error naming sleepMinutes', () => {
    expect(() => previewWakeTime({ hour: 23, minute: 0 }, 1445)).toThrow(/sleepMinutes/);
  });
});

inZone('America/New_York')('New York daylight saving (T6, T7, T8)', () => {
  it('T6: a 02:30 bedtime on 2026-03-08, which is skipped, starts at 03:30 EDT and lasts 8 hours', () => {
    expect(sleepWindowFor(iso('2026-03-07T22:00:00-05:00'), { hour: 2, minute: 30 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-03-08T03:30:00-04:00'),
      end: iso('2026-03-08T11:30:00-04:00'),
    });
  });

  it('T6: a 01:30 bedtime on 2026-11-01, which repeats, resolves to the first 01:30 (EDT)', () => {
    expect(sleepWindowFor(iso('2026-10-31T12:00:00-04:00'), { hour: 1, minute: 30 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-11-01T01:30:00-04:00'),
      end: iso('2026-11-01T08:30:00-05:00'),
    });
  });

  it('T5: the second 01:45 on 2026-11-01 (EST) is inside the window that began at the first 01:30', () => {
    expect(sleepWindowFor(iso('2026-11-01T01:45:00-05:00'), { hour: 1, minute: 30 }, EIGHT_HOURS).start).toBe(
      iso('2026-11-01T01:30:00-04:00')
    );
  });

  it('T6: 23:00 on 2026-03-07 with 8 hours ends at 08:00 EDT on the night DST starts', () => {
    expect(sleepWindowFor(iso('2026-03-07T22:00:00-05:00'), BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: iso('2026-03-07T23:00:00-05:00'),
      end: iso('2026-03-08T08:00:00-04:00'),
    });
  });

  it('T6: 23:00 on 2026-10-31 with 8 hours ends at 06:00 EST on the night DST ends', () => {
    expect(sleepWindowFor(iso('2026-10-31T22:00:00-04:00'), BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: iso('2026-10-31T23:00:00-04:00'),
      end: iso('2026-11-01T06:00:00-05:00'),
    });
  });

  it('T8: the preview for 23:00 + 480 min on the night DST starts is still 07:00, while the real window ends at 08:00', () => {
    expect(previewWakeTime(BEDTIME_23, EIGHT_HOURS)).toEqual({ time: { hour: 7, minute: 0 }, nextDay: true });
    expect(sleepWindowFor(iso('2026-03-07T22:00:00-05:00'), BEDTIME_23, EIGHT_HOURS).end).toBe(
      iso('2026-03-08T08:00:00-04:00')
    );
  });

  it('T7: the previous window of tonight\'s 23:00 window starts at 23:00 the night before, across the March change', () => {
    const tonight = sleepWindowFor(iso('2026-03-08T12:00:00-04:00'), BEDTIME_23, EIGHT_HOURS);
    expect(tonight.start).toBe(iso('2026-03-08T23:00:00-04:00'));
    expect(previousSleepWindow(tonight, BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: iso('2026-03-07T23:00:00-05:00'),
      end: iso('2026-03-08T08:00:00-04:00'),
    });
  });

  it('T7: the previous window of tonight\'s 23:00 window starts at 23:00 the night before, across the November change', () => {
    const tonight = sleepWindowFor(iso('2026-11-01T12:00:00-05:00'), BEDTIME_23, EIGHT_HOURS);
    expect(tonight.start).toBe(iso('2026-11-01T23:00:00-05:00'));
    expect(previousSleepWindow(tonight, BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: iso('2026-10-31T23:00:00-04:00'),
      end: iso('2026-11-01T06:00:00-05:00'),
    });
  });

  it('T7: the previous window of a skipped 02:30 bedtime keeps its own date, 2026-03-07 at 02:30 EST', () => {
    const window = sleepWindowFor(iso('2026-03-07T22:00:00-05:00'), { hour: 2, minute: 30 }, EIGHT_HOURS);
    expect(previousSleepWindow(window, { hour: 2, minute: 30 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-03-07T02:30:00-05:00'),
      end: iso('2026-03-07T10:30:00-05:00'),
    });
  });

  it('T5: on the 25-hour night of 2026-11-01, a 24-hour window leaves 22:30 uncovered, so the next window (23:00) is returned', () => {
    // The 23:00 window from 2026-10-31 ends at 22:00 EST on 2026-11-01, so 22:30 falls between windows.
    expect(sleepWindowFor(iso('2026-11-01T22:30:00-05:00'), BEDTIME_23, 1440)).toEqual({
      start: iso('2026-11-01T23:00:00-05:00'),
      end: iso('2026-11-02T23:00:00-05:00'),
    });
  });

  it('T5: on the 23-hour night of 2026-03-08, two 24-hour windows overlap at 23:30, and the one that started most recently is returned', () => {
    // The 23:00 window from 2026-03-07 (EST) ends 24 hours later, at 00:00 EDT on 2026-03-09.
    // The 23:00 EDT window on 2026-03-08 starts an hour before that, so both contain 23:30.
    expect(sleepWindowFor(iso('2026-03-08T23:30:00-04:00'), BEDTIME_23, 1440)).toEqual({
      start: iso('2026-03-08T23:00:00-04:00'),
      end: iso('2026-03-09T23:00:00-04:00'),
    });
  });
});

inZone('America/Santiago')('Santiago skipped midnight (T6, T7)', () => {
  it('T6: a 00:00 bedtime on 2026-09-06, when midnight is skipped, starts at 01:00 and lasts 8 hours', () => {
    expect(sleepWindowFor(iso('2026-09-05T20:00:00-04:00'), { hour: 0, minute: 0 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-09-06T01:00:00-03:00'),
      end: iso('2026-09-06T09:00:00-03:00'),
    });
  });

  it('T7: the previous window of that shifted midnight starts at 00:00 on 2026-09-05', () => {
    const window = sleepWindowFor(iso('2026-09-05T20:00:00-04:00'), { hour: 0, minute: 0 }, EIGHT_HOURS);
    expect(previousSleepWindow(window, { hour: 0, minute: 0 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-09-05T00:00:00-04:00'),
      end: iso('2026-09-05T08:00:00-04:00'),
    });
  });
});

inZone('Australia/Sydney')('Sydney daylight saving (T6, T7)', () => {
  it('T6: 23:00 on 2026-04-04 with 8 hours ends at 06:00 AEST, because the clocks fall back at 03:00 on 2026-04-05', () => {
    expect(sleepWindowFor(iso('2026-04-04T12:00:00+11:00'), BEDTIME_23, EIGHT_HOURS)).toEqual({
      start: iso('2026-04-04T23:00:00+11:00'),
      end: iso('2026-04-05T06:00:00+10:00'),
    });
  });

  it('T6: a 02:30 bedtime on 2026-10-04, which is skipped, starts at 03:30 AEDT', () => {
    expect(sleepWindowFor(iso('2026-10-03T12:00:00+10:00'), { hour: 2, minute: 30 }, EIGHT_HOURS).start).toBe(
      iso('2026-10-04T03:30:00+11:00')
    );
  });

  it('T7: the previous window across both Sydney changes starts at 23:00 the night before', () => {
    const october = sleepWindowFor(iso('2026-10-04T12:00:00+10:00'), BEDTIME_23, EIGHT_HOURS);
    expect(october.start).toBe(iso('2026-10-04T23:00:00+11:00'));
    expect(previousSleepWindow(october, BEDTIME_23, EIGHT_HOURS).start).toBe(iso('2026-10-03T23:00:00+10:00'));

    const april = sleepWindowFor(iso('2026-04-05T12:00:00+10:00'), BEDTIME_23, EIGHT_HOURS);
    expect(april.start).toBe(iso('2026-04-05T23:00:00+10:00'));
    expect(previousSleepWindow(april, BEDTIME_23, EIGHT_HOURS).start).toBe(iso('2026-04-04T23:00:00+11:00'));
  });
});

inZone('Europe/London')('London daylight saving (T6)', () => {
  it('T6: a 01:30 bedtime on 2026-03-29, which is skipped, starts at 02:30 BST', () => {
    expect(sleepWindowFor(iso('2026-03-28T12:00:00+00:00'), { hour: 1, minute: 30 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-03-29T02:30:00+01:00'),
      end: iso('2026-03-29T10:30:00+01:00'),
    });
  });
});

inZone('Australia/Lord_Howe')('Lord Howe 30-minute shift (T6)', () => {
  it('T6: a 02:10 bedtime on 2026-10-04, which falls in the 30-minute gap, starts at 02:40 AEDT', () => {
    expect(sleepWindowFor(iso('2026-10-03T22:00:00+10:30'), { hour: 2, minute: 10 }, EIGHT_HOURS)).toEqual({
      start: iso('2026-10-04T02:40:00+11:00'),
      end: iso('2026-10-04T10:40:00+11:00'),
    });
  });

  it('T6: a 01:45 bedtime on 2026-04-05, which repeats, resolves to the first occurrence (+11:00)', () => {
    expect(sleepWindowFor(iso('2026-04-04T12:00:00+11:00'), { hour: 1, minute: 45 }, EIGHT_HOURS).start).toBe(
      iso('2026-04-05T01:45:00+11:00')
    );
  });
});

inZone('Asia/Tokyo')('Tokyo, no daylight saving (T6)', () => {
  it('T6: 02:10 on 2026-10-04 is an ordinary bedtime in Tokyo, with no shift', () => {
    expect(sleepWindowFor(iso('2026-10-03T22:00:00+09:00'), { hour: 2, minute: 10 }, EIGHT_HOURS).start).toBe(
      iso('2026-10-04T02:10:00+09:00')
    );
  });
});

describe('isValidBedtime and isValidSleepMinutes (T4, PD5)', () => {
  it('T4: accepts every 5-minute bedtime in every hour', () => {
    for (let hour = 0; hour <= 23; hour++) {
      for (let minute = 0; minute <= 55; minute += 5) {
        expect(isValidBedtime({ hour, minute })).toBe(true);
      }
    }
  });

  it('T4: rejects off-step minutes, out-of-range hours and minutes, and non-integers', () => {
    for (const minute of [1, 2, 3, 4, 6, 58, 59, 60, -5]) {
      expect(isValidBedtime({ hour: 12, minute })).toBe(false);
    }
    for (const hour of [-1, 24, 12.5, NaN, Infinity]) {
      expect(isValidBedtime({ hour, minute: 0 })).toBe(false);
    }
    expect(isValidBedtime({ hour: 12, minute: 2.5 })).toBe(false);
  });

  it('T4: rejects non-objects, strings, arrays, and objects with extra or missing fields', () => {
    expect(isValidBedtime(null)).toBe(false);
    expect(isValidBedtime(undefined)).toBe(false);
    expect(isValidBedtime('12:00')).toBe(false);
    expect(isValidBedtime(720)).toBe(false);
    expect(isValidBedtime([12, 0])).toBe(false);
    expect(isValidBedtime({ hour: 12 })).toBe(false);
    expect(isValidBedtime({ minute: 0 })).toBe(false);
    expect(isValidBedtime({ hour: 12, minute: 0, second: 0 })).toBe(false);
    expect(isValidBedtime({ hour: '12', minute: 0 })).toBe(false);
  });

  it('T4: accepts every multiple of 5 from 0 to 1440 and rejects everything else', () => {
    for (let minutes = SLEEP_MINUTES.min; minutes <= SLEEP_MINUTES.max; minutes += SLEEP_MINUTES.step) {
      expect(isValidSleepMinutes(minutes)).toBe(true);
    }
    for (const minutes of [-5, 1, 2, 1441, 1445, 480.5, NaN, Infinity, '480', null, undefined]) {
      expect(isValidSleepMinutes(minutes)).toBe(false);
    }
  });
});
