// The Today screen's numbers (feature 005, rules C1–C6, behaviors 1–6). The screen calls `summarize`
// and draws what it returns. All the math lives here, and none of it is in the components.
import { DOSE_LOOKBACK_HOURS } from '@/domain/caffeine/lookback';
import { amountAt, curve, peakIn } from '@/domain/caffeine/model';
import { zoneFor } from '@/domain/caffeine/thresholds';
import type { DashboardDrink, DashboardSummary } from '@/domain/dashboard.types';
import { toDoses, totalMgOf } from '@/domain/drinks/today';
import { dayContaining } from '@/domain/time/day';
import { previousSleepWindow, sleepWindowFor } from '@/domain/time/sleep';
import type { Dose, EpochMs, ModelParams, Settings, TimeRange } from '@/domain/types';

export type { DashboardDrink, DashboardSummary } from '@/domain/dashboard.types';
export { DOSE_LOOKBACK_HOURS } from '@/domain/caffeine/lookback';

const MS_PER_HOUR = 3_600_000;
const LOOKBACK_MS = DOSE_LOOKBACK_HOURS * MS_PER_HOUR;
// C1: a drink logged this long before the chart start moves the start earlier.
const EARLY_DRINK_MS = 6 * MS_PER_HOUR;
// C3: the curve is sampled every 5 minutes.
const CHART_STEP_MINUTES = 5;
// C4: the amount axis is at least 100 mg and rounds up to the next 50 mg.
const AXIS_MIN_MG = 100;
const AXIS_STEP_MG = 50;

/**
 * The range the chart covers (rule C1). With a bedtime, the range runs from the previous sleep
 * window's end (that morning's wake time) to the end of the relevant window `W` for `now`. With no
 * bedtime, it's the local day that contains `now`. In both cases the start moves earlier to the
 * earliest drink logged in the 6 hours before it (`drinks` is optional; without it there's no move).
 */
export function chartRange(now: EpochMs, settings: Settings, drinks: readonly DashboardDrink[] = []): TimeRange {
  const { bedtime, sleepMinutes } = settings;
  let range: TimeRange;
  if (bedtime === null) {
    range = dayContaining(now);
  } else {
    const window = sleepWindowFor(now, bedtime, sleepMinutes);
    // For a 0-minute sleep, W is empty and previousSleepWindow's end is the previous night's bedtime,
    // so the range is 23:00 yesterday to 23:00 today, as acceptance criterion 1 requires.
    range = { start: previousSleepWindow(window, bedtime, sleepMinutes).end, end: window.end };
  }

  let start = range.start;
  for (const drink of drinks) {
    if (drink.takenAt >= range.start - EARLY_DRINK_MS && drink.takenAt < range.start && drink.takenAt < start) {
      start = drink.takenAt;
    }
  }
  return { start, end: range.end };
}

/**
 * The drinks the Today screen reads once (plan PD6): the chart range without drinks and the local
 * day, extended back by the lookback (C2) plus C1's 6 hours for early drinks. It moves only at a
 * sleep-window or day boundary, so the screen doesn't re-read on the minute tick.
 */
export function dashboardQueryRange(now: EpochMs, settings: Settings): TimeRange {
  const base = chartRange(now, settings);
  const day = dayContaining(now);
  return {
    start: Math.min(base.start, day.start) - LOOKBACK_MS - EARLY_DRINK_MS,
    end: Math.max(base.end, day.end),
  };
}

/**
 * The doses in `[from, to]` (C2), with zero-mg drinks removed because the model rejects them. A
 * dose after the moment being estimated contributes nothing, so `to` only limits the list's size.
 */
function dosesBetween(drinks: readonly DashboardDrink[], from: EpochMs, to: EpochMs): Dose[] {
  const inRange = drinks.filter((drink) => drink.caffeineMg > 0 && drink.takenAt >= from && drink.takenAt <= to);
  return toDoses(inRange);
}

/** The highest value on the amount axis (rule C4), rounded up to the next 50 mg. */
function axisMax(highestMg: number, thresholdMg: number): number {
  const raw = Math.max(1.15 * highestMg, 2 * thresholdMg, AXIS_MIN_MG);
  // Dividing and rounding first stops binary floating-point error from adding a whole step.
  return Math.ceil(Number((raw / AXIS_STEP_MG).toFixed(9))) * AXIS_STEP_MG;
}

/**
 * The sleep estimate for `now` (rule W5, which revised 005's amount at bedtime). It's the peak from
 * the later of the window's start and `now` to the window's end. Before the window, that's the peak
 * over the whole window; inside it, the peak for the rest of the window. A 0-minute sleep has an
 * empty window, so the estimate is the amount at bedtime. Exported for the intake warnings (006 W1).
 */
export function sleepEstimate(
  drinks: readonly DashboardDrink[],
  now: EpochMs,
  settings: Settings,
  params: ModelParams,
): DashboardSummary['sleep'] {
  const { bedtime, sleepMinutes, sleepThresholdMg } = settings;
  if (bedtime === null) {
    return null;
  }
  const window = sleepWindowFor(now, bedtime, sleepMinutes);
  const inWindow = window.start <= now && now < window.end;
  // W5: the check starts at the later of the window's start and now, and uses the drinks from the
  // lookback before that start, up to the window's end.
  const checkStart = Math.max(window.start, now);
  let mg: number;
  if (window.start === window.end) {
    // A 0-minute sleep has an empty window, so there's no peak to find: use the amount at bedtime.
    mg = amountAt(dosesBetween(drinks, window.start - LOOKBACK_MS, window.start), window.start, params);
  } else {
    mg = peakIn(dosesBetween(drinks, checkStart - LOOKBACK_MS, window.end), { start: checkStart, end: window.end }, params).mg;
  }
  return {
    window,
    inWindow,
    mg,
    at: inWindow ? window.end : window.start,
    thresholdMg: sleepThresholdMg,
    // C5: the comparison uses the unrounded amount.
    above: mg > sleepThresholdMg,
  };
}

