import { amountAt, peakIn } from '@/domain/caffeine/model';
import { paramsFor } from '@/domain/caffeine/profiles';
import { EFFECT_ZONES, zoneFor } from '@/domain/caffeine/thresholds';
import {
  chartRange,
  dashboardQueryRange,
  DOSE_LOOKBACK_HOURS,
  type DashboardDrink,
  type DashboardSummary,
  describeForScreenReader,
  roundMg,
  sleepEstimate,
  summarize,
  thresholdComparison,
} from '@/domain/dashboard';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import { formatMoment } from '@/domain/time/clock';
import { dayContaining } from '@/domain/time/day';
import type { ClockTime, EpochMs, ModelParams, Settings } from '@/domain/types';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

// Ordinary dates only, built with local Date constructors, so the expectations hold in every zone.
// The month is 1-based here.
const local = (year: number, month: number, date: number, hour = 0, minute = 0): number =>
  new Date(year, month - 1, date, hour, minute).getTime();

const BEDTIME_23: ClockTime = { hour: 23, minute: 0 };
const BEDTIME_0100: ClockTime = { hour: 1, minute: 0 };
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

const NO_BEDTIME = settingsWith({ bedtime: null });
const PARAMS: ModelParams = paramsFor('average');

const drink = (caffeineMg: number, takenAt: EpochMs): DashboardDrink => ({ caffeineMg, takenAt });

// Formats times the way the screen does (C6), with plain spaces so the comparisons are stable.
const formatTime = (at: EpochMs): string => formatMoment(at, 'en-US').replace(/[  ]/g, ' ');

describe('C1: chartRange', () => {
  it('AC1: with bedtime 23:00 and 8 hours of sleep, at 14:00 the range is 07:00 today to 07:00 tomorrow', () => {
    expect(chartRange(local(2026, 6, 15, 14), settingsWith())).toEqual({
      start: local(2026, 6, 15, 7),
      end: local(2026, 6, 16, 7),
    });
  });

  it('AC1: with bedtime 23:00 and 8 hours of sleep, at 01:00 the range is 07:00 yesterday to 07:00 today', () => {
    expect(chartRange(local(2026, 6, 16, 1), settingsWith())).toEqual({
      start: local(2026, 6, 15, 7),
      end: local(2026, 6, 16, 7),
    });
  });

  it('AC1: a drink at 05:30, within 6 hours before the 07:00 start, moves the start to 05:30', () => {
    const drinks = [drink(80, local(2026, 6, 15, 5, 30))];
    expect(chartRange(local(2026, 6, 15, 14), settingsWith(), drinks)).toEqual({
      start: local(2026, 6, 15, 5, 30),
      end: local(2026, 6, 16, 7),
    });
  });

  it('AC1: a drink more than 6 hours before the start does not move it', () => {
    const drinks = [drink(80, local(2026, 6, 15, 0, 30))];
    expect(chartRange(local(2026, 6, 15, 14), settingsWith(), drinks)).toEqual({
      start: local(2026, 6, 15, 7),
      end: local(2026, 6, 16, 7),
    });
  });

  it('AC1: with bedtime 01:00 and 8 hours, at 14:00 the range is 09:00 today to 09:00 tomorrow', () => {
    expect(chartRange(local(2026, 6, 15, 14), settingsWith({ bedtime: BEDTIME_0100 }))).toEqual({
      start: local(2026, 6, 15, 9),
      end: local(2026, 6, 16, 9),
    });
  });

  it('AC1: with bedtime 01:00 and 8 hours, at 01:00 the range is 09:00 yesterday to 09:00 today', () => {
    expect(chartRange(local(2026, 6, 16, 1), settingsWith({ bedtime: BEDTIME_0100 }))).toEqual({
      start: local(2026, 6, 15, 9),
      end: local(2026, 6, 16, 9),
    });
  });

  it('AC1: with a 0-minute sleep, at 14:00 the range is 23:00 yesterday to 23:00 today', () => {
    expect(chartRange(local(2026, 6, 15, 14), settingsWith({ sleepMinutes: 0 }))).toEqual({
      start: local(2026, 6, 14, 23),
      end: local(2026, 6, 15, 23),
    });
  });

  it('AC1: with no bedtime, at 14:00 the range is midnight today to midnight tomorrow', () => {
    expect(chartRange(local(2026, 6, 15, 14), NO_BEDTIME)).toEqual({
      start: local(2026, 6, 15, 0),
      end: local(2026, 6, 16, 0),
    });
  });

  it('C1: with no bedtime, a drink at 20:00 the evening before (within 6 hours of midnight) moves the start', () => {
    const drinks = [drink(80, local(2026, 6, 14, 20))];
    expect(chartRange(local(2026, 6, 15, 14), NO_BEDTIME, drinks)).toEqual({
      start: local(2026, 6, 14, 20),
      end: local(2026, 6, 16, 0),
    });
  });
});

