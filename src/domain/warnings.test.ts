import { paramsFor } from '@/domain/caffeine/profiles';
import { dashboardQueryRange } from '@/domain/dashboard';
import { formatMoment } from '@/domain/time/clock';
import { dayContaining } from '@/domain/time/day';
import type { ClockTime, EpochMs, Settings } from '@/domain/types';
import { warningQueryRange, warningSummary, warningText, warningsFor } from '@/domain/warnings';
import type { IntakeWarning, WarningDrink, WarningInput } from '@/domain/warnings.types';

// Ordinary dates only, built with local Date constructors, so the expectations hold in every zone.
// The month is 1-based here.
const local = (year: number, month: number, date: number, hour = 0, minute = 0): number =>
  new Date(year, month - 1, date, hour, minute).getTime();

const BEDTIME_23: ClockTime = { hour: 23, minute: 0 };
const EIGHT_HOURS = 480;

const settingsWith = (overrides: Partial<Settings> = {}): Settings => ({
  bedtime: BEDTIME_23,
  sleepMinutes: EIGHT_HOURS,
  sleepThresholdMg: 30,
  dailyLimitMg: 400,
  volumeUnit: null,
  profile: 'average',
  ...overrides,
});

const PARAMS = paramsFor('average');

// Preset amounts (AC1–AC7): brewed coffee 95, black tea 47, green tea 25, espresso 63, decaf 15 mg.
const COFFEE = 95;
const BLACK_TEA = 47;
const GREEN_TEA = 25;
const ESPRESSO = 63;
const DECAF = 15;

const NOON = local(2026, 6, 15, 12);
const drink = (id: string, caffeineMg: number, takenAt: EpochMs): WarningDrink => ({ id, caffeineMg, takenAt });

// Formats times the way the screen does, with plain spaces so the comparisons are stable.
const formatTime = (at: EpochMs): string => formatMoment(at, 'en-US').replace(/[  ]/g, ' ');

/** The input for `warningsFor`, with the defaults the spec's acceptance criteria use. */
function inputWith(overrides: Partial<WarningInput> = {}): WarningInput {
  return {
    now: NOON,
    settings: settingsWith(),
    drinks: [],
    candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 14) },
    params: PARAMS,
    ...overrides,
  };
}

const sleepOf = (ws: IntakeWarning[]) => ws.find((w) => w.kind === 'sleep');
const dailyOf = (ws: IntakeWarning[]) => ws.find((w) => w.kind === 'daily');

describe('W1: sleep check (acceptance criteria 1–4)', () => {
  it('AC1: a 95 mg brewed coffee at 14:00 gives about 28 mg while asleep, and no warning', () => {
    expect(warningsFor(inputWith({ candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 14) } }))).toEqual([]);
  });

  it('AC1: the same coffee at 15:00 gives about 32 mg and a sleep warning', () => {
    const ws = warningsFor(inputWith({ candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 15) } }));
    expect(ws).toHaveLength(1);
    const sleep = sleepOf(ws);
    expect(sleep).toMatchObject({ kind: 'sleep', thresholdMg: 30, inWindow: false });
    expect(sleep?.kind === 'sleep' && Math.round(sleep.mg)).toBe(32);
  });

  it('AC2: a 47 mg black tea at 22:45 warns with "up to 42 mg" (the peak), not the 33 mg at bedtime', () => {
    const ws = warningsFor(inputWith({ candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 15, 22, 45) } }));
    const sleep = sleepOf(ws);
    expect(sleep?.kind === 'sleep' && Math.round(sleep.mg)).toBe(42);
    expect(warningText(sleep!, formatTime).body).toContain('you\'d have up to 42 mg in your system while you sleep');
  });

  it('AC3: at 01:00, inside the window, a 63 mg espresso (peak about 57 mg) warns with "until you wake (7:00 AM)"', () => {
    const now = local(2026, 6, 16, 1);
    const ws = warningsFor(inputWith({ now, candidate: { caffeineMg: ESPRESSO, takenAt: now } }));
    const sleep = sleepOf(ws);
    expect(sleep?.kind === 'sleep' && Math.round(sleep.mg)).toBe(57);
    expect(sleep).toMatchObject({ inWindow: true, window: { start: local(2026, 6, 15, 23), end: local(2026, 6, 16, 7) } });
    const text = warningText(sleep!, formatTime);
    expect(text.body).toContain('in your system until you wake (7:00 AM), above your 30 mg sleep threshold.');
    expect(text.body).not.toContain('while you sleep');
  });

  it('AC4: with no bedtime, there is no sleep warning', () => {
    const ws = warningsFor(
      inputWith({
        settings: settingsWith({ bedtime: null }),
        candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 15) },
      }),
    );
    expect(sleepOf(ws)).toBeUndefined();
  });

  it('AC4: with a 0-minute sleep, the check uses the amount at bedtime', () => {
    // 95 mg at 14:00 is about 28 mg at 23:00 (no warning). At 15:00 it's about 32 mg (warning).
    const settings = settingsWith({ sleepMinutes: 0 });
    expect(sleepOf(warningsFor(inputWith({ settings, candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 14) } })))).toBeUndefined();
    const ws = warningsFor(inputWith({ settings, candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 15) } }));
    const sleep = sleepOf(ws);
    expect(sleep?.kind === 'sleep' && Math.round(sleep.mg)).toBe(32);
    // The empty window reads "at bedtime", not "while you sleep (11:00 PM–11:00 PM)".
    expect(warningText(sleep!, formatTime).body).toContain('in your system at bedtime (11:00 PM), above');
    expect(warningSummary(ws, formatTime)).toBe(
      'May affect your sleep: up to 32 mg at bedtime, above your 30 mg threshold.',
    );
  });

  it('W1: the sleep estimate includes earlier drinks logged today', () => {
    const drinks = [drink('a', COFFEE, local(2026, 6, 15, 14))];
    const ws = warningsFor(inputWith({ drinks, candidate: { caffeineMg: COFFEE, takenAt: local(2026, 6, 15, 15) } }));
    expect(sleepOf(ws)).toBeDefined();
  });
});

