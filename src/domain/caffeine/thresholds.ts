import type { EffectZone } from '@/domain/types';

export type { EffectZone, ZoneId } from '@/domain/types';

// Z2: the estimated amount still in the body at bedtime that the sleep check compares against, in mg.
// No source gives an "mg remaining at bedtime" figure. This value comes from the model: Gardiner et
// al. 2023 says coffee (107 mg) should be taken at least 8.8 hours before bed (research.md §4), which
// leaves 32.5 mg at bedtime under the average profile. The default is rounded down to 30 mg
// (decision D5). It's an estimate, not a clinical limit.
export const DEFAULT_SLEEP_THRESHOLD_MG = 30;

// Z3: the daily guideline for most healthy adults, in mg of caffeine consumed in one day. "For most
// adults, the FDA has cited 400 milligrams a day" (U.S. Food and Drug Administration, "Spilling the
// Beans"). Health Canada gives the same figure (2017). Both are in research.md §6.
export const DEFAULT_DAILY_LIMIT_MG = 400;

// Z4: effect zones for the amount in the body, in ascending order. The boundaries are doses consumed,
// applied to the body amount as an approximation (decision D6). Minimum is inclusive, maximum is
// exclusive, and `null` means no upper bound.
export const EFFECT_ZONES: readonly EffectZone[] = [
  // Z4: below the lowest dose (~40 mg) at which McLellan et al. 2016 report improved alertness
  // (research.md §5).
  { id: 'low', minMg: 0, maxMg: 40, label: 'Low' },
  // Z4: McLellan et al. 2016: "low (∼40mg …) to moderate (∼300mg …)" doses improve alertness,
  // vigilance, and attention (research.md §5).
  { id: 'alert', minMg: 40, maxMg: 300, label: 'Typical alertness range' },
  // Z4: above the moderate doses studied (about 300 mg, McLellan et al. 2016), below the FDA's
  // 400 mg daily guideline (Z3, research.md §5–§6).
  { id: 'high', minMg: 300, maxMg: 400, label: 'High' },
  // Z4: at or above the FDA's 400 mg daily guideline (Z3). The National Academies of Sciences,
  // Engineering, and Medicine call more than 500–600 mg a day excessive (NASEM 2014, research.md §5).
  { id: 'very-high', minMg: 400, maxMg: null, label: 'Very high: side effects more likely' },
];

/**
 * The effect zone containing `mg` (rule Z4). Throws if `mg` is negative or not finite.
 */
export function zoneFor(mg: number): EffectZone {
  if (typeof mg !== 'number' || !Number.isFinite(mg) || mg < 0) {
    throw new Error(`mg must be a finite number of at least 0, got ${String(mg)}.`);
  }
  for (const zone of EFFECT_ZONES) {
    if (mg >= zone.minMg && (zone.maxMg === null || mg < zone.maxMg)) {
      return zone;
    }
  }
  // Unreachable while EFFECT_ZONES covers 0 to infinity (checked by thresholds.test.ts).
  throw new Error(`No effect zone contains ${mg} mg.`);
}
