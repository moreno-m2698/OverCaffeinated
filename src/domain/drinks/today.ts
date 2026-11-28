// Logging helpers for the Today screen and the drink forms (feature 003 rule S11, 003b rule B5).

/** At or above this amount, the user interface asks "Are you sure?" before saving (feature 003 S11). */
export const LARGE_AMOUNT_MG = 1000;

/** True when a drink or preset needs the large-amount check (feature 003 behavior 13, rule B5). */
export function needsLargeAmountCheck(caffeineMg: number): boolean {
  return caffeineMg >= LARGE_AMOUNT_MG;
}
