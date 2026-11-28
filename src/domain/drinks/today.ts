// Logging helpers for the Today screen and the drink forms (feature 003 rule S11, 003b rule B5;
// 003c rule C1 for the totals).
import type { Dose, EpochMs } from '@/domain/types';

/** At or above this amount, the user interface asks "Are you sure?" before saving (feature 003 S11). */
export const LARGE_AMOUNT_MG = 1000;

/** True when a drink or preset needs the large-amount check (feature 003 behavior 13, rule B5). */
export function needsLargeAmountCheck(caffeineMg: number): boolean {
  return caffeineMg >= LARGE_AMOUNT_MG;
}

/** The total caffeine in a list of drinks, in mg (feature 003c rule C1). An empty list totals 0. */
export function totalMgOf(drinks: readonly { caffeineMg: number }[]): number {
  return drinks.reduce((sum, drink) => sum + drink.caffeineMg, 0);
}

/** The drinks as doses for the 002 caffeine model (feature 003c rule C1). */
export function toDoses(drinks: readonly { caffeineMg: number; takenAt: EpochMs }[]): Dose[] {
  return drinks.map((drink) => ({ mg: drink.caffeineMg, takenAt: drink.takenAt }));
}
