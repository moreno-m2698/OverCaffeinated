// The intake warnings for the add, edit, and log-again actions (feature 006, rules W1–W5, behaviors
// 2, 3, 7, and 8). The screens call `warningsFor` and render `warningText` or `warningSummary`. All
// the checks and wording are here (Principle IV). Warnings are calculated on the fly and never stored
// (W4).
import type { DashboardDrink } from '@/domain/dashboard.types';
import { dashboardQueryRange, roundMg, sleepEstimate, thresholdComparison } from '@/domain/dashboard';
import { dayContaining } from '@/domain/time/day';
import type { EpochMs, Settings, TimeRange } from '@/domain/types';
import type { IntakeWarning, WarningInput, WarningText } from '@/domain/warnings.types';

export type { IntakeWarning, WarningDrink, WarningInput, WarningText } from '@/domain/warnings.types';

/** An amount with thousands separators, as the Today screen shows it. */
function formatAmount(mg: number): string {
  return new Intl.NumberFormat().format(roundMg(mg));
}

/**
 * The warnings a drink would cause (rules W1–W3). Sleep comes first, then daily. The drinks are the
 * logged drinks without `replacingId` (the saved version of an edited drink), plus the candidate.
 * A candidate with no caffeine causes no warnings.
 */
export function warningsFor(input: WarningInput): IntakeWarning[] {
  const { now, settings, candidate, replacingId, params } = input;
  if (candidate.caffeineMg <= 0) {
    return [];
  }

  // Drinks with no caffeine can't change a total (the model rejects them), so they're left out.
  const others: DashboardDrink[] = input.drinks
    .filter((drink) => drink.id !== replacingId && drink.caffeineMg > 0)
    .map((drink) => ({ caffeineMg: drink.caffeineMg, takenAt: drink.takenAt }));
  const withCandidate: DashboardDrink[] = [...others, { caffeineMg: candidate.caffeineMg, takenAt: candidate.takenAt }];

  const warnings: IntakeWarning[] = [];

  // W1: the sleep check, skipped when there's no bedtime (sleepEstimate returns null then).
  const sleep = sleepEstimate(withCandidate, now, settings, params);
  if (sleep !== null && sleep.mg > sleep.thresholdMg) {
    warnings.push({
      kind: 'sleep',
      mg: sleep.mg,
      thresholdMg: sleep.thresholdMg,
      window: sleep.window,
      inWindow: sleep.inWindow,
    });
  }

  // W2: the daily check, on the candidate's day.
  const day = dayContaining(candidate.takenAt);
  const totalMg = withCandidate
    .filter((drink) => drink.takenAt >= day.start && drink.takenAt < day.end)
    .reduce((sum, drink) => sum + drink.caffeineMg, 0);
  if (totalMg > settings.dailyLimitMg) {
    warnings.push({ kind: 'daily', totalMg, limitMg: settings.dailyLimitMg, day: dayLabel(day, now) });
  }

  return warnings;
}

/** Which day the candidate falls on, relative to `now`'s day (W2). */
function dayLabel(day: TimeRange, now: EpochMs): 'today' | 'yesterday' | 'other' {
  const today = dayContaining(now);
  if (day.start === today.start && day.end === today.end) {
    return 'today';
  }
  const yesterday = dayContaining(today.start - 1);
  if (day.start === yesterday.start && day.end === yesterday.end) {
    return 'yesterday';
  }
  return 'other';
}

/**
 * The drinks to load for the warnings: the dashboard's range (for the sleep estimate and today's
 * total), widened to include the candidate's day, so a drink backdated past the 7-day lookback still
 * finds that day's total (W2, 006 PD2).
 */
export function warningQueryRange(now: EpochMs, settings: Settings, takenAt: EpochMs): TimeRange {
  const base = dashboardQueryRange(now, settings);
  const day = dayContaining(takenAt);
  return {
    start: Math.min(base.start, day.start),
    end: Math.max(base.end, day.end),
  };
}

/** A 0-minute sleep has an empty window, so the estimate is the amount at bedtime (W5). */
function isEmpty(window: TimeRange): boolean {
  return window.start === window.end;
}

/** Whose total the daily wording names: "today's", "yesterday's", or "that day's". */
function possessiveDay(day: 'today' | 'yesterday' | 'other'): string {
  if (day === 'today') {
    return "today's";
  }
  return day === 'yesterday' ? "yesterday's" : "that day's";
}

/** The heading and body of one warning on the add and edit screens (behaviors 2 and 3). */
export function warningText(w: IntakeWarning, formatTime: (t: EpochMs) => string): WarningText {
  if (w.kind === 'sleep') {
    const amount = formatAmount(w.mg);
    const comparison = thresholdComparison(w.mg, w.thresholdMg);
    const threshold = formatAmount(w.thresholdMg);
    const when = w.inWindow
      ? `until you wake (${formatTime(w.window.end)})`
      : isEmpty(w.window)
        ? `at bedtime (${formatTime(w.window.start)})`
        : `while you sleep (${formatTime(w.window.start)}–${formatTime(w.window.end)})`;
    return {
      heading: 'May affect your sleep.',
      body: `With this drink, you'd have up to ${amount} mg in your system ${when}, ${comparison} your ${threshold} mg sleep threshold. Caffeine during sleep can shorten it and make it lighter. This is an estimate.`,
    };
  }

  const comparison = thresholdComparison(w.totalMg, w.limitMg);
  return {
    heading: 'Above your daily guideline.',
    body: `This drink would bring ${possessiveDay(w.day)} total to ${formatAmount(w.totalMg)} mg, ${comparison} your ${formatAmount(w.limitMg)} mg daily guideline.`,
  };
}

/**
 * The warnings as one line, for the Undo message after Log again (behavior 7). Null when there are
 * no warnings. Each warning is a sentence, and they're joined with a space.
 */
export function warningSummary(ws: readonly IntakeWarning[], formatTime: (t: EpochMs) => string): string | null {
  if (ws.length === 0) {
    return null;
  }
  const sentences = ws.map((w) => {
    if (w.kind === 'sleep') {
      const amount = formatAmount(w.mg);
      const comparison = thresholdComparison(w.mg, w.thresholdMg);
      const threshold = formatAmount(w.thresholdMg);
      const when = w.inWindow
        ? `until you wake (${formatTime(w.window.end)})`
        : isEmpty(w.window)
          ? 'at bedtime'
          : 'while you sleep';
      return `May affect your sleep: up to ${amount} mg ${when}, ${comparison} your ${threshold} mg threshold.`;
    }
    const comparison = thresholdComparison(w.totalMg, w.limitMg);
    const total = formatAmount(w.totalMg);
    const limit = formatAmount(w.limitMg);
    const label = w.day === 'today' ? "Today's" : w.day === 'yesterday' ? "Yesterday's" : "That day's";
    return `${label} total is now ${total} mg, ${comparison} your ${limit} mg guideline.`;
  });
  return sentences.join(' ');
}
