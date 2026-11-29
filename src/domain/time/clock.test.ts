import { formatClockTime, formatMoment } from '@/domain/time/clock';

// Some locales put a narrow no-break space before AM and PM. Tests compare with plain spaces.
const plain = (text: string): string => text.replace(/[  ]/g, ' ');

describe('PD6: formatClockTime', () => {
  it('PD6: en-US shows 12-hour times with AM or PM', () => {
    expect(plain(formatClockTime({ hour: 7, minute: 0 }, 'en-US'))).toBe('7:00 AM');
    expect(plain(formatClockTime({ hour: 23, minute: 30 }, 'en-US'))).toBe('11:30 PM');
    expect(plain(formatClockTime({ hour: 0, minute: 5 }, 'en-US'))).toBe('12:05 AM');
    expect(plain(formatClockTime({ hour: 12, minute: 0 }, 'en-US'))).toBe('12:00 PM');
  });

  it('PD6: en-GB shows 24-hour times, with no AM or PM', () => {
    // With `hour: 'numeric'` (PD6), the runtime's en-GB output has no leading zero: "7:00", not "07:00".
    expect(plain(formatClockTime({ hour: 7, minute: 0 }, 'en-GB'))).toBe('7:00');
    expect(plain(formatClockTime({ hour: 23, minute: 55 }, 'en-GB'))).toBe('23:55');
  });

  it('PD6: throws for a time that is not a valid clock time', () => {
    expect(() => formatClockTime({ hour: 24, minute: 0 }, 'en-US')).toThrow(/hour/);
    expect(() => formatClockTime({ hour: 12, minute: 60 }, 'en-US')).toThrow(/minute/);
    expect(() => formatClockTime({ hour: 12.5, minute: 0 }, 'en-US')).toThrow(/hour/);
    expect(() => formatClockTime({ hour: 12, minute: NaN }, 'en-US')).toThrow(/minute/);
  });
});

describe('formatMoment (feature 005 PD5, C6)', () => {
  it('C6: en-US shows a local moment as a 12-hour time with AM or PM', () => {
    expect(plain(formatMoment(new Date(2026, 5, 15, 10, 45).getTime(), 'en-US'))).toBe('10:45 AM');
    expect(plain(formatMoment(new Date(2026, 5, 15, 23, 0).getTime(), 'en-US'))).toBe('11:00 PM');
    expect(plain(formatMoment(new Date(2026, 5, 15, 0, 5).getTime(), 'en-US'))).toBe('12:05 AM');
  });

  it('C6: en-GB shows a local moment as a 24-hour time, with no AM or PM', () => {
    expect(plain(formatMoment(new Date(2026, 5, 15, 7, 0).getTime(), 'en-GB'))).toBe('7:00');
    expect(plain(formatMoment(new Date(2026, 5, 15, 22, 45).getTime(), 'en-GB'))).toBe('22:45');
  });

  it('C6: a moment with minutes shows them, and a time on the hour shows :00', () => {
    expect(plain(formatMoment(new Date(2026, 5, 15, 9, 5).getTime(), 'en-US'))).toBe('9:05 AM');
    expect(plain(formatMoment(new Date(2026, 5, 15, 9, 0).getTime(), 'en-US'))).toBe('9:00 AM');
  });
});
