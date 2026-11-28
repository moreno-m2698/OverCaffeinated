import { dayContaining } from '@/domain/time/day';
import type { TimeRange } from '@/domain/types';

const HOUR_MS = 3_600_000;

// Zone-specific cases run only in their own zone (feature 002, PD4). Expected instants are written
// as ISO strings with explicit offsets, so they don't depend on the code under test.
const activeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const inZone = (zone: string): typeof describe => (activeZone === zone ? describe : describe.skip);

const iso = (text: string): number => Date.parse(text);
const hoursIn = (range: TimeRange): number => (range.end - range.start) / HOUR_MS;

describe('dayContaining, every zone (T3)', () => {
  it('T3: an ordinary June day runs from local midnight to local midnight and is 24 hours', () => {
    const day = dayContaining(new Date(2026, 5, 15, 12).getTime());
    expect(day.start).toBe(new Date(2026, 5, 15).getTime());
    expect(day.end).toBe(new Date(2026, 5, 16).getTime());
    expect(hoursIn(day)).toBe(24);
  });

  it('T3: every moment of a day maps to that day, and the day after its end is the next day', () => {
    const day = dayContaining(new Date(2026, 5, 15, 12).getTime());
    expect(dayContaining(day.start)).toEqual(day);
    expect(dayContaining(day.end - 1)).toEqual(day);
    expect(dayContaining(day.end)).toEqual({ start: day.end, end: new Date(2026, 5, 17).getTime() });
  });

  it('T3: a moment that is not finite throws an error naming "at"', () => {
    expect(() => dayContaining(Number.NaN)).toThrow(/at/);
    expect(() => dayContaining(Number.POSITIVE_INFINITY)).toThrow(/at/);
  });
});

inZone('America/New_York')('dayContaining, America/New_York (T3)', () => {
  it('T3: 2026-03-08 (DST starts) is 23 hours and runs from 00:00 EST to 00:00 EDT', () => {
    const day = dayContaining(iso('2026-03-08T12:00:00-04:00'));
    expect(day).toEqual({
      start: iso('2026-03-08T00:00:00-05:00'),
      end: iso('2026-03-09T00:00:00-04:00'),
    });
    expect(hoursIn(day)).toBe(23);
  });

  it('T3: 2026-11-01 (DST ends) is 25 hours and runs from 00:00 EDT to 00:00 EST', () => {
    const day = dayContaining(iso('2026-11-01T12:00:00-05:00'));
    expect(day).toEqual({
      start: iso('2026-11-01T00:00:00-04:00'),
      end: iso('2026-11-02T00:00:00-05:00'),
    });
    expect(hoursIn(day)).toBe(25);
  });

  it('T3: the first 01:30 and the second 01:45 on 2026-11-01 are in the same day', () => {
    const first = dayContaining(iso('2026-11-01T01:30:00-04:00'));
    const second = dayContaining(iso('2026-11-01T01:45:00-05:00'));
    expect(second).toEqual(first);
  });
});

inZone('Europe/London')('dayContaining, Europe/London (T3)', () => {
  it('T3: 2026-03-29 (DST starts) is 23 hours', () => {
    const day = dayContaining(iso('2026-03-29T12:00:00+01:00'));
    expect(day).toEqual({
      start: iso('2026-03-29T00:00:00+00:00'),
      end: iso('2026-03-30T00:00:00+01:00'),
    });
    expect(hoursIn(day)).toBe(23);
  });

  it('T3: 2026-10-25 (DST ends) is 25 hours', () => {
    const day = dayContaining(iso('2026-10-25T12:00:00+00:00'));
    expect(day).toEqual({
      start: iso('2026-10-25T00:00:00+01:00'),
      end: iso('2026-10-26T00:00:00+00:00'),
    });
    expect(hoursIn(day)).toBe(25);
  });
});

inZone('America/Santiago')('dayContaining, America/Santiago (T3)', () => {
  it('T3: 2026-09-06 starts at 01:00 because midnight is skipped, and is 23 hours', () => {
    const day = dayContaining(iso('2026-09-06T12:00:00-03:00'));
    expect(day.start).toBe(iso('2026-09-06T01:00:00-03:00'));
    expect(day.end).toBe(iso('2026-09-07T00:00:00-03:00'));
    expect(hoursIn(day)).toBe(23);
  });

  it('T3: 2026-04-04 (DST ends at midnight) is 25 hours', () => {
    const day = dayContaining(iso('2026-04-04T12:00:00-03:00'));
    expect(day).toEqual({
      start: iso('2026-04-04T00:00:00-03:00'),
      end: iso('2026-04-05T00:00:00-04:00'),
    });
    expect(hoursIn(day)).toBe(25);
  });
});

inZone('Australia/Sydney')('dayContaining, Australia/Sydney (T3)', () => {
  it('T3: 2026-10-04 (DST starts) is 23 hours', () => {
    const day = dayContaining(iso('2026-10-04T12:00:00+11:00'));
    expect(day).toEqual({
      start: iso('2026-10-04T00:00:00+10:00'),
      end: iso('2026-10-05T00:00:00+11:00'),
    });
    expect(hoursIn(day)).toBe(23);
  });

  it('T3: 2026-04-05 (DST ends) is 25 hours', () => {
    const day = dayContaining(iso('2026-04-05T12:00:00+10:00'));
    expect(day).toEqual({
      start: iso('2026-04-05T00:00:00+11:00'),
      end: iso('2026-04-06T00:00:00+10:00'),
    });
    expect(hoursIn(day)).toBe(25);
  });
});

inZone('Australia/Lord_Howe')('dayContaining, Australia/Lord_Howe (T3)', () => {
  it('T3: 2026-10-04 (DST starts, 30-minute shift) is 23.5 hours', () => {
    const day = dayContaining(iso('2026-10-04T12:00:00+11:00'));
    expect(day).toEqual({
      start: iso('2026-10-04T00:00:00+10:30'),
      end: iso('2026-10-05T00:00:00+11:00'),
    });
    expect(hoursIn(day)).toBe(23.5);
  });

  it('T3: 2026-04-05 (DST ends, 30-minute shift) is 24.5 hours', () => {
    const day = dayContaining(iso('2026-04-05T12:00:00+10:30'));
    expect(day).toEqual({
      start: iso('2026-04-05T00:00:00+11:00'),
      end: iso('2026-04-06T00:00:00+10:30'),
    });
    expect(hoursIn(day)).toBe(24.5);
  });
});

inZone('Asia/Tokyo')('dayContaining, Asia/Tokyo (T3)', () => {
  it('T3: every day of 2026 is 24 hours, because Tokyo has no daylight saving', () => {
    for (let dayOfYear = 0; dayOfYear < 365; dayOfYear += 1) {
      const day = dayContaining(new Date(2026, 0, 1 + dayOfYear, 12).getTime());
      expect(hoursIn(day)).toBe(24);
    }
  });
});
