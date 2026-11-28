// Volume units and conversions (feature 003 rule P3, 003b rule B1).
// Conversions use 1 US fl oz = 29.5735 mL. Concentration is stored per 100 mL.
// Stored values aren't rounded; only the display rounds (B1).

export type VolumeUnit = 'ml' | 'floz';

/** 1 US fluid ounce in millilitres (feature 003 rule P3). */
export const ML_PER_US_FLOZ = 29.5735;

/** Converts a volume in `unit` to millilitres. */
export function toMl(value: number, unit: VolumeUnit): number {
  return unit === 'floz' ? value * ML_PER_US_FLOZ : value;
}

/** Converts a volume in millilitres to `unit`. */
export function fromMl(ml: number, unit: VolumeUnit): number {
  return unit === 'floz' ? ml / ML_PER_US_FLOZ : ml;
}

/** Total caffeine in mg for a volume in mL at a concentration per 100 mL (feature 003 S10). */
export function totalMg(volumeMl: number, mgPer100ml: number): number {
  return (volumeMl * mgPer100ml) / 100;
}

/**
 * A concentration entered in `unit` (per fl oz, or per 100 mL) as mg per 100 mL.
 * Per fl oz: `perFlOz × 100 / 29.5735` (B1).
 */
export function concentrationToPer100ml(value: number, unit: VolumeUnit): number {
  return unit === 'floz' ? (value * 100) / ML_PER_US_FLOZ : value;
}

/** A concentration stored as mg per 100 mL, shown in `unit`. The inverse of concentrationToPer100ml. */
export function concentrationFromPer100ml(per100: number, unit: VolumeUnit): number {
  return unit === 'floz' ? (per100 * ML_PER_US_FLOZ) / 100 : per100;
}
