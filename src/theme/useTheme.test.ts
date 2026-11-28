import { renderHook } from '@testing-library/react-native';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, spacing } from '@/theme/tokens';
import { themeForScheme, useTheme } from '@/theme/useTheme';

describe('themeForScheme', () => {
  it('returns the dark theme for dark', () => {
    const theme = themeForScheme('dark');
    expect(theme.scheme).toBe('dark');
    expect(theme.colors).toEqual(darkColors);
  });

  it('returns the light theme for light', () => {
    const theme = themeForScheme('light');
    expect(theme.scheme).toBe('light');
    expect(theme.colors).toEqual(lightColors);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
  ])('treats an unspecified scheme (%s) as light', (_label, scheme) => {
    const theme = themeForScheme(scheme);
    expect(theme.scheme).toBe('light');
    expect(theme.colors).toEqual(lightColors);
  });

  it('provides the shared spacing function', () => {
    expect(themeForScheme('light').spacing(4)).toBe(16);
    expect(themeForScheme('dark').spacing).toBe(spacing);
  });
});

describe('useTheme', () => {
  it('follows the system color scheme', async () => {
    // Read the system scheme in the same render, so the check holds on every Jest project
    // (each project's react-native build reports its own scheme).
    const { result } = await renderHook(() => ({
      theme: useTheme(),
      system: useColorScheme(),
    }));
    expect(result.current.theme).toEqual(themeForScheme(result.current.system));
  });
});