describe('W2: daily check (acceptance criteria 5 and 6)', () => {
  // 360 mg logged today: 95 + 95 + 95 + 75, all before noon, so the candidate at 14:00 is today.
  const todayDrinks = [
    drink('a', 95, local(2026, 6, 15, 8)),
    drink('b', 95, local(2026, 6, 15, 9)),
    drink('c', 95, local(2026, 6, 15, 10)),
    drink('d', 75, local(2026, 6, 15, 11)),
  ];
  const at14 = local(2026, 6, 15, 14);

  it('AC5: with 360 mg logged today, a 47 mg tea warns with a 407 mg total', () => {
    const ws = warningsFor(inputWith({ drinks: todayDrinks, candidate: { caffeineMg: BLACK_TEA, takenAt: at14 } }));
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 407, limitMg: 400, day: 'today' });
    expect(warningText(dailyOf(ws)!, formatTime).body).toBe(
      "This drink would bring today's total to 407 mg, above your 400 mg daily guideline.",
    );
  });

  it('AC5: with 360 mg logged today, a 25 mg green tea does not warn (385 mg)', () => {
    const ws = warningsFor(inputWith({ drinks: todayDrinks, candidate: { caffeineMg: GREEN_TEA, takenAt: at14 } }));
    expect(dailyOf(ws)).toBeUndefined();
  });

  it('AC5: a drink backdated to yesterday is checked against yesterday\'s total, and the text says "yesterday\'s"', () => {
    const yesterdayDrinks = [
      drink('y1', 95, local(2026, 6, 14, 8)),
      drink('y2', 95, local(2026, 6, 14, 9)),
      drink('y3', 95, local(2026, 6, 14, 10)),
      drink('y4', 75, local(2026, 6, 14, 11)),
    ];
    const ws = warningsFor(
      inputWith({ drinks: [...yesterdayDrinks, ...todayDrinks], candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 14, 20) } }),
    );
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 407, limitMg: 400, day: 'yesterday' });
    expect(warningText(dailyOf(ws)!, formatTime).body).toBe(
      "This drink would bring yesterday's total to 407 mg, above your 400 mg daily guideline.",
    );
  });

  it('W2: a drink on an older day uses that day\'s total and says "that day\'s"', () => {
    const oldDrinks = [drink('o1', 360, local(2026, 6, 5, 9))];
    const ws = warningsFor(
      inputWith({ drinks: oldDrinks, candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 5, 20) } }),
    );
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 407, limitMg: 400, day: 'other' });
    expect(warningText(dailyOf(ws)!, formatTime).body).toContain("bring that day's total to 407 mg");
  });

  it('W2: drinks on other days do not count toward the candidate\'s day', () => {
    const ws = warningsFor(inputWith({ drinks: todayDrinks, candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 14, 20) } }));
    expect(dailyOf(ws)).toBeUndefined();
  });

  it('W2: a total equal to the guideline is not above it', () => {
    const ws = warningsFor(inputWith({ drinks: todayDrinks, candidate: { caffeineMg: 40, takenAt: at14 } }));
    expect(dailyOf(ws)).toBeUndefined();
  });
});

