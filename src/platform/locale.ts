// Device locale settings (feature 003 behavior 21, 003b rules B2 and B3). expo-localization works on
// every platform, so this file has no .web variant. On the web it reports a null measurement
// system (the region code is the only hint), and a null decimal separator, which the Intl fallback
// covers.
import { getLocales, type Locale } from 'expo-localization';
import { useMemo } from 'react';

export type DecimalSeparator = '.' | ',';

export interface DeviceLocale {
  measurementSystem: 'metric' | 'us' | 'uk' | null;
  regionCode: string | null;
  decimalSeparator: DecimalSeparator;
}

function asSeparator(value: string | null | undefined): DecimalSeparator | null {
  return value === '.' || value === ',' ? value : null;
}

/** The decimal separator the browser or OS formats numbers with, or '.' if it's neither '.' nor ','. */
function separatorFromIntl(): DecimalSeparator {
  const part = new Intl.NumberFormat().formatToParts(1.1).find((p) => p.type === 'decimal')?.value;
  return asSeparator(part) ?? '.';
}

/** Reads the first preferred locale. An empty list (never expected) gives null values and '.'. */
export function deviceLocale(): DeviceLocale {
  const first: Locale | undefined = getLocales()[0];
  return {
    measurementSystem: first?.measurementSystem ?? null,
    regionCode: first?.regionCode ?? null,
    decimalSeparator: asSeparator(first?.decimalSeparator) ?? separatorFromIntl(),
  };
}

/** The locale's decimal separator, for parsing and showing numbers (rule B2). */
export function useDecimalSeparator(): DecimalSeparator {
  return useMemo(() => deviceLocale().decimalSeparator, []);
}
