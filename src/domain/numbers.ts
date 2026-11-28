// Decimal input and display (feature 003 behavior 21, 003b rule B2).
// The user's locale decides the decimal separator: "." or ",". Only that separator is accepted,
// so "1,000" is never read as one thousand (B2).

/**
 * Parses text typed with the locale's decimal `separator` into a finite number, or `null`.
 *
 * Accepted (after trimming spaces at the ends):
 * - digits, with at most one separator: "1.5", "15", "0"
 * - a leading separator, which means zero before it: ".5" → 0.5
 * - a trailing separator, which is ignored while the user types: "1." → 1
 *
 * Rejected (`null`): the other separator ("1,5" with '.'), thousands separators, signs, exponents
 * ("1e3"), spaces inside the number, text with no digits ("" and "."), and values that aren't finite.
 */
export function parseDecimal(text: string, separator: '.' | ','): number | null {
  const trimmed = text.trim();
  const sep = separator === '.' ? '\\.' : ',';
  // Whole part and fraction part, each optional, joined by the separator; at least one digit is
  // required, which the check below enforces.
  const match = new RegExp(`^(\\d*)(?:${sep}(\\d*))?$`).exec(trimmed);
  if (match === null) {
    return null;
  }
  const whole = match[1] ?? '';
  const fraction = match[2] ?? '';
  if (whole === '' && fraction === '') {
    return null;
  }
  const value = Number(`${whole || '0'}.${fraction || '0'}`);
  return Number.isFinite(value) ? value : null;
}

/**
 * Formats a number for display: rounds to at most `maxFractionDigits` decimal places, drops
 * trailing zeros, and uses `separator`. For example, 1.5 with 1 digit gives "1,5" with ','.
 */
export function formatDecimal(value: number, separator: '.' | ',', maxFractionDigits: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`formatDecimal needs a finite number, got ${String(value)}`);
  }
  // Round half away from zero. Shifting through the exponent avoids binary floating-point error,
  // so 94.85 becomes "94.9", not the "94.8" that toFixed alone gives.
  const sign = value < 0 ? -1 : 1;
  const shifted = Math.round(Number(`${Math.abs(value)}e${maxFractionDigits}`));
  const rounded = sign * Number(`${shifted}e-${maxFractionDigits}`);
  const fixed = rounded.toFixed(maxFractionDigits);
  const trimmed = fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
  // Avoid "-0" when a small negative value rounds to zero.
  const normalized = Number(trimmed) === 0 ? '0' : trimmed;
  return normalized.replace('.', separator);
}