describe('W3: warn even when already over (acceptance criterion 6)', () => {
  it('AC6: with 450 mg already today, a 15 mg decaf still warns, with 465 mg', () => {
    const drinks = [drink('a', 225, local(2026, 6, 15, 8)), drink('b', 225, local(2026, 6, 15, 9))];
    const ws = warningsFor(inputWith({ drinks, candidate: { caffeineMg: DECAF, takenAt: local(2026, 6, 15, 14) } }));
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 465, limitMg: 400, day: 'today' });
  });
});

describe('W5 through the check: both warnings, sleep first', () => {
  it('returns the sleep warning before the daily warning when both apply', () => {
    const drinks = [drink('a', 360, local(2026, 6, 15, 8))];
    const ws = warningsFor(inputWith({ drinks, candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 15, 22, 45) } }));
    expect(ws.map((w) => w.kind)).toEqual(['sleep', 'daily']);
  });
});

describe('Editing: replacingId (acceptance criterion 7)', () => {
  const at09 = local(2026, 6, 15, 9);

  it('AC7: editing a logged 200 mg drink to 100 mg counts 100 mg, not 300 mg, for the day', () => {
    // 330 mg of other drinks today. Saved drink 200 mg, edited to 100 mg: 430 mg, not 630 mg.
    const drinks = [drink('other', 330, local(2026, 6, 15, 8)), drink('edit', 200, at09)];
    const ws = warningsFor(inputWith({ drinks, replacingId: 'edit', candidate: { caffeineMg: 100, takenAt: at09 } }));
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 430, limitMg: 400, day: 'today' });
  });

  it('AC7: without replacingId the saved version is counted as well', () => {
    const drinks = [drink('other', 330, local(2026, 6, 15, 8)), drink('edit', 200, at09)];
    const ws = warningsFor(inputWith({ drinks, candidate: { caffeineMg: 100, takenAt: at09 } }));
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 630, limitMg: 400, day: 'today' });
  });

  it('AC7: the sleep check replaces the saved version too', () => {
    // A 200 mg drink saved at 15:00 is edited to 95 mg. The sleep check counts only the 95 mg (about
    // 32 mg, a warning), not the saved 200 mg as well (much more).
    const at15 = local(2026, 6, 15, 15);
    const drinks = [drink('edit', 200, at15)];
    const replaced = sleepOf(warningsFor(inputWith({ drinks, replacingId: 'edit', candidate: { caffeineMg: COFFEE, takenAt: at15 } })));
    const counted = sleepOf(warningsFor(inputWith({ drinks, candidate: { caffeineMg: COFFEE, takenAt: at15 } })));
    expect(replaced?.kind === 'sleep' && Math.round(replaced.mg)).toBe(32);
    expect(counted?.kind === 'sleep' && counted.mg).toBeGreaterThan(100);
  });

  it('AC7: editing down to a smaller amount clears the warning', () => {
    const drinks = [drink('edit', 200, at09), drink('other', 250, local(2026, 6, 15, 8))];
    expect(dailyOf(warningsFor(inputWith({ drinks, candidate: { caffeineMg: 200, takenAt: at09 } })))).toBeDefined();
    expect(dailyOf(warningsFor(inputWith({ drinks, replacingId: 'edit', candidate: { caffeineMg: 100, takenAt: at09 } })))).toBeUndefined();
  });
});

describe('Warnings never change the candidate', () => {
  it('a candidate with no caffeine gives no warnings', () => {
    expect(warningsFor(inputWith({ candidate: { caffeineMg: 0, takenAt: local(2026, 6, 15, 22, 45) } }))).toEqual([]);
  });

  it('drinks with no caffeine are ignored', () => {
    const drinks = [drink('zero', 0, local(2026, 6, 15, 8)), drink('a', 360, local(2026, 6, 15, 9))];
    const ws = warningsFor(inputWith({ drinks, candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 15, 14) } }));
    expect(dailyOf(ws)).toEqual({ kind: 'daily', totalMg: 407, limitMg: 400, day: 'today' });
  });

  it('no warnings when neither limit is crossed', () => {
    expect(warningsFor(inputWith({ candidate: { caffeineMg: GREEN_TEA, takenAt: local(2026, 6, 15, 8) } }))).toEqual([]);
  });
});

