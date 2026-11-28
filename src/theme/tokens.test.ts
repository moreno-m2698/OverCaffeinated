import { contrastRatio } from '@/domain/color/contrast';
import { darkColors, lightColors, spacing } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/types';

// Thresholds come from the comments in src/theme/types.ts (WCAG 2.2 AA).
const TEXT_THRESHOLD = 4.5;
const BORDER_THRESHOLD = 3;

const themes: [string, ThemeColors][] = [
  ['light', lightColors],
  ['dark', darkColors],
];

describe.each(themes)('%s theme contrast', (_name, colors) => {
  it.each(['text', 'textMuted', 'warning'] as const)(
    '%s is at least 4.5:1 on background and surface',
    (token) => {
      expect(contrastRatio(colors[token], colors.background)).toBeGreaterThanOrEqual(TEXT_THRESHOLD);
      expect(contrastRatio(colors[token], colors.surface)).toBeGreaterThanOrEqual(TEXT_THRESHOLD);
    },
  );

  it('accent is at least 4.5:1 on background', () => {
    expect(contrastRatio(colors.accent, colors.background)).toBeGreaterThanOrEqual(TEXT_THRESHOLD);
  });

  it('border is at least 3:1 on background', () => {
    expect(contrastRatio(colors.border, colors.background)).toBeGreaterThanOrEqual(BORDER_THRESHOLD);
  });
});

describe('spacing', () => {
  it('uses 4-pixel steps', () => {
    expect(spacing(0)).toBe(0);
    expect(spacing(1)).toBe(4);
    expect(spacing(4)).toBe(16);
  });
});