describe('C2: doses considered', () => {
  const now = local(2026, 6, 15, 12);

  it('AC2: a drink 167 hours ago is included in the estimate', () => {
    const { now: current } = summarize([drink(100, now - 167 * HOUR_MS)], now, settingsWith(), PARAMS);
    expect(current.mg).toBeGreaterThan(0);
  });

  it('AC2: a drink 169 hours ago is not included in the estimate', () => {
    const { now: current } = summarize([drink(100, now - 169 * HOUR_MS)], now, settingsWith(), PARAMS);
    expect(current.mg).toBe(0);
  });

  it('C2: a drink logged after the moment being estimated contributes nothing', () => {
    const later = summarize([drink(100, now + HOUR_MS)], now, settingsWith(), PARAMS);
    const none = summarize([], now, settingsWith(), PARAMS);
    expect(later.now.mg).toBe(none.now.mg);
  });

  it('C2: a zero-mg drink is ignored and does not throw', () => {
    expect(() => summarize([drink(0, now - HOUR_MS)], now, settingsWith(), PARAMS)).not.toThrow();
    expect(summarize([drink(0, now - HOUR_MS)], now, settingsWith(), PARAMS).now.mg).toBe(0);
  });
});

describe('C3: sampling and "now"', () => {
  it('C3: the "now" value equals amountAt for the same drinks and parameters', () => {
    const now = local(2026, 6, 15, 12);
    const drinks = [drink(95, local(2026, 6, 15, 8, 15)), drink(40, local(2026, 6, 15, 11, 30))];
    const doses = drinks.map((d) => ({ mg: d.caffeineMg, takenAt: d.takenAt }));
    expect(summarize(drinks, now, settingsWith(), PARAMS).now.mg).toBe(amountAt(doses, now, PARAMS));
  });

  it('C3: the curve has one point every 5 minutes, starting at the range start', () => {
    const summary = summarize([], local(2026, 6, 15, 14), settingsWith(), PARAMS);
    const { range, points } = summary.chart;
    expect(points[0]?.at).toBe(range.start);
    expect(points[1]!.at - points[0]!.at).toBe(5 * MINUTE_MS);
    expect(points).toHaveLength(24 * 12);
  });

  it('C3: the now value carries the effect zone for its amount', () => {
    const summary = summarize([], local(2026, 6, 15, 14), settingsWith(), PARAMS);
    expect(summary.now.zone).toEqual(zoneFor(0));
    expect(EFFECT_ZONES).toContainEqual(summary.now.zone);
  });
});