/**
 * Everything the Today screen shows at `now` (behaviors 1–4, rules C1–C4). `params` come from
 * `paramsFor(profile)`. Drinks are the non-deleted drinks for the chart range, and they may include
 * drinks logged after `now`.
 */
export function summarize(
  drinks: readonly DashboardDrink[],
  now: EpochMs,
  settings: Settings,
  params: ModelParams,
): DashboardSummary {
  // C2: "now" uses the drinks from the 168 hours before it.
  const nowMg = amountAt(dosesBetween(drinks, now - LOOKBACK_MS, now), now, params);

  const day = dayContaining(now);
  const todayDrinks = drinks.filter((drink) => drink.takenAt >= day.start && drink.takenAt < day.end);
  const totalMg = totalMgOf(todayDrinks);

  const range = chartRange(now, settings, drinks);
  // C2: the curve uses the drinks from 168 hours before the chart start.
  const points = curve(dosesBetween(drinks, range.start - LOOKBACK_MS, range.end), range, CHART_STEP_MINUTES, params);
  const highestMg = points.reduce((max, point) => Math.max(max, point.mg), 0);

  return {
    now: { at: now, mg: nowMg, zone: zoneFor(nowMg) },
    sleep: sleepEstimate(drinks, now, settings, params),
    today: { totalMg, limitMg: settings.dailyLimitMg, above: totalMg > settings.dailyLimitMg },
    chart: {
      range,
      points,
      yMaxMg: axisMax(highestMg, settings.sleepThresholdMg),
      drinkTimes: drinks
        .filter((drink) => drink.takenAt >= range.start && drink.takenAt < range.end)
        .map((drink) => drink.takenAt)
        .sort((a, b) => a - b),
    },
  };
}

/** A milligram amount in whole mg (002 M8, rule C5). Halves round up, as in `DrinkRow`. */
export function roundMg(mg: number): number {
  return Math.round(mg);
}

/**
 * How an amount compares with the sleep threshold, for the wording (rule C5). When the rounded
 * amount equals the threshold, the wording is "just below" or "just above", following the unrounded
 * comparison. Exactly equal counts as below, because "above" means strictly greater (002 M8).
 */
export function thresholdComparison(mg: number, thresholdMg: number): 'below' | 'just below' | 'just above' | 'above' {
  const above = mg > thresholdMg;
  if (roundMg(mg) === thresholdMg) {
    return above ? 'just above' : 'just below';
  }
  return above ? 'above' : 'below';
}

/** An amount as spoken text: "about 25 milligrams", or "less than 1 milligram" below 1 mg. */
function aboutPhrase(mg: number): string {
  return mg < 1 ? 'less than 1 milligram' : `about ${roundMg(mg)} milligrams`;
}

/**
 * The screen-reader text for the chart (behavior 6, rule C5). It sums up behaviors 1–3 and the peak
 * of the chart range. `formatTime` shows times in the device's format (rule C6).
 */
export function describeForScreenReader(summary: DashboardSummary, formatTime: (t: EpochMs) => string): string {
  const sentences: string[] = ['Caffeine chart.'];

  const { mg, zone } = summary.now;
  sentences.push(`Now ${aboutPhrase(mg)}, ${zone.label.toLowerCase()}.`);

  // "Peak today" is the highest point on the chart, which covers today through the night, and the
  // earliest such point when several are equal.
  let peak: { at: EpochMs; mg: number } | undefined;
  for (const point of summary.chart.points) {
    if (peak === undefined || point.mg > peak.mg) {
      peak = point;
    }
  }
  if (peak !== undefined) {
    const peakText = peak.mg < 1 ? 'less than 1 milligram' : `${roundMg(peak.mg)} milligrams`;
    sentences.push(`Peak today ${peakText} at ${formatTime(peak.at)}.`);
  }

  const { sleep } = summary;
  if (sleep !== null) {
    const comparison = thresholdComparison(sleep.mg, sleep.thresholdMg);
    const threshold = `your ${roundMg(sleep.thresholdMg)} milligram sleep threshold`;
    if (sleep.inWindow) {
      const amount = sleep.mg < 1 ? 'less than 1 milligram' : `up to ${roundMg(sleep.mg)} milligrams`;
      sentences.push(`Until you wake, ${formatTime(sleep.at)}, ${amount}, ${comparison} ${threshold}.`);
    } else {
      // Before the window, the sentence gives the whole window and the peak in it (rule W5, 006
      // behavior 8). A 0-minute sleep has an empty window, so it gives the amount at bedtime.
      if (sleep.window.start === sleep.window.end) {
        sentences.push(`At bedtime, ${formatTime(sleep.at)}, ${aboutPhrase(sleep.mg)}, ${comparison} ${threshold}.`);
      } else {
      const amount = sleep.mg < 1 ? 'less than 1 milligram' : `up to ${roundMg(sleep.mg)} milligrams`;
      sentences.push(
        `While you sleep, ${formatTime(sleep.window.start)} to ${formatTime(sleep.window.end)}, ${amount}, ${comparison} ${threshold}.`,
      );
      }
    }
  }

  // Behavior 3. Words, not color, carry "above" (Principle VIII).
  const { totalMg, limitMg, above } = summary.today;
  const guideline = `Today ${roundMg(totalMg)} of your ${roundMg(limitMg)} milligram daily guideline`;
  sentences.push(above ? `${guideline}, above the guideline.` : `${guideline}.`);

  return sentences.join(' ');
}
