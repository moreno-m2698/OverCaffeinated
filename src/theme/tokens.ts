import type { ThemeColors } from '@/theme/types';

// Color tokens for the light and dark themes. Every pair the contract
// requires is checked against its WCAG 2.2 threshold in tokens.test.ts.
// Warm espresso and cream tones keep the palette calm.

export const lightColors: ThemeColors = {
  background: '#F7F2EA', // warm cream
  surface: '#FFFFFF',
  text: '#2B2019', // espresso
  textMuted: '#5C4D44',
  accent: '#7A4524', // roasted brown
  warning: '#9C3D00', // burnt orange
  border: '#8A7A70',
};

export const darkColors: ThemeColors = {
  background: '#1B1512', // dark roast
  surface: '#2A211C',
  text: '#F4ECE4',
  textMuted: '#C4B5A9',
  accent: '#E0B088', // latte
  warning: '#F5BE6B', // amber
  border: '#7A6C63',
};

/** Spacing in density-independent pixels for a number of 4-pixel steps. */
export const spacing = (steps: number): number => steps * 4;