describe('Behavior 2: sleep line', () => {
  it('AC4: before bedtime, the value is the peak over the whole sleep window (W5)', () => {
    const now = local(2026, 6, 15, 14);
    const drinks = [drink(200, local(2026, 6, 15, 13))];
    const doses = drinks.map((d) => ({ mg: d.caffeineMg, takenAt: d.takenAt }));
    const summary = summarize(drinks, now, settingsWith(), PARAMS);
    const bedtime = local(2026, 6, 15, 23);
    const wake = local(2026, 6, 16, 7);
    expect(summary.sleep).not.toBeNull();
    expect(summary.sleep!.inWindow).toBe(false);
    expect(summary.sleep!.window).toEqual({ start: bedtime, end: wake });
    expect(summary.sleep!.at).toBe(bedtime);
    expect(summary.sleep!.mg).toBeCloseTo(peakIn(doses, { start: bedtime, end: wake }, PARAMS).mg, 10);
    expect(summary.sleep!.mg).toBeGreaterThanOrEqual(amountAt(doses, bedtime, PARAMS));
    expect(summary.sleep!.thresholdMg).toBe(30);
    expect(summary.sleep!.above).toBe(summary.sleep!.mg > 30);
  });

  it('AC4: during the window, the value is the peak from now to the wake time', () => {
    // A 00:30 drink peaks about 40–50 minutes later, so the peak from 01:00 is after now.
    const now = local(2026, 6, 16, 1);
    const drinks = [drink(120, local(2026, 6, 16, 0, 30))];
    const doses = drinks.map((d) => ({ mg: d.caffeineMg, takenAt: d.takenAt }));
    const summary = summarize(drinks, now, settingsWith(), PARAMS);
    const wake = local(2026, 6, 16, 7);
    expect(summary.sleep!.inWindow).toBe(true);
    expect(summary.sleep!.at).toBe(wake);
    expect(summary.sleep!.mg).toBeGreaterThan(amountAt(doses, now, PARAMS));
    expect(summary.sleep!.mg).toBeCloseTo(peakIn(doses, { start: now, end: wake }, PARAMS).mg, 10);
  });

  it('AC4: during the window, after the peak, the value is the amount now', () => {
    const now = local(2026, 6, 16, 6);
    const drinks = [drink(120, local(2026, 6, 16, 0))];
    const doses = drinks.map((d) => ({ mg: d.caffeineMg, takenAt: d.takenAt }));
    const summary = summarize(drinks, now, settingsWith(), PARAMS);
    expect(summary.sleep!.inWindow).toBe(true);
    expect(summary.sleep!.mg).toBeCloseTo(amountAt(doses, now, PARAMS), 10);
  });

  it('W5: a 47 mg drink at 22:45 peaks at about 42 mg in the window, while 33 mg at 23:00', () => {
    const now = local(2026, 6, 15, 20);
    const drinks = [drink(47, local(2026, 6, 15, 22, 45))];
    const doses = drinks.map((d) => ({ mg: d.caffeineMg, takenAt: d.takenAt }));
    const sleep = sleepEstimate(drinks, now, settingsWith(), PARAMS);
    expect(Math.round(sleep!.mg)).toBe(42);
    expect(Math.round(amountAt(doses, local(2026, 6, 15, 23), PARAMS))).toBe(33);
    expect(sleep!.mg).toBeCloseTo(peakIn(doses, { start: local(2026, 6, 15, 23), end: local(2026, 6, 16, 7) }, PARAMS).mg, 10);
  });

  it('W5: a 95 mg drink at 14:00 gives about 28 mg for the night, and at 15:00 about 32 mg', () => {
    const now = local(2026, 6, 15, 12);
    const at14 = sleepEstimate([drink(95, local(2026, 6, 15, 14))], now, settingsWith(), PARAMS);
    const at15 = sleepEstimate([drink(95, local(2026, 6, 15, 15))], now, settingsWith(), PARAMS);
    expect(Math.round(at14!.mg)).toBe(28);
    expect(Math.round(at15!.mg)).toBe(32);
  });

  it('W5: with a 0-minute sleep, the estimate is the amount at bedtime', () => {
    const now = local(2026, 6, 15, 12);
    const drinks = [drink(95, local(2026, 6, 15, 14))];
    const doses = drinks.map((d) => ({ mg: d.caffeineMg, takenAt: d.takenAt }));
    const sleep = sleepEstimate(drinks, now, settingsWith({ sleepMinutes: 0 }), PARAMS);
    expect(sleep!.mg).toBeCloseTo(amountAt(doses, local(2026, 6, 15, 23), PARAMS), 10);
  });

  it('W5: with a 0-minute sleep, the text alternative says "At bedtime", not an empty window', () => {
    const now = local(2026, 6, 15, 12);
    const summary = summarize([drink(95, local(2026, 6, 15, 14))], now, settingsWith({ sleepMinutes: 0 }), PARAMS);
    const text = describeForScreenReader(summary, (at) => `T${at}`);
    expect(text).toContain(`At bedtime, T${local(2026, 6, 15, 23)}, about 28 milligrams`);
    expect(text).not.toContain('While you sleep');
  });

  it('AC4: with no bedtime, sleep is null', () => {
    expect(summarize([], local(2026, 6, 15, 14), NO_BEDTIME, PARAMS).sleep).toBeNull();
  });
});

