// Contrast ratio between two sRGB colors, per WCAG 2.2.
// Specification: https://www.w3.org/TR/WCAG22/ (see "contrast (minimum)", 1.4.3,
// and the relative luminance definition in the glossary).
// Explanation of the formula: https://www.w3.org/WAI/GL/wiki/Relative_luminance
// The 0.04045 threshold is the one from the W3C erratum (older text used 0.03928).

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

function channelToLinear(value: number): number {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4);
}

function parseHex(hex: string): [number, number, number] {
  if (typeof hex !== 'string' || !HEX_PATTERN.test(hex)) {
    throw new Error(`Invalid color "${String(hex)}": expected a #RRGGBB hex string.`);
  }
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** Relative luminance of a #RRGGBB color, from 0 (black) to 1 (white). */
export function relativeLuminance(hex: string): number {
  const [red, green, blue] = parseHex(hex).map(channelToLinear);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * Contrast ratio between two #RRGGBB colors, from 1 (identical) to 21 (black on white).
 * The order of the arguments doesn't matter.
 */
export function contrastRatio(a: string, b: string): number {
  const luminanceA = relativeLuminance(a);
  const luminanceB = relativeLuminance(b);
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
}
