import { amountAt, curve, peakIn, timeToPeakHours } from '@/domain/caffeine/model';
import { paramsFor } from '@/domain/caffeine/profiles';
import { DEFAULT_SLEEP_THRESHOLD_MG } from '@/domain/caffeine/thresholds';
import type { Dose, ModelParams, ProfileId } from '@/domain/types';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Any fixed instant works. The model only uses differences between times.
const T0 = Date.UTC(2026, 0, 1, 12, 0);

const PROFILE_IDS: readonly ProfileId[] = ['faster', 'average', 'slower'];

/** Minute after the dose (sampled every minute, 0–180) with the highest amount. Earliest on ties. */
function peakMinuteOf(dose: Dose, params: ModelParams): number {
  let bestMinute = 0;
  let bestMg = -Infinity;
  for (let minute = 0; minute <= 180; minute++) {
    const mg = amountAt([dose], dose.takenAt + minute * MINUTE, params);
    if (mg > bestMg) {
      bestMg = mg;
      bestMinute = minute;
    }
  }
  return bestMinute;
}

describe('M2: one dose, average profile (100 mg)', () => {
  const params = paramsFor('average');
  const dose: Dose = { mg: 100, takenAt: T0 };

  it('M2: is 0 before the dose, and 0 at the moment of the dose', () => {
    expect(amountAt([dose], T0 - HOUR, params)).toBe(0);
    expect(amountAt([dose], T0 - MINUTE, params)).toBe(0);
    expect(amountAt([dose], T0, params)).toBe(0);
  });

  it('M2: rises to a peak 40–50 minutes after the dose', () => {
    const peak = peakMinuteOf(dose, params);
    expect(peak).toBeGreaterThanOrEqual(40);
    expect(peak).toBeLessThanOrEqual(50);
  });

  it('M2: matches the hand-calculated amounts at 1, 5, and 10 hours within 0.1 mg', () => {
    // Derivation for the average profile: half-life 5 h, so kₑ = ln 2 / 5 = 0.693147 / 5 = 0.138629
    // per hour. kₐ = 5 per hour, D = 100 mg, F = 1.
    // Factor kₐ / (kₐ − kₑ) = 5 / (5 − 0.138629) = 5 / 4.861371 = 1.028517.
    //
    // 1 h: e^(−0.138629) = 2^(−1/5) = 0.870551. e^(−5) = 0.006738. Difference = 0.863813.
    //      A = 100 × 1.028517 × 0.863813 = 88.84 mg.
    // 5 h: kₑ × 5 = ln 2, so e^(−kₑ × 5) = 0.5 exactly. e^(−25) is about 0 (1.4e-11).
    //      A = 100 × 1.028517 × 0.5 = 51.43 mg.
    // 10 h: e^(−kₑ × 10) = 0.25 exactly. e^(−50) is about 0.
    //      A = 100 × 1.028517 × 0.25 = 25.71 mg.
    expect(Math.abs(amountAt([dose], T0 + 1 * HOUR, params) - 88.84)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(amountAt([dose], T0 + 5 * HOUR, params) - 51.43)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(amountAt([dose], T0 + 10 * HOUR, params) - 25.71)).toBeLessThanOrEqual(0.1);
  });
});

describe('M2 and M6: one half-life after absorption is over', () => {
  it.each(PROFILE_IDS)('M2 and M6: %s profile keeps 50% ± 0.5% one half-life later', (profile) => {
    const params = paramsFor(profile);
    const dose: Dose = { mg: 100, takenAt: T0 };
    // Six hours is well past the 40–50 minute peak, so the fast absorption term is negligible.
    const earlier = T0 + 6 * HOUR;
    const later = earlier + params.halfLifeHours * HOUR;
    const ratio = amountAt([dose], later, params) / amountAt([dose], earlier, params);
    expect(Math.abs(ratio - 0.5)).toBeLessThanOrEqual(0.005);
  });
});

describe('M4: peak time for one dose', () => {
  // Analytic check: tₘₐₓ = ln(kₐ / kₑ) / (kₐ − kₑ).
  // faster (3.5 h): kₑ = 0.198042, tₘₐₓ = ln(25.248) / 4.801958 = 3.2294 / 4.8020 = 0.6725 h = 40.3 min.
  // average (5 h): kₑ = 0.138629, tₘₐₓ = ln(36.067) / 4.861371 = 3.5835 / 4.8614 = 0.7371 h = 44.2 min.
  // slower (8 h): kₑ = 0.086643, tₘₐₓ = ln(57.700) / 4.913357 = 4.0555 / 4.9134 = 0.8254 h = 49.5 min.
  it.each([
    ['faster', 40],
    ['average', 44],
    ['slower', 50],
  ] as const)('M4: the %s profile peaks at %d ± 2 minutes after one dose', (profile, expected) => {
    const params = paramsFor(profile);
    const peak = peakMinuteOf({ mg: 100, takenAt: T0 }, params);
    expect(Math.abs(peak - expected)).toBeLessThanOrEqual(2);
  });
});