describe('Behavior 3: today total', () => {
  const now = local(2026, 6, 15, 14);

  it('behavior 3: totals only the drinks in the current day', () => {
    const drinks = [
      drink(500, local(2026, 6, 14, 20)),
      drink(200, local(2026, 6, 15, 8)),
      drink(250, local(2026, 6, 15, 12)),
    ];
    expect(summarize(drinks, now, settingsWith(), PARAMS).today).toEqual({ totalMg: 450, limitMg: 400, above: true });
  });

  it('behavior 3: a total equal to the limit is not above it, and the unrounded total is compared', () => {
    expect(summarize([drink(400, local(2026, 6, 15, 8))], now, settingsWith(), PARAMS).today.above).toBe(false);
    expect(summarize([drink(400.5, local(2026, 6, 15, 8))], now, settingsWith(), PARAMS).today.above).toBe(true);
  });
});

describe('AC5: C4 amount axis', () => {
  const now = local(2026, 6, 15, 14);

  it('AC5: with no drinks, the axis is 100 mg and the line is flat at 0', () => {
    const { chart } = summarize([], now, settingsWith(), PARAMS);
    expect(chart.yMaxMg).toBe(100);
    expect(chart.points.every((point) => point.mg === 0)).toBe(true);
  });

  it('AC5: twice a high sleep threshold sets the axis, rounded up to the next 50 mg', () => {
    expect(summarize([], now, settingsWith({ sleepThresholdMg: 80 }), PARAMS).chart.yMaxMg).toBe(200);
    expect(summarize([], now, settingsWith({ sleepThresholdMg: 30 }), PARAMS).chart.yMaxMg).toBe(100);
  });

  it('AC5: 1.15 times the highest point sets the axis, rounded up to the next 50 mg', () => {
    const drinks = [drink(300, local(2026, 6, 15, 10))];
    const { chart } = summarize(drinks, now, settingsWith(), PARAMS);
    const highest = Math.max(...chart.points.map((point) => point.mg));
    expect(chart.yMaxMg).toBe(Math.ceil((1.15 * highest) / 50) * 50);
    expect(chart.yMaxMg).toBeGreaterThanOrEqual(1.15 * highest);
    expect(chart.yMaxMg % 50).toBe(0);
  });

  it('C4: drinkTimes lists the drinks inside the chart range, in time order', () => {
    const drinks = [
      drink(40, local(2026, 6, 15, 12)),
      drink(40, local(2026, 6, 15, 8)),
      drink(40, local(2026, 6, 14, 1)),
    ];
    const { chart } = summarize(drinks, now, settingsWith(), PARAMS);
    expect(chart.drinkTimes).toEqual([local(2026, 6, 15, 8), local(2026, 6, 15, 12)]);
  });
});

