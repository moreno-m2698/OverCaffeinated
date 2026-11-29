import type { Dose, EpochMs, ModelParams, TimeRange } from '@/domain/types';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

// M3: bioavailability. Oral caffeine is "essentially complete[ly]" absorbed (Blanchard & Sawers
// 1983, research.md §2).
const BIOAVAILABILITY_F = 1;

// Z1: the peak is sampled every 5 minutes (PD5). Rise to peak is 40–50 minutes (M4), so 5 minutes is
// fine enough.
const PEAK_SAMPLE_MINUTES = 5;

function assertFinite(value: number, name: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${name} must be a finite number, got ${String(value)}.`);
  }
}

function assertPositiveFinite(value: number, name: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive finite number, got ${String(value)}.`);
  }
}

// M7: checks the model parameters (PD7). ka must differ from ke, or the formula divides by zero.
function assertParams(params: ModelParams): void {
  assertPositiveFinite(params.halfLifeHours, 'params.halfLifeHours');
  assertPositiveFinite(params.absorptionRatePerHour, 'params.absorptionRatePerHour');
  if (params.absorptionRatePerHour === Math.LN2 / params.halfLifeHours) {
    throw new Error('params.absorptionRatePerHour must differ from the elimination rate (ln 2 / params.halfLifeHours).');
  }
}

// M7: checks every dose (PD7). The error names the argument.
function assertDoses(doses: readonly Dose[]): void {
  doses.forEach((dose, index) => {
    if (typeof dose.mg !== 'number' || !Number.isFinite(dose.mg) || dose.mg <= 0) {
      throw new Error(`doses[${index}].mg must be a finite number greater than 0, got ${String(dose.mg)}.`);
    }
    if (typeof dose.takenAt !== 'number' || !Number.isFinite(dose.takenAt)) {
      throw new Error(`doses[${index}].takenAt must be a finite number, got ${String(dose.takenAt)}.`);
    }
  });
}

function assertRange(range: TimeRange): void {
  assertFinite(range.start, 'range.start');
  assertFinite(range.end, 'range.end');
  if (range.end < range.start) {
    throw new Error(`range.end (${range.end}) must not be before range.start (${range.start}).`);
  }
}

// M2 for each dose, summed under M5. Assumes the inputs have already been validated.
function amountFromDoses(doses: readonly Dose[], at: EpochMs, params: ModelParams): number {
  const ka = params.absorptionRatePerHour;
  // M2: kₑ = ln 2 / half-life, the elimination rate constant per hour.
  const ke = Math.LN2 / params.halfLifeHours;
  // M2 and M5: sum over doses. Doses in the future (takenAt > at) contribute 0 (M7).
  let total = 0;
  for (const dose of doses) {
    const hours = (at - dose.takenAt) / MS_PER_HOUR;
    if (hours < 0) {
      continue;
    }
    // M2: A(t) = F · D · kₐ / (kₐ − kₑ) · (e^(−kₑ·Δ) − e^(−kₐ·Δ)). At Δ = 0 this is exactly 0.
    total +=
      (BIOAVAILABILITY_F * dose.mg * ka) / (ka - ke) *
      (Math.exp(-ke * hours) - Math.exp(-ka * hours));
  }
  return total;
}

/**
 * Amount of caffeine in the body, in mg, at time `at` (rules M1–M5, M7). Unrounded (M8).
 * Throws if an input is invalid.
 */
export function amountAt(doses: readonly Dose[], at: EpochMs, params: ModelParams): number {
  assertFinite(at, 'at');
  assertParams(params);
  assertDoses(doses);
  return amountFromDoses(doses, at, params);
}

/**
 * Hours from a dose to its peak amount in the body (rule M2, rule M4 for the absorption rate, and
 * PD4). Closed form: ln(kₐ / kₑ) / (kₐ − kₑ). Throws if the params are invalid.
 */
export function timeToPeakHours(params: ModelParams): number {
  assertParams(params);
  const ka = params.absorptionRatePerHour;
  // M2: kₑ = ln 2 / half-life, the elimination rate constant per hour.
  const ke = Math.LN2 / params.halfLifeHours;
  return Math.log(ka / ke) / (ka - ke);
}

/**
 * Amounts at `range.start` and every `stepMinutes` after it, up to but not including `range.end`.
 * Returns an empty array when the range is empty (start equals end).
 */
export function curve(
  doses: readonly Dose[],
  range: TimeRange,
  stepMinutes: number,
  params: ModelParams,
): { at: EpochMs; mg: number }[] {
  assertRange(range);
  assertPositiveFinite(stepMinutes, 'stepMinutes');
  assertParams(params);
  assertDoses(doses);

  const stepMs = stepMinutes * MS_PER_MINUTE;
  const points: { at: EpochMs; mg: number }[] = [];
  for (let index = 0; ; index++) {
    const at = range.start + index * stepMs;
    if (at >= range.end) {
      break;
    }
    points.push({ at, mg: amountFromDoses(doses, at, params) });
  }
  return points;
}

/**
 * The highest amount in `range` (rule Z1), sampled at `range.start` and every 5 minutes after it,
 * excluding `range.end`. On a tie, the earliest sample wins. For an empty range, returns the amount
 * at `range.start`.
 */
export function peakIn(
  doses: readonly Dose[],
  range: TimeRange,
  params: ModelParams,
): { at: EpochMs; mg: number } {
  assertRange(range);
  assertParams(params);
  assertDoses(doses);

  if (range.start === range.end) {
    return { at: range.start, mg: amountFromDoses(doses, range.start, params) };
  }

  let best = { at: range.start, mg: -Infinity };
  for (const sample of curve(doses, range, PEAK_SAMPLE_MINUTES, params)) {
    if (sample.mg > best.mg) {
      best = sample;
    }
  }
  return best;
}