describe('warningQueryRange', () => {
  const settings = settingsWith();

  it('covers the dashboard range when the candidate is in the range', () => {
    const takenAt = local(2026, 6, 15, 14);
    expect(warningQueryRange(NOON, settings, takenAt)).toEqual(dashboardQueryRange(NOON, settings));
  });

  it('widens the start to the candidate\'s day when it is older than the 7-day lookback', () => {
    const takenAt = local(2026, 6, 1, 10);
    const range = warningQueryRange(NOON, settings, takenAt);
    expect(range.start).toBe(dayContaining(takenAt).start);
    expect(range.end).toBe(dashboardQueryRange(NOON, settings).end);
  });

  it('widens the end to the candidate\'s day when it is after the dashboard range', () => {
    const takenAt = local(2026, 6, 20, 10);
    const range = warningQueryRange(NOON, settings, takenAt);
    expect(range.end).toBe(dayContaining(takenAt).end);
  });

  it('includes a drink from an old day so its total can be checked', () => {
    const takenAt = local(2026, 6, 1, 10);
    const range = warningQueryRange(NOON, settings, takenAt);
    const oldDrink = local(2026, 6, 1, 8);
    expect(oldDrink).toBeGreaterThanOrEqual(range.start);
    expect(oldDrink).toBeLessThan(range.end);
  });
});

describe('warningText wording', () => {
  const WAKE = local(2026, 6, 16, 7);
  const BEDTIME = local(2026, 6, 15, 23);
  const sleepBefore = (mg: number, thresholdMg = 30): IntakeWarning => ({
    kind: 'sleep',
    mg,
    thresholdMg,
    window: { start: BEDTIME, end: WAKE },
    inWindow: false,
  });
  const sleepInside = (mg: number, thresholdMg = 30): IntakeWarning => ({
    kind: 'sleep',
    mg,
    thresholdMg,
    window: { start: BEDTIME, end: WAKE },
    inWindow: true,
  });
  const daily = (totalMg: number, day: 'today' | 'yesterday' | 'other' = 'today', limitMg = 400): IntakeWarning => ({
    kind: 'daily',
    totalMg,
    limitMg,
    day,
  });
  const fmt = (n: number) => new Intl.NumberFormat().format(n);

  it('sleep before the window: heading and body with the window and "above"', () => {
    expect(warningText(sleepBefore(48.2), formatTime)).toEqual({
      heading: 'May affect your sleep.',
      body: "With this drink, you'd have up to 48 mg in your system while you sleep (11:00 PM–7:00 AM), above your 30 mg sleep threshold. Caffeine during sleep can shorten it and make it lighter. This is an estimate.",
    });
  });

  it('sleep inside the window: "until you wake" with the wake time only', () => {
    expect(warningText(sleepInside(57.4), formatTime)).toEqual({
      heading: 'May affect your sleep.',
      body: "With this drink, you'd have up to 57 mg in your system until you wake (7:00 AM), above your 30 mg sleep threshold. Caffeine during sleep can shorten it and make it lighter. This is an estimate.",
    });
  });

  it('sleep just above: 30.2 mg against 30 mg reads "just above"', () => {
    expect(warningText(sleepBefore(30.2), formatTime).body).toContain(
      'up to 30 mg in your system while you sleep (11:00 PM–7:00 AM), just above your 30 mg sleep threshold.',
    );
  });

  it('daily today: heading and body', () => {
    expect(warningText(daily(455), formatTime)).toEqual({
      heading: 'Above your daily guideline.',
      body: "This drink would bring today's total to 455 mg, above your 400 mg daily guideline.",
    });
  });

  it('daily yesterday: "yesterday\'s"', () => {
    expect(warningText(daily(455, 'yesterday'), formatTime).body).toBe(
      "This drink would bring yesterday's total to 455 mg, above your 400 mg daily guideline.",
    );
  });

  it('daily other day: "that day\'s"', () => {
    expect(warningText(daily(455, 'other'), formatTime).body).toBe(
      "This drink would bring that day's total to 455 mg, above your 400 mg daily guideline.",
    );
  });

  it('daily just above: 400.3 mg against 400 mg reads "just above"', () => {
    expect(warningText(daily(400.3), formatTime).body).toBe(
      "This drink would bring today's total to 400 mg, just above your 400 mg daily guideline.",
    );
  });

  it('uses a thousands separator from Intl.NumberFormat', () => {
    const body = warningText(daily(1455), formatTime).body;
    expect(body).toBe(`This drink would bring today's total to ${fmt(1455)} mg, above your 400 mg daily guideline.`);
    expect(fmt(1455)).toMatch(/^1\D?455$/);
  });
});