describe('M5: many doses', () => {
  it('M5: the amount for two doses equals the sum of the amounts for each dose alone', () => {
    const params = paramsFor('average');
    const first: Dose = { mg: 100, takenAt: T0 };
    const second: Dose = { mg: 40, takenAt: T0 + 2 * HOUR };
    for (const offset of [0, 30 * MINUTE, HOUR, 3 * HOUR, 10 * HOUR]) {
      const at = T0 + offset;
      const together = amountAt([first, second], at, params);
      const separately = amountAt([first], at, params) + amountAt([second], at, params);
      expect(Math.abs(together - separately)).toBeLessThanOrEqual(1e-9);
    }
  });
});

describe('M7: inputs are checked, not trusted', () => {
  const params = paramsFor('average');

  it.each([0, -5, NaN, Infinity, -Infinity])('M7: a dose with mg %p throws', (mg) => {
    expect(() => amountAt([{ mg, takenAt: T0 }], T0 + HOUR, params)).toThrow(/doses\[0\]\.mg/);
  });

  it.each([NaN, Infinity, -Infinity])('M7: a dose with takenAt %p throws', (takenAt) => {
    expect(() => amountAt([{ mg: 100, takenAt }], T0 + HOUR, params)).toThrow(/doses\[0\]\.takenAt/);
  });

  it.each([NaN, Infinity])('M7: a non-finite time %p throws', (at) => {
    expect(() => amountAt([{ mg: 100, takenAt: T0 }], at, params)).toThrow(/\bat\b/);
  });

  it('M7: a dose in the future contributes 0', () => {
    expect(amountAt([{ mg: 100, takenAt: T0 + HOUR }], T0, params)).toBe(0);
    const future: Dose = { mg: 100, takenAt: T0 + HOUR };
    const past: Dose = { mg: 50, takenAt: T0 - 2 * HOUR };
    expect(amountAt([future, past], T0, params)).toBeCloseTo(amountAt([past], T0, params), 12);
  });

  it('M7: a dose exactly at the time asked for gives 0', () => {
    expect(amountAt([{ mg: 100, takenAt: T0 }], T0, params)).toBe(0);
  });

  it('M7: never returns NaN for valid inputs', () => {
    const doses: Dose[] = [
      { mg: 0.5, takenAt: T0 },
      { mg: 400, takenAt: T0 + 3 * HOUR },
      { mg: 100, takenAt: T0 + 24 * HOUR },
    ];
    for (const profile of PROFILE_IDS) {
      const profileParams = paramsFor(profile);
      for (let minutes = -120; minutes <= 48 * 60; minutes += 17) {
        expect(Number.isNaN(amountAt(doses, T0 + minutes * MINUTE, profileParams))).toBe(false);
      }
    }
  });

  it('M7: throws on invalid model parameters', () => {
    const dose: Dose = { mg: 100, takenAt: T0 };
    expect(() => amountAt([dose], T0 + HOUR, { halfLifeHours: 0, absorptionRatePerHour: 5 })).toThrow(
      /halfLifeHours/,
    );
    expect(() => amountAt([dose], T0 + HOUR, { halfLifeHours: 5, absorptionRatePerHour: NaN })).toThrow(
      /absorptionRatePerHour/,
    );
    // ka equal to ke (ln 2 / 5 h) would divide by zero.
    expect(() =>
      amountAt([dose], T0 + HOUR, { halfLifeHours: 5, absorptionRatePerHour: Math.LN2 / 5 }),
    ).toThrow(/absorptionRatePerHour/);
  });
});