describe('AC6: C5 threshold comparison wording', () => {
  it('AC6: 30.2 mg against a 30 mg threshold is "just above"', () => {
    expect(thresholdComparison(30.2, 30)).toBe('just above');
  });

  it('AC6: 29.96 mg against a 30 mg threshold is "just below"', () => {
    expect(thresholdComparison(29.96, 30)).toBe('just below');
  });

  it('AC6: 31 mg against a 30 mg threshold is "above"', () => {
    expect(thresholdComparison(31, 30)).toBe('above');
  });

  it('AC6: 25 mg against a 30 mg threshold is "below"', () => {
    expect(thresholdComparison(25, 30)).toBe('below');
  });

  it('C5: exactly the threshold is not above, so it reads "just below"', () => {
    expect(thresholdComparison(30, 30)).toBe('just below');
  });

  it('C5: 29.5 rounds to the threshold, so it reads "just below"', () => {
    expect(thresholdComparison(29.5, 30)).toBe('just below');
  });
});

describe('C5: roundMg', () => {
  it('C5: rounds to whole mg, with halves rounding up', () => {
    expect(roundMg(2.4)).toBe(2);
    expect(roundMg(2.5)).toBe(3);
    expect(roundMg(0.49)).toBe(0);
    expect(roundMg(29.96)).toBe(30);
  });
});

const BEDTIME_TIME = local(2026, 6, 15, 23);
const WAKE_TIME = local(2026, 6, 16, 7);
const PEAK_TIME = local(2026, 6, 15, 10, 45);

/** A summary for the screen-reader tests, written out so each sentence can be checked. */
function baseSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    now: { at: local(2026, 6, 15, 14), mg: 120.4, zone: zoneFor(120.4) },
    sleep: {
      window: { start: BEDTIME_TIME, end: WAKE_TIME },
      inWindow: false,
      mg: 25.2,
      at: BEDTIME_TIME,
      thresholdMg: 30,
      above: false,
    },
    today: { totalMg: 205, limitMg: 400, above: false },
    chart: {
      range: { start: local(2026, 6, 15, 7), end: WAKE_TIME },
      points: [
        { at: local(2026, 6, 15, 7), mg: 10 },
        { at: PEAK_TIME, mg: 160.2 },
        { at: BEDTIME_TIME, mg: 25.2 },
      ],
      yMaxMg: 200,
      drinkTimes: [],
    },
    ...overrides,
  };
}