describe('warningSummary wording', () => {
  const WAKE = local(2026, 6, 16, 7);
  const BEDTIME = local(2026, 6, 15, 23);
  const sleepBefore = (mg: number): IntakeWarning => ({
    kind: 'sleep',
    mg,
    thresholdMg: 30,
    window: { start: BEDTIME, end: WAKE },
    inWindow: false,
  });
  const sleepInside = (mg: number): IntakeWarning => ({
    kind: 'sleep',
    mg,
    thresholdMg: 30,
    window: { start: BEDTIME, end: WAKE },
    inWindow: true,
  });
  const daily = (totalMg: number, day: 'today' | 'yesterday' | 'other' = 'today'): IntakeWarning => ({
    kind: 'daily',
    totalMg,
    limitMg: 400,
    day,
  });
  const fmt = (n: number) => new Intl.NumberFormat().format(n);

  it('is null for an empty list', () => {
    expect(warningSummary([], formatTime)).toBeNull();
  });

  it('sleep before the window: "May affect your sleep: up to N mg while you sleep, above your T mg threshold."', () => {
    expect(warningSummary([sleepBefore(48.2)], formatTime)).toBe(
      'May affect your sleep: up to 48 mg while you sleep, above your 30 mg threshold.',
    );
  });

  it('sleep inside the window: "until you wake (7:00 AM)"', () => {
    expect(warningSummary([sleepInside(48.2)], formatTime)).toBe(
      'May affect your sleep: up to 48 mg until you wake (7:00 AM), above your 30 mg threshold.',
    );
  });

  it('sleep just above reads "just above"', () => {
    expect(warningSummary([sleepBefore(30.2)], formatTime)).toBe(
      'May affect your sleep: up to 30 mg while you sleep, just above your 30 mg threshold.',
    );
  });

  it('daily today: "Today\'s total is now N mg, above your 400 mg guideline."', () => {
    expect(warningSummary([daily(455)], formatTime)).toBe("Today's total is now 455 mg, above your 400 mg guideline.");
  });

  it('daily yesterday and other day', () => {
    expect(warningSummary([daily(455, 'yesterday')], formatTime)).toBe(
      "Yesterday's total is now 455 mg, above your 400 mg guideline.",
    );
    expect(warningSummary([daily(455, 'other')], formatTime)).toBe("That day's total is now 455 mg, above your 400 mg guideline.");
  });

  it('daily just above reads "just above"', () => {
    expect(warningSummary([daily(400.3)], formatTime)).toBe(
      "Today's total is now 400 mg, just above your 400 mg guideline.",
    );
  });

  it('joins both warnings in order with a single space', () => {
    expect(warningSummary([sleepBefore(48.2), daily(455)], formatTime)).toBe(
      "May affect your sleep: up to 48 mg while you sleep, above your 30 mg threshold. Today's total is now 455 mg, above your 400 mg guideline.",
    );
  });

  it('uses a thousands separator from Intl.NumberFormat', () => {
    expect(warningSummary([daily(1455)], formatTime)).toBe(`Today's total is now ${fmt(1455)} mg, above your 400 mg guideline.`);
    expect(fmt(1455)).toMatch(/^1\D?455$/);
  });
});

describe('warningsFor and warningSummary together (log again, behavior 7)', () => {
  it('a copy that crosses the guideline produces a summary line', () => {
    const drinks = [drink('a', 360, local(2026, 6, 15, 8))];
    const ws = warningsFor(inputWith({ drinks, candidate: { caffeineMg: BLACK_TEA, takenAt: local(2026, 6, 15, 14) } }));
    // 47 mg at 14:00 also leaves about 60 mg for the night, so the sleep sentence comes first.
    expect(warningSummary(ws, formatTime)).toBe(
      "May affect your sleep: up to 60 mg while you sleep, above your 30 mg threshold. Today's total is now 407 mg, above your 400 mg guideline.",
    );
  });

  it('a copy that crosses nothing produces no summary', () => {
    const ws = warningsFor(inputWith({ candidate: { caffeineMg: GREEN_TEA, takenAt: local(2026, 6, 15, 8) } }));
    expect(warningSummary(ws, formatTime)).toBeNull();
  });
});