describe('Z1: peak in a window', () => {
  const params = paramsFor('average');
  const dose: Dose = { mg: 100, takenAt: T0 };

  it('Z1: finds the peak of a dose taken 10 minutes before the window, still rising at its start', () => {
    // Derivation: at `from`, the dose is 10 minutes old and still rising. The peak is at 44.3 minutes
    // after the dose, which is 34.3 minutes into the window. Samples are every 5 minutes from `from`,
    // so the 35-minute sample (dose age 45 minutes) is the highest.
    // A(0.75 h) = 100 × 1.028517 × (e^(−0.138629 × 0.75) − e^(−5 × 0.75))
    //           = 100 × 1.028517 × (0.901250 − 0.023518) = 90.28 mg.
    const from = T0 + 10 * MINUTE;
    const to = from + HOUR;
    const peak = peakIn([dose], { start: from, end: to }, params);
    expect(peak.at).toBe(from + 35 * MINUTE);
    expect(peak.at).toBeGreaterThan(from);
    expect(peak.at).toBeLessThan(to);
    expect(Math.abs(peak.mg - 90.28)).toBeLessThanOrEqual(0.1);
    expect(peak.mg).toBeGreaterThan(amountAt([dose], from, params));
  });

  it('Z1: returns the amount at `from` for an empty window', () => {
    // Derivation: 2 hours after the dose, A(2 h) = 100 × 1.028517 × (2^(−0.4) − e^(−10))
    //           = 100 × 1.028517 × (0.757858 − 0.000045) = 77.94 mg.
    const from = T0 + 2 * HOUR;
    const peak = peakIn([dose], { start: from, end: from }, params);
    expect(peak.at).toBe(from);
    expect(Math.abs(peak.mg - 77.94)).toBeLessThanOrEqual(0.1);
    expect(peak.mg).toBe(amountAt([dose], from, params));
  });

  it('Z1: curve includes the start and excludes the end', () => {
    const range = { start: T0, end: T0 + HOUR };
    const points = curve([dose], range, 5, params);
    expect(points).toHaveLength(12);
    expect(points[0].at).toBe(T0);
    expect(points[points.length - 1].at).toBe(T0 + 55 * MINUTE);
    expect(points.every((point) => point.at < range.end)).toBe(true);
  });

  it('Z1: curve on an empty range returns no points', () => {
    expect(curve([dose], { start: T0, end: T0 }, 5, params)).toEqual([]);
  });

  it('Z1: curve values match amountAt at each sampled time', () => {
    for (const point of curve([dose], { start: T0, end: T0 + HOUR }, 5, params)) {
      expect(point.mg).toBeCloseTo(amountAt([dose], point.at, params), 12);
    }
  });

  it('M7: curve and peakIn throw for an end before the start, or a bad step', () => {
    expect(() => curve([dose], { start: T0 + HOUR, end: T0 }, 5, params)).toThrow(/range\.end/);
    expect(() => peakIn([dose], { start: T0 + HOUR, end: T0 }, params)).toThrow(/range\.end/);
    expect(() => curve([dose], { start: T0, end: T0 + HOUR }, 0, params)).toThrow(/stepMinutes/);
    expect(() => curve([dose], { start: T0, end: T0 + HOUR }, NaN, params)).toThrow(/stepMinutes/);
  });
});

describe('Z2: sleep threshold check against the source', () => {
  it('Z2: a 107 mg dose taken 8.8 hours before bedtime leaves 32.5 ± 0.5 mg at bedtime (average)', () => {
    // Derivation: kₑ × 8.8 = 0.138629 × 8.8 = 1.219939, so e^(−kₑ × 8.8) = 2^(−1.76) = 0.295248.
    // e^(−5 × 8.8) = e^(−44) is about 0. Factor 1.028517 (see M2 above).
    // A = 107 × 1.028517 × 0.295248 = 32.49 mg.
    const params = paramsFor('average');
    const bedtime = T0 + 8.8 * HOUR;
    const dose: Dose = { mg: 107, takenAt: T0 };
    const atBedtime = amountAt([dose], bedtime, params);
    expect(Math.abs(atBedtime - 32.5)).toBeLessThanOrEqual(0.5);
    expect(atBedtime).toBeGreaterThan(DEFAULT_SLEEP_THRESHOLD_MG);
  });
});

describe('PD4: time to peak', () => {
  it('PD4: is about 40.3, 44.3, and 49.5 minutes for the faster, average, and slower profiles', () => {
    // Closed form (PD4). The expected values are rounded to 0.1 minute, so the tolerance is 0.1.
    const expected: Record<ProfileId, number> = { faster: 40.3, average: 44.3, slower: 49.5 };
    for (const profile of PROFILE_IDS) {
      const minutes = timeToPeakHours(paramsFor(profile)) * 60;
      expect(Math.abs(minutes - expected[profile])).toBeLessThanOrEqual(0.1);
    }
  });

  it('PD4: the amount from a single dose is at its maximum at the time to peak', () => {
    // The closed form isn't always a whole minute, and peakMinuteOf samples whole minutes. So the
    // sampled peak must be within one minute of the closed form.
    for (const profile of PROFILE_IDS) {
      const params = paramsFor(profile);
      const dose: Dose = { mg: 100, takenAt: T0 };
      const peakTime = T0 + timeToPeakHours(params) * HOUR;
      const atPeak = amountAt([dose], peakTime, params);
      expect(atPeak).toBeGreaterThan(amountAt([dose], peakTime - 5 * MINUTE, params));
      expect(atPeak).toBeGreaterThan(amountAt([dose], peakTime + 5 * MINUTE, params));
      expect(Math.abs(peakMinuteOf(dose, params) - timeToPeakHours(params) * 60)).toBeLessThanOrEqual(1);
    }
  });

  it('M7: throws for invalid params, the same as the other model functions', () => {
    expect(() => timeToPeakHours({ halfLifeHours: 0, absorptionRatePerHour: 5 })).toThrow(/halfLifeHours/);
    expect(() => timeToPeakHours({ halfLifeHours: 5, absorptionRatePerHour: NaN })).toThrow(
      /absorptionRatePerHour/,
    );
    // ka equal to ke = ln 2 / 5 would divide by zero.
    expect(() => timeToPeakHours({ halfLifeHours: 5, absorptionRatePerHour: Math.LN2 / 5 })).toThrow(
      /must differ/,
    );
  });
});
