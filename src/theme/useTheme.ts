import { useColorScheme } from 'react-native';

import { darkColors, lightColors, spacing } from '@/theme/tokens';
import type { ColorSchemeName, Theme } from '@/theme/types';

const lightTheme: Theme = { scheme: 'light', colors: lightColors, spacing };
const darkTheme: Theme = { scheme: 'dark', colors: darkColors, spacing };

/**
 * Maps a system color scheme to its theme. An unknown or unspecified scheme
 * (null or undefined) counts as light.
 */
export function themeForScheme(scheme: ColorSchemeName | null | undefined): Theme {
  return scheme === 'dark' ? darkTheme : lightTheme;
}

/** Returns the active theme, following the system light or dark setting. */
export function useTheme(): Theme {
  return themeForScheme(useColorScheme());
}