describe('behavior 6: describeForScreenReader', () => {
  it('behavior 6: reads the chart text alternative in the spec order and wording', () => {
    expect(describeForScreenReader(baseSummary(), formatTime)).toBe(
      'Caffeine chart. Now about 120 milligrams, typical alertness range. Peak today 160 milligrams at 10:45 AM. While you sleep, 11:00 PM to 7:00 AM, up to 25 milligrams, below your 30 milligram sleep threshold. Today 205 of your 400 milligram daily guideline.',
    );
  });

  it('behavior 6: omits the bedtime sentence when no bedtime is set', () => {
    expect(describeForScreenReader(baseSummary({ sleep: null }), formatTime)).toBe(
      'Caffeine chart. Now about 120 milligrams, typical alertness range. Peak today 160 milligrams at 10:45 AM. Today 205 of your 400 milligram daily guideline.',
    );
  });

  it('behavior 6: during the window, reads "Until you wake" with the peak and the wake time', () => {
    const summary = baseSummary({
      sleep: {
        window: { start: BEDTIME_TIME, end: WAKE_TIME },
        inWindow: true,
        mg: 45.4,
        at: WAKE_TIME,
        thresholdMg: 30,
        above: true,
      },
    });
    expect(describeForScreenReader(summary, formatTime)).toContain(
      'Until you wake, 7:00 AM, up to 45 milligrams, above your 30 milligram sleep threshold.',
    );
  });

  it('C5: a bedtime amount of 29.96 mg with a 30 mg threshold reads "about 30 milligrams, just below"', () => {
    const summary = baseSummary({
      sleep: { window: { start: BEDTIME_TIME, end: WAKE_TIME }, inWindow: false, mg: 29.96, at: BEDTIME_TIME, thresholdMg: 30, above: false },
    });
    expect(describeForScreenReader(summary, formatTime)).toContain(
      'While you sleep, 11:00 PM to 7:00 AM, up to 30 milligrams, just below your 30 milligram sleep threshold.',
    );
  });

  it('C5: a bedtime amount of 30.2 mg with a 30 mg threshold reads "about 30 milligrams, just above"', () => {
    const summary = baseSummary({
      sleep: { window: { start: BEDTIME_TIME, end: WAKE_TIME }, inWindow: false, mg: 30.2, at: BEDTIME_TIME, thresholdMg: 30, above: true },
    });
    expect(describeForScreenReader(summary, formatTime)).toContain(
      'While you sleep, 11:00 PM to 7:00 AM, up to 30 milligrams, just above your 30 milligram sleep threshold.',
    );
  });

  it('W5: before the window, an amount under 1 mg reads "less than 1 milligram"', () => {
    const summary = baseSummary({
      sleep: { window: { start: BEDTIME_TIME, end: WAKE_TIME }, inWindow: false, mg: 0.4, at: BEDTIME_TIME, thresholdMg: 30, above: false },
    });
    expect(describeForScreenReader(summary, formatTime)).toContain(
      'While you sleep, 11:00 PM to 7:00 AM, less than 1 milligram, below your 30 milligram sleep threshold.',
    );
  });

  it('behavior 6: an amount under 1 mg reads "less than 1 milligram"', () => {
    const summary = baseSummary({
      now: { at: local(2026, 6, 15, 14), mg: 0.4, zone: zoneFor(0.4) },
      chart: { range: { start: local(2026, 6, 15, 7), end: WAKE_TIME }, points: [], yMaxMg: 100, drinkTimes: [] },
      sleep: null,
    });
    expect(describeForScreenReader(summary, formatTime)).toBe('Caffeine chart. Now less than 1 milligram, low. Today 205 of your 400 milligram daily guideline.');
  });

  it('behavior 6: over the daily guideline says "above" in words', () => {
    const summary = baseSummary({ today: { totalMg: 450, limitMg: 400, above: true } });
    expect(describeForScreenReader(summary, formatTime)).toContain(
      'Today 450 of your 400 milligram daily guideline, above the guideline.',
    );
  });

  it('behavior 6: the zone label is lowercased, including the full very-high label', () => {
    const summary = baseSummary({
      now: { at: local(2026, 6, 15, 14), mg: 450, zone: zoneFor(450) },
    });
    expect(describeForScreenReader(summary, formatTime)).toContain(
      'Now about 450 milligrams, very high: side effects more likely.',
    );
  });
});

describe('PD6: dashboardQueryRange', () => {
  it('covers the lookback and early drinks before the chart, and the whole day', () => {
    const settings = { ...DEFAULT_SETTINGS, bedtime: { hour: 23, minute: 0 }, sleepMinutes: 480 };
    const now = new Date(2026, 5, 15, 14).getTime();
    const chart = chartRange(now, settings);
    const day = dayContaining(now);
    const range = dashboardQueryRange(now, settings);
    expect(range.start).toBe(Math.min(chart.start, day.start) - (DOSE_LOOKBACK_HOURS + 6) * 3_600_000);
    expect(range.end).toBe(Math.max(chart.end, day.end));
  });

  it('is the same all through a waking day, so the minute tick needs no new read', () => {
    const settings = { ...DEFAULT_SETTINGS, bedtime: { hour: 23, minute: 0 }, sleepMinutes: 480 };
    const morning = dashboardQueryRange(new Date(2026, 5, 15, 8).getTime(), settings);
    const evening = dashboardQueryRange(new Date(2026, 5, 15, 22, 59).getTime(), settings);
    expect(evening).toEqual(morning);
  });
});
