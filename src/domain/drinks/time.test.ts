import {
  BACKDATE_LIMIT_MS,
  FUTURE_TOLERANCE_MS,
  combineDayAndTime,
  combineWithDateOf,
  loggedTimeError,
  splitDayAndTime,
} from '@/domain/drinks/time';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

// Each test's "now" is a fixed local time, so the cases don't depend on the machine's clock.
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();

describe('loggedTimeError (feature 003 behavior 11, rule C2)', () => {
  it('C2: the limits are 24 hours back and 1 minute ahead', () => {
    expect(BACKDATE_LIMIT_MS).toBe(24 * HOUR_MS);
    expect(FUTURE_TOLERANCE_MS).toBe(MINUTE_MS);
  });

  it('C2: 2 hours ago is accepted', () => {
    expect(loggedTimeError(NOW - 2 * HOUR_MS, NOW)).toBeNull();
  });

  it('C2: exactly 24 hours ago is accepted', () => {
    expect(loggedTimeError(NOW - 24 * HOUR_MS, NOW)).toBeNull();
  });

  it('C2: 1 ms before 24 hours ago is too early', () => {
    expect(loggedTimeError(NOW - 24 * HOUR_MS - 1, NOW)).toBe('too-early');
  });

  it('C2: 25 hours ago is too early', () => {
    expect(loggedTimeError(NOW - 25 * HOUR_MS, NOW)).toBe('too-early');
  });

  it('C2: now is accepted', () => {
    expect(loggedTimeError(NOW, NOW)).toBeNull();
  });

  it('C2: exactly 1 minute ahead is accepted', () => {
    expect(loggedTimeError(NOW + MINUTE_MS, NOW)).toBeNull();
  });

  it('C2: 1 minute and 1 ms ahead is in the future', () => {
    expect(loggedTimeError(NOW + MINUTE_MS + 1, NOW)).toBe('in-future');
  });

  it('C2: 5 minutes ahead is in the future', () => {
    expect(loggedTimeError(NOW + 5 * MINUTE_MS, NOW)).toBe('in-future');
  });
});

describe('combineDayAndTime (feature 003c PD3)', () => {
  it('joins today and a 24-hour time on the local date of base', () => {
    expect(combineDayAndTime(NOW, 'today', '09:15')).toBe(new Date(2026, 5, 15, 9, 15).getTime());
  });

  it('uses the previous calendar date for yesterday', () => {
    expect(combineDayAndTime(NOW, 'yesterday', '23:50')).toBe(
      new Date(2026, 5, 14, 23, 50).getTime(),
    );
  });

  it('accepts HH:MM:SS from a time input with seconds, keeping the seconds', () => {
    expect(combineDayAndTime(NOW, 'today', '09:15:30')).toBe(
      new Date(2026, 5, 15, 9, 15, 30).getTime(),
    );
  });

  it('accepts midnight and the last minute of the day', () => {
    expect(combineDayAndTime(NOW, 'today', '00:00')).toBe(new Date(2026, 5, 15).getTime());
    expect(combineDayAndTime(NOW, 'today', '23:59')).toBe(
      new Date(2026, 5, 15, 23, 59).getTime(),
    );
  });

  it.each(['', '9:15', '24:00', '12:60', '12:30:61', 'noon', '12:3', '12:30 pm', '12-30'])(
    'returns null for the invalid time %j',
    (hhmm) => {
      expect(combineDayAndTime(NOW, 'today', hhmm)).toBeNull();
    },
  );

  it('DST case: today at 02:30 on 2026-03-08 in New York resolves like new Date(2026, 2, 8, 2, 30)', () => {
    const dstNow = new Date(2026, 2, 8, 12, 0, 0).getTime();
    expect(combineDayAndTime(dstNow, 'today', '02:30')).toBe(
      new Date(2026, 2, 8, 2, 30).getTime(),
    );
  });

  it('combineWithDateOf keeps the local date of base and uses the given time', () => {
    const twoDaysAgo = new Date(2026, 5, 13, 8, 0).getTime();
    expect(combineWithDateOf(twoDaysAgo, '17:45')).toBe(new Date(2026, 5, 13, 17, 45).getTime());
    expect(combineWithDateOf(twoDaysAgo, 'nope')).toBeNull();
  });
});

describe('splitDayAndTime (feature 003c PD3)', () => {
  it('a drink earlier today is "today" with its HH:MM', () => {
    expect(splitDayAndTime(new Date(2026, 5, 15, 9, 5).getTime(), NOW)).toEqual({
      day: 'today',
      hhmm: '09:05',
    });
  });

  it('a drink from yesterday is "yesterday"', () => {
    expect(splitDayAndTime(new Date(2026, 5, 14, 23, 50).getTime(), NOW)).toEqual({
      day: 'yesterday',
      hhmm: '23:50',
    });
  });

  it('a drink on neither date has a null day', () => {
    expect(splitDayAndTime(new Date(2026, 5, 13, 8, 0).getTime(), NOW)).toEqual({
      day: null,
      hhmm: '08:00',
    });
  });

  it('a drink on tomorrow has a null day', () => {
    expect(splitDayAndTime(new Date(2026, 5, 16, 1, 0).getTime(), NOW)).toEqual({
      day: null,
      hhmm: '01:00',
    });
  });

  it('round trips: split then combine gives back the same minute', () => {
    const at = new Date(2026, 5, 14, 7, 42, 0).getTime();
    const parts = splitDayAndTime(at, NOW);
    expect(parts.day).toBe('yesterday');
    expect(combineDayAndTime(NOW, parts.day!, parts.hhmm)).toBe(at);
  });

  it('round trips for today at midnight and at 23:59', () => {
    for (const at of [new Date(2026, 5, 15, 0, 0).getTime(), new Date(2026, 5, 15, 23, 59).getTime()]) {
      const parts = splitDayAndTime(at, NOW);
      expect(combineDayAndTime(NOW, 'today', parts.hhmm)).toBe(at);
    }
  });

  it('the boundary of yesterday: 00:00 yesterday is yesterday, and the moment before it is not', () => {
    const yesterdayStart = new Date(2026, 5, 14).getTime();
    expect(splitDayAndTime(yesterdayStart, NOW).day).toBe('yesterday');
    expect(splitDayAndTime(yesterdayStart - 1, NOW).day).toBe(null);
  });
});
