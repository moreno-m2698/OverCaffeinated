import { contrastRatio, relativeLuminance } from '@/domain/color/contrast';

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 10);
  });

  it('accepts lowercase hex', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(relativeLuminance('#FFFFFF'), 10);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });

  it('is 1 for identical colors', () => {
    expect(contrastRatio('#3A2A20', '#3A2A20')).toBeCloseTo(1, 10);
  });

  it('is the same in either argument order', () => {
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#767676'), 10);
  });

  // Reference values were computed by hand from the WCAG formula, then checked with a
  // separate script. For #767676, the linear channel is ((118/255 + 0.055) / 1.055)^2.4 = 0.1840,
  // so L = 0.1812 and the ratio is 1.05 / 0.2312 = 4.54.
  it('matches the reference ratio for #767676 on white (about 4.54)', () => {
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  });

  // For #777777, L = 0.1845 (channel 119/255 gives a linear value of 0.1845), so the
  // ratio is 1.05 / 0.2345 = 4.48.
  it('matches the reference ratio for #777777 on white (about 4.48)', () => {
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });

  // For #0000FF, L = 0.0722 (only the blue channel contributes, and it is 1.0 linear).
  // The ratio is 1.05 / 0.1222 = 8.59.
  it('matches the reference ratio for #0000FF on white (about 8.59)', () => {
    expect(contrastRatio('#0000FF', '#FFFFFF')).toBeCloseTo(8.59, 2);
  });

  it.each([
    ['empty string', ''],
    ['missing hash', 'FFFFFF'],
    ['three-digit shorthand', '#FFF'],
    ['eight-digit hex with alpha', '#FFFFFF80'],
    ['non-hex characters', '#GGGGGG'],
    ['a named color', 'white'],
  ])('throws a clear error for %s', (_label, bad) => {
    expect(() => contrastRatio(bad, '#FFFFFF')).toThrow(/Invalid color/);
    expect(() => contrastRatio('#FFFFFF', bad)).toThrow(/Invalid color/);
  });
});
