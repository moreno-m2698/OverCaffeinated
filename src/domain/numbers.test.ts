import { formatDecimal, parseDecimal } from '@/domain/numbers';

describe('parseDecimal with "." (003b criterion 9, B2)', () => {
  it.each([
    ['1.5', 1.5],
    ['15', 15],
    ['0', 0],
    ['  2.25  ', 2.25],
  ])('parses %j as %p', (text, expected) => {
    expect(parseDecimal(text, '.')).toBe(expected);
  });

  it.each([
    ['1,5'],
    ['1,000'],
    [''],
    ['   '],
    ['-1'],
    ['+1'],
    ['1e3'],
    ['1 000'],
    ['1.5.5'],
    ['abc'],
    ['.'],
    ['1,'],
  ])('rejects %j', (text) => {
    expect(parseDecimal(text, '.')).toBeNull();
  });

  it('rejects a value that is not finite', () => {
    expect(parseDecimal('9'.repeat(400), '.')).toBeNull();
  });
});

describe('parseDecimal with "," (003b criterion 9, B2)', () => {
  it('parses "1,5" as 1.5', () => {
    expect(parseDecimal('1,5', ',')).toBe(1.5);
  });

  it('rejects "1.5"', () => {
    expect(parseDecimal('1.5', ',')).toBeNull();
  });

  it('rejects a thousands-style "1.000" as the other separator', () => {
    expect(parseDecimal('1.000', ',')).toBeNull();
  });
});

describe('parseDecimal edge cases (choices recorded in the report)', () => {
  it('accepts a trailing separator, so "1." reads as 1 while typing', () => {
    expect(parseDecimal('1.', '.')).toBe(1);
    expect(parseDecimal('1,', ',')).toBe(1);
  });

  it('accepts a leading separator, so ".5" reads as 0.5', () => {
    expect(parseDecimal('.5', '.')).toBe(0.5);
    expect(parseDecimal(',5', ',')).toBe(0.5);
  });
});

describe('formatDecimal', () => {
  it('uses the given separator', () => {
    expect(formatDecimal(1.5, ',', 1)).toBe('1,5');
    expect(formatDecimal(1.5, '.', 1)).toBe('1.5');
  });

  it('drops trailing zeros and a trailing separator', () => {
    expect(formatDecimal(2, '.', 2)).toBe('2');
    expect(formatDecimal(2.5, '.', 3)).toBe('2.5');
    expect(formatDecimal(2.0, ',', 1)).toBe('2');
  });

  it('rounds to at most maxFractionDigits', () => {
    expect(formatDecimal(473.176, '.', 1)).toBe('473.2');
    expect(formatDecimal(33.81417, '.', 1)).toBe('33.8');
    expect(formatDecimal(160, '.', 0)).toBe('160');
    expect(formatDecimal(160.4, '.', 0)).toBe('160');
  });

  it('shows whole numbers without a separator', () => {
    expect(formatDecimal(1000, ',', 1)).toBe('1000');
  });

  it('does not show "-0" for a small negative value', () => {
    expect(formatDecimal(-0.01, '.', 1)).toBe('0');
  });

  it('round-trips with parseDecimal for the same separator', () => {
    expect(parseDecimal(formatDecimal(12.5, ',', 2), ',')).toBe(12.5);
    expect(parseDecimal(formatDecimal(12.5, '.', 2), '.')).toBe(12.5);
  });

  it('throws for a value that is not finite', () => {
    expect(() => formatDecimal(Number.NaN, '.', 1)).toThrow(RangeError);
  });

describe('formatDecimal rounding', () => {
  it('rounds half away from zero without floating-point error', () => {
    expect(formatDecimal(94.85, '.', 1)).toBe('94.9');
    expect(formatDecimal(1.005, '.', 2)).toBe('1.01');
    expect(formatDecimal(2.5, '.', 0)).toBe('3');
    expect(formatDecimal(-2.5, '.', 0)).toBe('-3');
    expect(formatDecimal(473.176, ',', 1)).toBe('473,2');
    expect(formatDecimal(-0.04, '.', 1)).toBe('0');
  });
});
});
